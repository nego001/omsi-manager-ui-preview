// SS04: bounded mono synthetic restoration; no file access, playback, or real repair claim.
import {fft,inverseFft} from './sound-fft-kernel.mjs';
const refuse=()=>{throw Error('FIXTURE_RESTORATION_REFUSED');};
const integer=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function copySamples(samples){
 if(!Array.isArray(samples)||Object.getPrototypeOf(samples)!==Array.prototype||!integer(samples.length,512,32768)||Reflect.ownKeys(samples).length!==samples.length+1)refuse();
 return Array.from({length:samples.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(samples,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value')||!integer(d.value,-32768,32767))refuse();return d.value===0?0:d.value;});
}
function saturation(samples){
 const runs=[];let total=0;
 for(let i=0;i<samples.length;){
  if(samples[i]!==32767&&samples[i]!==-32768){i++;continue;}
  const sign=Math.sign(samples[i]),start=i;
  while(i<samples.length&&(sign>0?samples[i]===32767:samples[i]===-32768))i++;
  total+=i-start;runs.push(Object.freeze({start,length:i-start,sign}));
 }
 return Object.freeze({railSamples:total,runs:Object.freeze(runs),clippingProven:false,recoveryVerified:false});
}
export function restoreFixtureAudio(input){
 const x=exact(input,['scope','samples','rate','noiseProfileFrames','strength','declick','clickThreshold']);
 if(x.scope!=='synthetic-fixture'||!integer(x.rate,8000,96000)||typeof x.strength!=='number'||!Number.isFinite(x.strength)||x.strength<0||x.strength>2||
 typeof x.declick!=='boolean'||!integer(x.clickThreshold,4000,24000))refuse();
 const source=copySamples(x.samples),n=512,hop=n/2;
 if(!integer(x.noiseProfileFrames,n,Math.min(8192,source.length-n))||x.noiseProfileFrames%hop!==0)refuse();
 const repaired=source.slice(),clicks=[];
 if(x.declick){
  // Only isolated impulses with mutually consistent immediate neighbors.
  // Detect from unchanged source; avoid adjacent edits and rail plateaus.
  for(let i=x.noiseProfileFrames+1;i<source.length-1;i++){
   const a=source[i-1],b=source[i],c=source[i+1],replacement=Math.round((a+c)/2);
   if(Math.abs(a-c)<=x.clickThreshold/2&&Math.abs(b-replacement)>=x.clickThreshold&&Math.abs(b-a)>=x.clickThreshold&&Math.abs(b-c)>=x.clickThreshold){
    if(clicks.length>=256)refuse();
    repaired[i]=replacement;clicks.push(Object.freeze({sample:i,before:b,after:replacement}));i++;
   }
  }
 }
 let output=repaired.slice(),profileWindows=0,protectedGain=1;
 if(x.strength>0){
  // Square-root Hann analysis/synthesis, 50% overlap, zero-padded edges.
  // Noise-only interval is explicitly selected by caller, not auto-detected.
  const window=Float64Array.from({length:n},(_,i)=>Math.sin(Math.PI*(i+.5)/n));
  const noisePower=new Float64Array(n),re=new Float64Array(n),im=new Float64Array(n);
  function transform(samples,start){
   im.fill(0);for(let j=0;j<n;j++)re[j]=(samples[start+j]??0)/32768*window[j];
   fft(re,im);
  }
  for(let start=0;start+n<=x.noiseProfileFrames;start+=hop){
   transform(source,start);profileWindows++;
   for(let k=0;k<n;k++)noisePower[k]+=re[k]*re[k]+im[k]*im[k];
  }
  for(let k=0;k<n;k++)noisePower[k]/=profileWindows;
  const accumulated=new Float64Array(source.length),weights=new Float64Array(source.length);
  for(let start=-hop;start<source.length;start+=hop){
   transform(repaired,start);
   // Conjugate pairs use the same attenuation, preserving a real inverse.
   for(let k=0;k<=n/2;k++){
    const power=re[k]*re[k]+im[k]*im[k];
    const gain=power===0?1:Math.sqrt(Math.max(.01,1-x.strength*noisePower[k]/power));
    re[k]*=gain;im[k]*=gain;
    if(k>0&&k<n/2){re[n-k]*=gain;im[n-k]*=gain;}
   }
   inverseFft(re,im);
   for(let j=0;j<n;j++){const i=start+j;if(i>=0&&i<source.length){accumulated[i]+=re[j]*window[j];weights[i]+=window[j]*window[j];}}
  }
  let peak=0;for(let i=0;i<source.length;i++){
   if(weights[i]<=0)refuse();accumulated[i]=accumulated[i]/weights[i]*32768;
   if(!Number.isFinite(accumulated[i]))refuse();peak=Math.max(peak,Math.abs(accumulated[i]));
  }
  protectedGain=peak>32767?32767/peak:1;
  output=Array.from(accumulated,v=>{const a=Math.sign(v)*Math.round(Math.abs(v)*protectedGain);if(!integer(a,-32767,32767))refuse();return a===0?0:a;});
 }
 return Object.freeze({scope:x.scope,samples:Object.freeze(output),rate:x.rate,frames:source.length,
  profileWindows,noiseProfileFrames:x.noiseProfileFrames,strength:x.strength,clicks:Object.freeze(clicks),
  saturation:saturation(source),protectedGain,sourcePreserved:true,qualityVerified:false,realReadsPerformed:false,realWritesPerformed:false,operationsEnabled:false});
}
