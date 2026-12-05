// R05.4B — measured PCM16 signal properties. Heuristic warnings, not simulator certification.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
const fail=()=>{throw Error('LOCAL_AUDIO_QUALITY_REFUSED');};
const db=x=>x===0?null:20*Math.log10(x);
const block=262144;
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function analyzeLocalAudioQuality(bytes,isCurrent=()=>true){
 if(typeof isCurrent!=='function'||!isCurrent())fail();
 const m=inspectLocalPcmWav(bytes),d=new DataView(bytes),channels=[];
 const state=Array.from({length:m.channels},()=>({peak:0,sum:0,squares:0,rail:0,zero:0,maxStep:0,prev:0,first:0}));
 for(let start=0;start<m.frames;start+=block){
  if(!isCurrent())fail();
  const end=Math.min(m.frames,start+block);
  for(let frame=start;frame<end;frame++)for(let c=0;c<m.channels;c++){
   const s=state[c],raw=d.getInt16(m.dataOffset+(frame*m.channels+c)*2,true),x=raw/32768;
   s.peak=Math.max(s.peak,Math.abs(x));s.sum+=x;s.squares+=x*x;
   if(raw===32767||raw===-32768)s.rail++;
   if(raw===0)s.zero++;
   if(frame===0)s.first=x;else s.maxStep=Math.max(s.maxStep,Math.abs(x-s.prev));
   s.prev=x;
  }
  if(end<m.frames)await yieldTask();
 }
 if(!isCurrent())fail();
 for(const s of state){
  const rms=Math.sqrt(s.squares/m.frames),dc=s.sum/m.frames,loopJump=Math.abs(s.first-s.prev);
  channels.push(Object.freeze({peak:s.peak,peakDbfs:db(s.peak),rms,rmsDbfs:db(rms),dcOffset:dc,railSamples:s.rail,zeroSamples:s.zero,silent:s.zero===m.frames,loopJump,maxInternalStep:s.maxStep}));
 }
 const warnings=[];
 if(channels.some(c=>c.railSamples>0))warnings.push('full-scale-samples');
 if(channels.every(c=>c.silent))warnings.push('digital-silence');
 else if(channels.some(c=>c.silent))warnings.push('silent-channel');
 if(channels.some(c=>!c.silent&&c.rms<.001))warnings.push('very-low-level');
 if(channels.some(c=>Math.abs(c.dcOffset)>.01))warnings.push('dc-offset');
 // A seam candidate, not a prediction of perceived clicks. Require >1% FS
 // and a jump at least twice the largest interior step, for >=2 frames.
 const loopSeamSuspect=m.frames>=2&&channels.some(c=>c.loopJump>.01&&c.loopJump>2*c.maxInternalStep);
 return Object.freeze({frames:m.frames,channels:Object.freeze(channels),warnings:Object.freeze(warnings),loopSeamSuspect,sourceModified:false});
}
