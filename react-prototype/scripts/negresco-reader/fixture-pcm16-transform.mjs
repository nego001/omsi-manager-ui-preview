// Synthetic PCM16 amplitude transforms only. No IO, playback or resampling.
import {inspectFixtureAudio} from './audio.mjs';
const refuse=()=>{throw Error('FIXTURE_PCM16_TRANSFORM_REFUSED');};
const limits={maxBytes:32768,maxChunks:32,maxChannels:2,maxSampleRate:96000,maxSamples:4096};
const modes=['gain-half','gain-double','normalize'];
function exact(v){
 const keys=['scope','path','bytes','mode'];
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function dataRange(b){for(let p=12;p<b.length;){const len=b.readUInt32LE(p+4);if(b.toString('latin1',p,p+4)==='data')return {start:p+8,end:p+8+len};p+=8+len+(len&1);}refuse();}
function metrics(samples){
 let peak=0,sum=0;for(const s of samples){peak=Math.max(peak,Math.abs(s));sum+=s*s;}
 return Object.freeze({peak,rms:Math.sqrt(sum/samples.length)});
}
function samples(b,{start,end}){return Array.from({length:(end-start)/2},(_,i)=>b.readInt16LE(start+2*i));}
export function transformFixturePcm16(input){
 try{
  const q=exact(input);
  if(q.scope!=='synthetic-fixture'||typeof q.path!=='string'||!q.path.toLowerCase().endsWith('.wav')||
    !Buffer.isBuffer(q.bytes)||Object.getPrototypeOf(q.bytes)!==Buffer.prototype||!(q.bytes.buffer instanceof ArrayBuffer)||
    q.bytes.length>limits.maxBytes||!modes.includes(q.mode))refuse();
  const original=Buffer.from(q.bytes),working=Buffer.from(original);
  const inspect=bytes=>inspectFixtureAudio({scope:q.scope,path:q.path,bytes,limits});
  const before=inspect(original);
  if(before.codec!=='pcm-integer'||before.bitDepth!==16)refuse();
  const range=dataRange(original),old=samples(original,range),beforeMetrics=metrics(old);
  if(old.length!==before.sampleCount*before.channels)refuse();
  const peak=beforeMetrics.peak;
  // Symmetric signed range for amplified samples. Never clip, wrap, or boost silence.
  const requestedGain=q.mode==='gain-half'?0.5:q.mode==='gain-double'?2:peak?29490/peak:1;
  const effectiveGain=peak?Math.min(requestedGain,32767/peak):requestedGain;
  for(let i=0;i<old.length;i++){
   const value=Math.sign(old[i])*Math.round(Math.abs(old[i])*effectiveGain);
   if(value< -32767||value>32767)refuse();
   working.writeInt16LE(value,range.start+2*i);
  }
  const after=inspect(working),next=samples(working,range),afterMetrics=metrics(next);
  if(after.sampleCount!==before.sampleCount||after.channels!==before.channels||after.sampleRate!==before.sampleRate||
    after.bitDepth!==before.bitDepth||after.source.size!==before.source.size||afterMetrics.peak>32767||
    !working.subarray(0,range.start).equals(original.subarray(0,range.start))||
    !working.subarray(range.end).equals(original.subarray(range.end)))refuse();
  return Object.freeze({scope:q.scope,mode:q.mode,channels:before.channels,sampleRate:before.sampleRate,frames:before.sampleCount,
   originalDigest:before.source.contentDigest,derivedDigest:after.source.contentDigest,requestedGain,effectiveGain,gainLimited:effectiveGain<requestedGain,
   originalMetrics:beforeMetrics,derivedMetrics:afterMetrics,originalSamples:Object.freeze(old),derivedSamples:Object.freeze(next),
   bytes:working,originalPreserved:q.bytes.equals(original),clippingPerformed:false,realReadsPerformed:false,realWritesPerformed:false,operationsEnabled:false});
 }catch{refuse();}
}
