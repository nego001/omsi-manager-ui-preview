// R05.4A — explicit, read-only inventory of browser-selected WAV objects.
import {createVehicleSoundHints,describeVehicleSpectrum,MAX_VEHICLE_SPECTRAL_FILES} from './local-vehicle-sound-intelligence.mjs';
import {analyzeLocalAudioQuality} from './local-audio-quality.mjs';
import {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES} from './local-pcm-wav.mjs';
import {inspectLocalOmsiCfg,MAX_LOCAL_CFG_BYTES} from './local-omsi-cfg.mjs';
import {MAX_FOLDER_ENTRIES,MAX_DEPENDENCY_READ_BYTES} from './local-omsi-dependencies.mjs';
const fail=()=>{throw Error('LOCAL_VEHICLE_AUDIO_INVENTORY_REFUSED');};
const safe=p=>typeof p==='string'&&p.length<=1024&&!/[\\:*?"<>|\x00-\x1f\x7f]/u.test(p)&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[. ]$/.test(s));
const compare=(a,b)=>a<b?-1:a>b?1:0;
export async function inventoryLocalVehicleAudio(cfgName,cfgBytes,encoding,files,isCurrent=()=>true,onProgress=()=>{}){
 const config=inspectLocalOmsiCfg(cfgBytes,encoding);
 if(!safe(cfgName)||cfgName.includes('/')||!/\.cfg$/i.test(cfgName)||!Array.isArray(files)||files.length<1||files.length>MAX_FOLDER_ENTRIES||typeof isCurrent!=='function'||typeof onProgress!=='function'||!isCurrent()||!globalThis.crypto?.subtle)fail();
 const entries=new Map(),folded=new Map();let root=null;
 for(const f of files){
  if(!f||!safe(f.path)||!Number.isSafeInteger(f.size)||f.size<0||typeof f.read!=='function')fail();
  const parts=f.path.split('/');if(parts.length<2||parts.length>33)fail();
  if(root===null)root=parts[0];else if(root!==parts[0])fail();
  const relative=parts.slice(1).join('/');
  if(entries.has(relative))fail();
  entries.set(relative,f);const key=relative.toLowerCase(),list=folded.get(key)??[];list.push(relative);folded.set(key,list);
 }
 let readBytes=0;
 async function read(f,limit){
  if(!isCurrent()||f.size>limit||readBytes+f.size>MAX_DEPENDENCY_READ_BYTES)fail();
  readBytes+=f.size;const b=await f.read();if(!isCurrent()||!(b instanceof ArrayBuffer)||b.byteLength!==f.size)fail();return b;
 }
 const cfg=entries.get(cfgName),expected=new Uint8Array(cfgBytes);
 if(!cfg||cfg.size!==cfgBytes.byteLength||folded.get(cfgName.toLowerCase())?.length!==1)fail();
 const actual=new Uint8Array(await read(cfg,MAX_LOCAL_CFG_BYTES));
 if(actual.some((v,i)=>v!==expected[i]))fail();
 const refs=new Map(),caseRefs=new Map(),loopRefs=new Map();
 for(const l of config.layers){
  if(l.referenceStatus!=='declared-relative')continue;
  const refsFor=refs.get(l.path)??[];refsFor.push(l.line);refs.set(l.path,refsFor);
  if(l.kind==='loopsound'){const list=loopRefs.get(l.path)??[];list.push(l);loopRefs.set(l.path,list);}
  const lower=l.path.toLowerCase(),related=caseRefs.get(lower)??[];related.push(l.line);caseRefs.set(lower,related);
 }
 const paths=[...entries.keys()].filter(p=>/\.wav$/i.test(p)).sort((a,b)=>Number(refs.has(b))-Number(refs.has(a))||compare(a,b));
 const rows=[],counts={},soundHints=createVehicleSoundHints(config);let totalWavBytes=0,spectralFiles=0;
 for(const p of paths){
  if(!isCurrent())fail();
  const f=entries.get(p),key=p.toLowerCase(),exact=refs.get(p)??[],related=caseRefs.get(key)??[];
  totalWavBytes+=f.size;
  let status='verified-pcm16',audio=null,sha256=null,quality=null,spectrum=null;
  if(folded.get(key).length>1)status='ambiguous-case';
  else if(f.size>MAX_LOCAL_WAV_BYTES||readBytes+f.size>MAX_DEPENDENCY_READ_BYTES)status='budget-refused';
  else{
   let b=null;
   try{b=await read(f,MAX_LOCAL_WAV_BYTES);}catch{if(!isCurrent())fail();status='read-failed';}
   if(b){
    try{
     const m=inspectLocalPcmWav(b);
     audio=Object.freeze({channels:m.channels,rate:m.rate,frames:m.frames,durationSeconds:m.durationSeconds});
    }catch{status='invalid-or-unsupported-wav';}
    if(audio){
     quality=await analyzeLocalAudioQuality(b,isCurrent);
     if(spectralFiles<MAX_VEHICLE_SPECTRAL_FILES){spectrum=describeVehicleSpectrum(b,quality);if(spectrum.status==='measured-sampled-windows')spectralFiles++;}
     sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
     if(!isCurrent())fail();
    }
   }
  }
  counts[status]=(counts[status]??0)+1;
  const loops=loopRefs.get(p)??[],rateMismatchLines=audio?loops.filter(l=>l.pitch&&l.pitch.sampleRate!==audio.rate).map(l=>l.line):[];
  rows.push(Object.freeze({path:p,bytes:f.size,status,audio,sha256,quality,spectrum,soundHints:soundHints(p),loopDeclared:loops.length>0,rateMismatchLines:Object.freeze(rateMismatchLines),reference:exact.length?'exact':related.length?'case-only':'not-in-selected-cfg',lines:Object.freeze([...exact]),relatedLines:Object.freeze([...related])}));
  onProgress(rows.length,paths.length);
 }
 if(!isCurrent())fail();
 return Object.freeze({root,entryCount:entries.size,wavCount:rows.length,totalWavBytes,readBytes,spectralFiles,rows:Object.freeze(rows),counts:Object.freeze(counts),cfgIdentityVerified:true,sourceModified:false,simulatorCompatibilityVerified:false});
}
