// R05.4E.1 — explicit noise-only profile and bounded real PCM16 spectral subtraction.
import {fft,inverseFft} from './sound-fft-kernel.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {editLocalWav} from './local-wav-edit.mjs';
export const MAX_RESTORE_FRAMES=262144,MAX_NOISE_PROFILE_FRAMES=32768;
const n=1024,hop=512;
const fail=()=>{throw Error('LOCAL_AUDIO_RESTORATION_REFUSED');};
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function restoreLocalNoise(bytes,profileFirst,profileEnd,first,end,strength,isCurrent=()=>true){
 const m=inspectLocalPcmWav(bytes),length=end-first,profileLength=profileEnd-profileFirst;
 if(![profileFirst,profileEnd,first,end].every(Number.isSafeInteger)||profileFirst<0||profileEnd>m.frames||first<0||end>m.frames||
 profileLength<n||profileLength>MAX_NOISE_PROFILE_FRAMES||length<n||length>MAX_RESTORE_FRAMES||
 !(profileEnd<=first||end<=profileFirst)||typeof strength!=='number'||!Number.isFinite(strength)||strength<0||strength>2||
 typeof isCurrent!=='function'||!isCurrent())fail();
 const src=new DataView(bytes),read=(f,c)=>src.getInt16(m.dataOffset+(f*m.channels+c)*2,true)/32768;
 const copy=editLocalWav(bytes,'trim',first,end),out=new DataView(copy.bytes);
 const window=Float64Array.from({length:n},(_,i)=>Math.sin(Math.PI*(i+.5)/n));
 const values=new Float64Array(length*m.channels),re=new Float64Array(n),im=new Float64Array(n);
 let inputSquares=0,profileSquares=0,outputSquares=0,peak=0,work=0;
 const profileWindows=Math.floor((profileLength-n)/hop)+1;
 async function checkpoint(){
  if(++work%32===0)await yieldTask();
  if(!isCurrent())fail();
 }
 for(let c=0;c<m.channels;c++){
  const power=new Float64Array(n/2+1);
  for(let i=profileFirst;i<profileEnd;i++){const s=read(i,c);profileSquares+=s*s;}
  for(let i=0;i<length;i++){const s=read(first+i,c);inputSquares+=s*s;values[i*m.channels+c]=s;}
  if(strength===0)continue;
  function transform(start,lo,hi){
   im.fill(0);for(let j=0;j<n;j++){const i=start+j;re[j]=(i>=lo&&i<hi?read(i,c):0)*window[j];}fft(re,im);
  }
  for(let start=profileFirst;start+n<=profileEnd;start+=hop){
   transform(start,profileFirst,profileEnd);
   for(let k=0;k<=n/2;k++)power[k]+=re[k]*re[k]+im[k]*im[k];
   await checkpoint();
  }
  for(let k=0;k<=n/2;k++)power[k]/=profileWindows;
  const acc=new Float64Array(length),weights=new Float64Array(length);
  for(let start=-hop;start<length;start+=hop){
   transform(first+start,first,end);
   for(let k=0;k<=n/2;k++){
    const p=re[k]*re[k]+im[k]*im[k],g=p===0?1:Math.sqrt(Math.max(.01,1-strength*power[k]/p));
    re[k]*=g;im[k]*=g;if(k>0&&k<n/2){re[n-k]*=g;im[n-k]*=g;}
   }
   inverseFft(re,im);
   for(let j=0;j<n;j++){const i=start+j;if(i>=0&&i<length){acc[i]+=re[j]*window[j];weights[i]+=window[j]*window[j];}}
   await checkpoint();
  }
  for(let i=0;i<length;i++){if(weights[i]<=0)fail();const s=acc[i]/weights[i];if(!Number.isFinite(s))fail();values[i*m.channels+c]=s;}
 }
 if(!isCurrent())fail();
 for(const s of values)peak=Math.max(peak,Math.abs(s));
 const protection=strength===0||peak===0?1:Math.min(1,32767/32768/peak);
 for(let i=0;i<values.length;i++){
  // Bypass retains every original PCM sample, including the negative digital rail.
  const q=strength===0?out.getInt16(44+i*2,true):Math.max(-32767,Math.min(32767,Math.round(values[i]*protection*32768)));
  out.setInt16(44+i*2,q,true);outputSquares+=(q/32768)**2;
 }
 if(!isCurrent())fail();
 return Object.freeze({bytes:copy.bytes,info:inspectLocalPcmWav(copy.bytes),first,end,profileFirst,profileEnd,strength,profileWindows,
 inputRms:Math.sqrt(inputSquares/values.length),outputRms:Math.sqrt(outputSquares/values.length),profileRms:Math.sqrt(profileSquares/(profileLength*m.channels)),protection,sourceModified:false,metadataPreserved:false,qualityVerified:false});
}
