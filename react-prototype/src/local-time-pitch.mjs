// R05.4E.5 — bounded non-periodic sinc resampling and linked-channel WSOLA.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {editLocalWav} from './local-wav-edit.mjs';
export const MAX_TIME_PITCH_FRAMES=65536;
const fail=()=>{throw Error('LOCAL_TIME_PITCH_REFUSED');};
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const sinc=x=>Math.abs(x)<1e-12?1:Math.sin(Math.PI*x)/(Math.PI*x);
export async function transformLocalTimePitch(bytes,first,end,{durationRatio=1,semitones=0}={},isCurrent=()=>true){
 const m=inspectLocalPcmWav(bytes),n=end-first,ch=m.channels;
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||n<2048||n>MAX_TIME_PITCH_FRAMES||
 !Number.isFinite(durationRatio)||durationRatio<.5||durationRatio>2||!Number.isFinite(semitones)||semitones< -12||semitones>12||typeof isCurrent!=='function'||!isCurrent())fail();
 const target=Math.round(n*durationRatio),ratio=2**(semitones/12),mid=Math.round(n/ratio),src=new DataView(bytes);
 let data=new Float64Array(n*ch),segments=0,maxOffset=0;
 for(let i=0;i<data.length;i++)data[i]=src.getInt16(m.dataOffset+first*ch*2+i*2,true);
 if(semitones!==0){
  const output=new Float64Array(mid*ch),actual=n/mid,cutoff=Math.min(1,1/actual)*.94,radius=16;
  for(let f=0;f<mid;f++){
   if(f%1024===0){if(f)await pause();if(!isCurrent())fail();}
   const x=f*actual,center=Math.floor(x);let sum=0;
   for(let k=center-radius+1;k<=center+radius;k++){
    const distance=x-k;if(Math.abs(distance)>=radius)continue;
    const weight=cutoff*sinc(distance*cutoff)*(.5+.5*Math.cos(Math.PI*distance/radius));sum+=weight;
    const index=Math.max(0,Math.min(n-1,k));
    for(let c=0;c<ch;c++)output[f*ch+c]+=data[index*ch+c]*weight;
   }
   if(Math.abs(sum)<1e-9)fail();
   for(let c=0;c<ch;c++)output[f*ch+c]/=sum;
  }
  data=output;
 }
 if(mid!==target){
  const window=1024,hop=512,radius=256,out=new Float64Array(target*ch);
  out.set(data.subarray(0,Math.min(window,target)*ch));segments=1;
  for(let pos=hop;pos+hop<target;pos+=hop){
   if(segments%8===0){await pause();if(!isCurrent())fail();}
   const nominal=Math.max(0,Math.min(mid-window,Math.round(pos*mid/target)));
   const lo=Math.max(0,nominal-radius),hi=Math.min(mid-window,nominal+radius);
   let refPower=0,best=nominal,bestScore=-Infinity;
   for(let j=0;j<hop;j+=4)for(let c=0;c<ch;c++)refPower+=out[(pos+j)*ch+c]**2;
   function score(start){
    let dot=0,power=0;
    for(let j=0;j<hop;j+=4)for(let c=0;c<ch;c++){const v=data[(start+j)*ch+c];dot+=out[(pos+j)*ch+c]*v;power+=v*v;}
    return power>0?dot/Math.sqrt(power*refPower):-1;
   }
   function consider(start){const s=score(start);if(s>bestScore+1e-12||(Math.abs(s-bestScore)<=1e-12&&Math.abs(start-nominal)<Math.abs(best-nominal))){best=start;bestScore=s;}}
   if(refPower>0){
    consider(nominal);for(let start=lo;start<=hi;start+=4)consider(start);
    const coarse=best;for(let start=Math.max(lo,coarse-3);start<=Math.min(hi,coarse+3);start++)consider(start);
   }
   maxOffset=Math.max(maxOffset,Math.abs(best-nominal));segments++;
   for(let j=0;j<Math.min(window,target-pos);j++){
    const w=j<hop?j/(hop-1):1;
    for(let c=0;c<ch;c++){const i=(pos+j)*ch+c;out[i]=out[i]*(1-w)+data[(best+j)*ch+c]*w;}
   }
  }
  data=out;
 }
 if(!isCurrent()||data.length!==target*ch)fail();
 let peak=0;for(const v of data){if(!Number.isFinite(v))fail();peak=Math.max(peak,Math.abs(v));}
 const protection=peak>32768?32767/peak:1;
 const output=new ArrayBuffer(44+target*ch*2),d=new DataView(output);
 const header=editLocalWav(bytes,'trim',first,first+1).bytes;
 new Uint8Array(output,0,44).set(new Uint8Array(header,0,44));d.setUint32(4,output.byteLength-8,true);d.setUint32(40,target*ch*2,true);
 for(let i=0;i<data.length;i++)d.setInt16(44+i*2,Math.max(-32768,Math.min(32767,Math.round(data[i]*protection))),true);
 if(!isCurrent())fail();
 return Object.freeze({bytes:output,info:inspectLocalPcmWav(output),sourceFrames:n,intermediateFrames:mid,durationRatio:target/n,semitones,actualPitchRatio:n/mid,segments,maximumAlignmentOffset:maxOffset,protectionGain:protection,sourceModified:false,metadataPreserved:false,perceptualQualityVerified:false});
}
