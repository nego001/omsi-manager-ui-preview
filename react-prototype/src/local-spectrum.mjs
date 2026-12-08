// R03.4: bounded selected-file spectrum and pre-monitor sample level measurements.
import {inspectLocalPcmWav,readLocalPcmSegment} from './local-pcm-wav.mjs';
import {analyzeFixtureSpectrum} from './sound-spectral-core.mjs';
const fail=()=>{throw Error('LOCAL_SPECTRUM_REFUSED');};
export function analyzeLocalWav(bytes,first,end,channel,fftSize){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||first>=end||end-first>8192||![256,512,1024,2048].includes(fftSize)||end-first<fftSize||!Number.isInteger(channel)||channel<0||channel>=m.channels)fail();
 const s=readLocalPcmSegment(bytes,first,end-first);
 let peak=0,sum=0;
 for(let i=channel;i<s.samples.length;i+=m.channels){const x=s.samples[i]/32768;peak=Math.max(peak,Math.abs(x));sum+=x*x;}
 const rms=Math.sqrt(sum/(end-first)),db=x=>x===0?null:20*Math.log10(x);
 const spectrum=analyzeFixtureSpectrum({...s,channel,fftSize});
 return Object.freeze({first,end,peak,rms,peakDbfs:db(peak),rmsDbfs:db(rms),spectrum});
}
export function localSpectrogramBands(spectrum){
 // Max-bin pooling for display, not integrated band power.
 const frames=spectrum.frames,bins=spectrum.fftSize/2+1,bandCount=Math.min(48,bins);
 return Object.freeze(frames.map(f=>Object.freeze(Array.from({length:bandCount},(_,i)=>{
  const first=Math.floor(i*bins/bandCount),end=Math.floor((i+1)*bins/bandCount);
  let max=-120;for(let k=first;k<end;k++)max=Math.max(max,f.dbfs[k]);return max;
 }))));
}
