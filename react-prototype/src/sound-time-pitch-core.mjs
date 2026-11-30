// SS06.2: bounded offline WSOLA and periodic pitch transformation for synthetic PCM16.
// No I/O, playback or claim of perceptual quality. Linked channel alignment.
import {buildFixtureLoop} from './sound-loop-core.mjs';
const fail=()=>{throw Error('FIXTURE_TIME_PITCH_REFUSED');};
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
function record(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();out[k]=d.value;}return out;
}
function wsola(samples,ch,target){
 const count=samples.length/ch,window=512,hop=256,search=128;
 if(count===target)return {samples:samples.slice(),segments:0,maximumOffset:0};
 const out=new Float64Array(target*ch);
 const first=Math.min(window,target);
 for(let i=0;i<first*ch;i++)out[i]=samples[i];
 let segments=1,maximumOffset=0;
 for(let pos=hop;pos+hop<target;pos+=hop){
  const nominal=Math.min(count-window,Math.round(pos*count/target));
  const lo=Math.max(0,nominal-search),hi=Math.min(count-window,nominal+search);
  let best=nominal,bestScore=-Infinity,referencePower=0;
  for(let j=0;j<hop*ch;j++)referencePower+=out[pos*ch+j]**2;
  if(referencePower>0){
   for(let start=lo;start<=hi;start++){
    let dot=0,power=0;
    for(let j=0;j<hop*ch;j++){const v=samples[start*ch+j];dot+=out[pos*ch+j]*v;power+=v*v;}
    const score=power>0?dot/Math.sqrt(power*referencePower):-1;
    if(score>bestScore+1e-12||(Math.abs(score-bestScore)<=1e-12&&Math.abs(start-nominal)<Math.abs(best-nominal))){bestScore=score;best=start;}
   }
  }
  maximumOffset=Math.max(maximumOffset,Math.abs(best-nominal));segments++;
  const end=Math.min(window,target-pos);
  for(let j=0;j<end;j++){
   const a=j<hop?j/(hop-1):1;
   for(let c=0;c<ch;c++){const i=(pos+j)*ch+c;out[i]=out[i]*(1-a)+samples[(best+j)*ch+c]*a;}
  }
 }
 return {samples:Array.from(out,v=>Math.round(v)||0),segments,maximumOffset};
}
export function transformFixtureTimePitch(input){
 const x=record(input,['scope','samples','rate','channels','mode','amount']);
 if(x.scope!=='synthetic-fixture'||!integer(x.rate,8000,96000)||![1,2].includes(x.channels)||
 !Array.isArray(x.samples)||Object.getPrototypeOf(x.samples)!==Array.prototype||x.samples.length%x.channels||
 !integer(x.samples.length/x.channels,2048,8192)||Reflect.ownKeys(x.samples).length!==x.samples.length+1||
 !['stretch','pitch'].includes(x.mode)||typeof x.amount!=='number'||!Number.isFinite(x.amount)||
 (x.mode==='stretch'?(x.amount<.5||x.amount>2):(x.amount< -12||x.amount>12)))fail();
 const source=Array.from({length:x.samples.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x.samples,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value')||!integer(d.value,-32768,32767))fail();return d.value||0;});
 const n=source.length/x.channels,target=x.mode==='stretch'?Math.round(n*x.amount):n;
 let intermediate=source,actualPitchRatio=1,protection=1;
 if(x.mode==='pitch'&&x.amount!==0){
  const r=buildFixtureLoop({scope:x.scope,samples:source,rate:x.rate,channels:x.channels,start:0,end:n,crossfadeFrames:0,speed:2**(x.amount/12)});
  intermediate=r.samples;actualPitchRatio=r.actualSpeed;protection=r.peakProtectionGain;
 }
 const result=wsola(intermediate,x.channels,target);
 if(result.samples.length!==target*x.channels||result.samples.some(v=>!integer(v,-32768,32767)))fail();
 return Object.freeze({scope:x.scope,mode:x.mode,amount:x.amount,rate:x.rate,channels:x.channels,sourceFrames:n,intermediateFrames:intermediate.length/x.channels,
 outputFrames:target,durationRatio:target/n,actualPitchRatio,segments:result.segments,maximumAlignmentOffset:result.maximumOffset,
 samples:Object.freeze(result.samples),peakProtectionGain:protection,sourcePreserved:true,pitchPreservationVerified:false,perceptualQualityVerified:false,
 periodicResamplerUsed:x.mode==='pitch'&&x.amount!==0,operationsEnabled:false});
}
