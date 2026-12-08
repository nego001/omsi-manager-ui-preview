// R03.1 — exact min/max envelopes of explicitly selected PCM data.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
const fail=()=>{throw Error('LOCAL_WAVEFORM_REFUSED');};
export function localWaveform(bytes,first,end,bins=512){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||first>=end||!Number.isSafeInteger(bins)||bins<1||bins>2048)fail();
 const count=Math.min(bins,end-first),view=new DataView(bytes),channels=[];
 for(let c=0;c<m.channels;c++){
  const points=[];
  for(let i=0;i<count;i++){
   const lo=first+Math.floor(i*(end-first)/count),hi=first+Math.floor((i+1)*(end-first)/count);
   let min=32767,max=-32768;
   for(let f=lo;f<hi;f++){const x=view.getInt16(m.dataOffset+(f*m.channels+c)*2,true);min=Math.min(min,x);max=Math.max(max,x);}
   points.push(Object.freeze({first:lo,end:hi,min,max}));
  }
  channels.push(Object.freeze(points));
 }
 return Object.freeze({first,end,channels:Object.freeze(channels)});
}
export function copyLocalChannel(bytes,channel,first,end,destination){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isSafeInteger(channel)||channel<0||channel>=m.channels||!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||first>=end||!(destination instanceof Float32Array)||destination.length!==end-first)fail();
 const d=new DataView(bytes);
 for(let i=0;i<destination.length;i++)destination[i]=d.getInt16(m.dataOffset+((first+i)*m.channels+channel)*2,true)/32768;
}
