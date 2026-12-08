// SS01: bounded non-destructive offline DSP for synthetic PCM16 buffers.
// No IO, arbitrary plugins, playback, real sources, or authorization.
import {inspectFixtureAudio} from './audio.mjs';
const refuse=()=>{throw Error('FIXTURE_DSP_REFUSED');};
const limits={maxBytes:262144,maxChunks:32,maxChannels:2,maxSampleRate:96000,maxSamples:32768};
import {processDspSamples} from '../../src/sound-dsp-core.mjs';
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const db=v=>10**(v/20);
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function range(b){for(let p=12;p<b.length;){const n=b.readUInt32LE(p+4);if(b.toString('latin1',p,p+4)==='data')return [p+8,p+8+n];p+=8+n+(n&1);}refuse();}
export function processFixtureDsp(input){
 try{
  const x=exact(input,['scope','path','bytes','chain','ceilingDb']);
  if(x.scope!=='synthetic-fixture'||typeof x.path!=='string'||!x.path.toLowerCase().endsWith('.wav')||!Buffer.isBuffer(x.bytes)||
   Object.getPrototypeOf(x.bytes)!==Buffer.prototype||!(x.bytes.buffer instanceof ArrayBuffer)||x.bytes.length>limits.maxBytes||
   !finite(x.ceilingDb,-24,0)||!Array.isArray(x.chain)||Object.getPrototypeOf(x.chain)!==Array.prototype||
   x.chain.length>8||Reflect.ownKeys(x.chain).length!==x.chain.length+1)refuse();
  const original=Buffer.from(x.bytes),working=Buffer.from(original);
  const inspect=bytes=>inspectFixtureAudio({scope:x.scope,path:x.path,bytes,limits});
  const info=inspect(original);if(info.codec!=='pcm-integer'||info.bitDepth!==16)refuse();
  const [start,end]=range(original),n=(end-start)/2,ch=info.channels;
  if(n!==info.sampleCount*ch)refuse();
  const result=processDspSamples({samples:Array.from({length:n},(_,i)=>original.readInt16LE(start+2*i)),rate:info.sampleRate,channels:ch,chain:x.chain,ceilingDb:x.ceilingDb});
  for(let i=0;i<n;i++)working.writeInt16LE(result.outputSamples[i],start+2*i);
  const after=inspect(working);
  if(after.sampleCount!==info.sampleCount||after.sampleRate!==info.sampleRate||after.channels!==ch||after.bitDepth!==16||
   !working.subarray(0,start).equals(original.subarray(0,start))||!working.subarray(end).equals(original.subarray(end))||!x.bytes.equals(original))refuse();
  return Object.freeze({scope:x.scope,sourceDigest:info.source.contentDigest,derivedDigest:after.source.contentDigest,frames:info.sampleCount,channels:ch,sampleRate:info.sampleRate,
   stages:result.stages,originalMetrics:result.originalMetrics,outputMetrics:result.outputMetrics,ceilingDb:x.ceilingDb,ceilingSample:result.ceilingSample,peakProtectionGain:result.peakProtectionGain,
   sourcePreserved:true,clippingPerformed:false,truePeakVerified:false,realReadsPerformed:false,realWritesPerformed:false,operationsEnabled:false,bytes:working});
 }catch{refuse();}
}
