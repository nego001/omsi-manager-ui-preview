// AI07.04A — local, explicit, non-destructive engineering proposals.
// No model tool calls, filesystem, network or permission changes.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {analyzeLocalAudioQuality} from './local-audio-quality.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
import {renderLocalWavRackAsync} from './local-wav-rack.mjs';
export const MAX_ENGINEERING_WAV_BYTES=8*1024*1024;
export const ENGINEERING_GOALS=Object.freeze([
 Object.freeze({id:'peak-headroom',label:'Atenuar picos acima de −3 dBFS',description:'Calcula atenuação a partir do pico digital. Não amplifica nem recupera clipping.'}),
 Object.freeze({id:'low-cut',label:'Experimentar filtro passa-altas de 80 Hz',description:'Experimento de redução de graves; não prova que o grave seja ruído.'})
]);
const refuse=()=>{throw Error('AUDIO_ENGINEERING_REFUSED');};
const sha=async b=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const summary=q=>Object.freeze({peak:Math.max(...q.channels.map(c=>c.peak)),rms:Math.sqrt(q.channels.reduce((s,c)=>s+c.rms*c.rms,0)/q.channels.length),railSamples:q.channels.reduce((s,c)=>s+c.railSamples,0),warnings:Object.freeze([...q.warnings])});
export function createAudioEngineeringSession(source){
 const info=inspectLocalPcmWav(source);
 if(source.byteLength>MAX_ENGINEERING_WAV_BYTES||!globalThis.crypto?.subtle||typeof globalThis.crypto.randomUUID!=='function')refuse();
 let generation=0,pending=null;
 const cancel=()=>{generation++;pending=null;};
 return Object.freeze({
  cancel,
  async prepare(goal,{isCurrent=()=>true}={}){
   cancel();const token=generation;
   if(!ENGINEERING_GOALS.some(g=>g.id===goal)||typeof isCurrent!=='function')refuse();
   const current=()=>token===generation&&isCurrent(),check=()=>{if(!current())throw Error('AUDIO_ENGINEERING_CANCELLED');};check();
   // Private input snapshot keeps asynchronous DSP and hashes bound to identical bytes.
   const snapshot=source.slice(0),inputSha256=await sha(snapshot);check();
   const before=summary(await analyzeLocalAudioQuality(snapshot,current));check();
   const target=-3,ceilingDb=goal==='peak-headroom'?target:-1;
   const gainDb=before.peak===0?0:Math.min(0,Math.max(-24,target-20*Math.log10(before.peak)));
   const chain=Object.freeze([Object.freeze(goal==='peak-headroom'?{type:'gain',db:gainDb}:{type:'highpass',hz:80,q:.707})]);
   const output=await renderLocalWavRackAsync(snapshot,chain,ceilingDb,4096,current);check();
   const after=summary(await analyzeLocalAudioQuality(output.bytes,current));check();
   const outputSha256=await sha(output.bytes);check();
   if(await sha(source)!==inputSha256)refuse();check();
   const out=inspectLocalPcmWav(output.bytes);
   if(out.frames!==info.frames||out.channels!==info.channels||out.rate!==info.rate||after.peak>Math.floor(32767*10**(ceilingDb/20))/32768||after.railSamples!==0)refuse();
   const plan=Object.freeze({schemaVersion:1,id:globalThis.crypto.randomUUID(),goal,inputSha256,outputSha256,frames:info.frames,channels:info.channels,rate:info.rate,chain,ceilingDb,before,after,peakProtectionGain:output.peakProtectionGain,sourceModified:false,metadataPreserved:false,physicalListeningVerified:false});
   pending={plan,output};
   return plan;
  },
  async preview(id,side,{isCurrent=()=>true}={}){
   const saved=pending,token=generation;
   if(!saved||id!==saved.plan.id||!['original','candidate'].includes(side)||typeof isCurrent!=='function'||!isCurrent())refuse();
   const snapshot=source.slice(0);
   if(await sha(snapshot)!==saved.plan.inputSha256||token!==generation||pending!==saved||!isCurrent())refuse();
   const bytes=side==='original'?snapshot:saved.output.bytes,m=inspectLocalPcmWav(bytes),frames=Math.min(m.frames,m.rate*3);
   const channels=Array.from({length:m.channels},(_,c)=>{const a=new Float32Array(frames);copyLocalChannel(bytes,c,0,frames,a);return a;});
   return {side,rate:m.rate,frames,channels,monitorGain:.25};
  },
  async approve(id,{isCurrent=()=>true}={}){
   const saved=pending,token=++generation;pending=null;
   if(!saved||id!==saved.plan.id||typeof isCurrent!=='function'||!isCurrent())refuse();
   const digest=await sha(source);
   if(token!==generation||!isCurrent()||digest!==saved.plan.inputSha256)refuse();
   // Preview exposes independent bounded sample arrays only; the complete copy requires approval.
   return saved.output;
  }
 });
}
