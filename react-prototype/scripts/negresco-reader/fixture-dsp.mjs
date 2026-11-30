// SS01: bounded non-destructive offline DSP for synthetic PCM16 buffers.
// No IO, arbitrary plugins, playback, real sources, or authorization.
import {inspectFixtureAudio} from './audio.mjs';
const refuse=()=>{throw Error('FIXTURE_DSP_REFUSED');};
const limits={maxBytes:262144,maxChunks:32,maxChannels:2,maxSampleRate:96000,maxSamples:32768};
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const db=v=>10**(v/20);
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function stageData(s,rate){
 const d=s&&Object.getOwnPropertyDescriptor(s,'type');if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();
 const t=d.value;
 if(t==='gain'){const a=exact(s,['type','db']);if(!finite(a.db,-24,24))refuse();return a;}
 if(['lowpass','highpass','peaking'].includes(t)){
  const a=exact(s,t==='peaking'?['type','hz','q','db']:['type','hz','q']);
  if(!finite(a.hz,20,Math.min(20000,rate*.45))||!finite(a.q,.2,8)||(t==='peaking'&&!finite(a.db,-18,18)))refuse();return a;
 }
 if(t==='compressor'){
  const a=exact(s,['type','thresholdDb','ratio','attackMs','releaseMs']);
  if(!finite(a.thresholdDb,-60,0)||!finite(a.ratio,1,20)||!finite(a.attackMs,.1,200)||!finite(a.releaseMs,5,2000))refuse();return a;
 }
 refuse();
}
function coefficients(s,rate){
 const w=2*Math.PI*s.hz/rate,c=Math.cos(w),alpha=Math.sin(w)/(2*s.q);
 let b0,b1,b2,a0,a1,a2;
 if(s.type==='lowpass'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+alpha;a1=-2*c;a2=1-alpha;}
 else if(s.type==='highpass'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+alpha;a1=-2*c;a2=1-alpha;}
 else {const A=10**(s.db/40);b0=1+alpha*A;b1=-2*c;b2=1-alpha*A;a0=1+alpha/A;a1=-2*c;a2=1-alpha/A;}
 return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
}
function measure(values){
 let peak=0,sum=0;for(const x of values){if(!Number.isFinite(x)||Math.abs(x)>1e6)refuse();peak=Math.max(peak,Math.abs(x));sum+=x*x;}
 return Object.freeze({peak,rms:Math.sqrt(sum/values.length),peakDbfs:peak===0?null:20*Math.log10(peak)});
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
  const chain=Array.from({length:x.chain.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x.chain,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();return Object.freeze(stageData(d.value,info.sampleRate));});
  const [start,end]=range(original),n=(end-start)/2,ch=info.channels;
  if(n!==info.sampleCount*ch)refuse();
  const signal=Float64Array.from({length:n},(_,i)=>original.readInt16LE(start+2*i)/32768);
  const originalMetrics=measure(signal),stages=[];
  for(const s of chain){
   let minGain=1;
   if(s.type==='gain'){const g=db(s.db);for(let i=0;i<n;i++)signal[i]*=g;}
   else if(s.type==='compressor'){
    // Stereo linked peak detector; causal attack/release. Not a true-peak or lookahead limiter.
    const attack=Math.exp(-1/(info.sampleRate*s.attackMs/1000)),release=Math.exp(-1/(info.sampleRate*s.releaseMs/1000));
    const threshold=db(s.thresholdDb);let g=1;
    for(let i=0;i<n;i+=ch){
     let peak=0;for(let c=0;c<ch;c++)peak=Math.max(peak,Math.abs(signal[i+c]));
     const desired=peak>threshold?(peak/threshold)**(1/s.ratio-1):1;
     const a=desired<g?attack:release;g=a*g+(1-a)*desired;minGain=Math.min(minGain,g);
     for(let c=0;c<ch;c++)signal[i+c]*=g;
    }
   }else{
    const [b0,b1,b2,a1,a2]=coefficients(s,info.sampleRate),z1=new Float64Array(ch),z2=new Float64Array(ch);
    for(let i=0;i<n;i++){const c=i%ch,v=signal[i],y=b0*v+z1[c];z1[c]=b1*v-a1*y+z2[c];z2[c]=b2*v-a2*y;signal[i]=y;}
   }
   stages.push(Object.freeze({settings:s,metrics:measure(signal),minimumCompressorGain:s.type==='compressor'?minGain:null}));
  }
  // Offline global sample-peak ceiling; no hard clipping and no claim of true-peak limiting.
  const pre=measure(signal),ceiling=Math.floor(32767*db(x.ceilingDb)),gain=pre.peak?Math.min(1,ceiling/(32768*pre.peak)):1;
  const output=new Float64Array(n);
  for(let i=0;i<n;i++){const v=Math.sign(signal[i])*Math.round(Math.abs(signal[i])*32768*gain);
   if(!Number.isSafeInteger(v)||Math.abs(v)>ceiling)refuse();working.writeInt16LE(v,start+i*2);output[i]=v/32768;}
  const after=inspect(working);
  if(after.sampleCount!==info.sampleCount||after.sampleRate!==info.sampleRate||after.channels!==ch||after.bitDepth!==16||
   !working.subarray(0,start).equals(original.subarray(0,start))||!working.subarray(end).equals(original.subarray(end))||!x.bytes.equals(original))refuse();
  return Object.freeze({scope:x.scope,sourceDigest:info.source.contentDigest,derivedDigest:after.source.contentDigest,frames:info.sampleCount,channels:ch,sampleRate:info.sampleRate,
   stages:Object.freeze(stages),originalMetrics,outputMetrics:measure(output),ceilingDb:x.ceilingDb,ceilingSample:ceiling,peakProtectionGain:gain,
   sourcePreserved:true,clippingPerformed:false,truePeakVerified:false,realReadsPerformed:false,realWritesPerformed:false,operationsEnabled:false,bytes:working});
 }catch{refuse();}
}
