// R05.3C: in-memory IPC admission rehearsal. No Electron registration or FS writes.
import {randomBytes,createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES} from '../src/local-pcm-wav.mjs';
const fail=()=>{throw Error('NATIVE_AUDIO_IPC_REFUSED');};
const hash=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
function exact(value,keys){
 if(!value||Object.getPrototypeOf(value)!==Object.prototype||Reflect.ownKeys(value).length!==keys.length)fail();
 return Object.fromEntries(keys.map(k=>{const d=Object.getOwnPropertyDescriptor(value,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();return [k,d.value];}));
}
export function createAudioExportAdmissionLab({confirm,publish=null,now=()=>performance.now(),ttlMs=60000}){
 if(typeof confirm!=='function'||(publish!==null&&typeof publish!=='function')||typeof now!=='function'||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>60000)fail();
 let pending=null,running=false;
 function retire(){
  if(!pending)return;
  const p=pending;pending=null;p.signal.removeEventListener('abort',p.onAbort);
  new Uint8Array(p.bytes).fill(0);
 }
 function authorized(sender,epoch,proof){
  return Boolean(sender&&typeof sender==='object'&&epoch&&typeof epoch.isCurrent==='function'&&epoch.isCurrent(proof));
 }
 function valid(p){
  return authorized(p.sender,p.epoch,p.proof)&&!p.signal.aborted&&now()<p.expires;
 }
 function reap(){if(pending&&!valid(pending))retire();}
 function prepare(sender,epoch,proof,request){
  reap();
  if(running||pending||!authorized(sender,epoch,proof))fail();
  const {kind,bytes,sha256}=exact(request,['kind','bytes','sha256']);
  if(kind!=='wav-copy'||!(bytes instanceof ArrayBuffer)||bytes.byteLength>MAX_LOCAL_WAV_BYTES||
     typeof sha256!=='string'||!/^[0-9a-f]{64}$/.test(sha256))fail();
  const signal=epoch.signalFor(proof);if(!signal||signal.aborted)fail();
  const snapshot=bytes.slice(0),m=inspectLocalPcmWav(snapshot);
  if(hash(snapshot)!==sha256)fail();
  const start=now();if(!Number.isFinite(start))fail();
  const p={sender,epoch,proof,signal,bytes:snapshot,sha256,token:randomBytes(32).toString('hex'),expires:start+ttlMs,onAbort:()=>{if(pending===p)retire();}};
  pending=p;signal.addEventListener('abort',p.onAbort,{once:true});
  if(!valid(p)){retire();fail();}
  return Object.freeze({ticket:p.token,kind,bytes:snapshot.byteLength,sha256,channels:m.channels,rate:m.rate,frames:m.frames,operationsEnabled:false});
 }
 function match(sender,epoch,proof,ticket){
  reap();
  if(!pending||running||!authorized(sender,epoch,proof)||pending.sender!==sender||pending.epoch!==epoch||pending.proof!==proof||ticket!==pending.token)fail();
  return pending;
 }
 function cancel(sender,epoch,proof,ticket){match(sender,epoch,proof,ticket);retire();return Object.freeze({status:'cancelled',operationsEnabled:false});}
 async function consume(sender,epoch,proof,request){
  const {ticket}=exact(request,['ticket']),p=match(sender,epoch,proof,ticket);
  pending=null;p.signal.removeEventListener('abort',p.onAbort);running=true;
  try{
   // Native consent adapter sees only safe metadata, never a renderer-selected destination.
   const approved=await confirm(Object.freeze({kind:'wav-copy',bytes:p.bytes.byteLength,sha256:p.sha256}),p.signal);
   if(!valid(p))fail();
   if(approved===false)return Object.freeze({status:'cancelled',operationsEnabled:false});
   if(approved!==true||hash(p.bytes)!==p.sha256)fail();
   inspectLocalPcmWav(p.bytes);
   // Trusted lab adapter only; the renderer never provides it or receives a path.
   if(publish!==null){
    const result=await publish({bytes:p.bytes,sha256:p.sha256,isCurrent:()=>valid(p),signal:p.signal});
    if(!valid(p))fail();
    if(result?.status==='cancelled')return Object.freeze({status:'cancelled',operationsEnabled:false});
    if(result?.status!=='verified-copy'||result.bytes!==p.bytes.byteLength||result.sha256!==p.sha256||result.operationsEnabled!==false)fail();
    return Object.freeze({status:'verified-lab-copy',bytes:p.bytes.byteLength,sha256:p.sha256,consentObserved:true,filesystemWritten:true,operationsEnabled:false});
   }
   // Without an adapter only an admission receipt is allowed.
   return Object.freeze({status:'admission-verified',bytes:p.bytes.byteLength,sha256:p.sha256,consentObserved:true,filesystemWritten:false,operationsEnabled:false});
  }finally{new Uint8Array(p.bytes).fill(0);running=false;}
 }
 return Object.freeze({prepare,cancel,consume});
}
