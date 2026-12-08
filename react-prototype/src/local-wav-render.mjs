// R02: full-file local PCM16 gain with global peak protection, canonical derivative.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
const fail=()=>{throw Error('LOCAL_WAV_RENDER_REFUSED');};
export function renderLocalWavGain(bytes,gainDb,ceilingDb=-1){
 const m=inspectLocalPcmWav(bytes);
 if(typeof gainDb!=='number'||!Number.isFinite(gainDb)||gainDb< -24||gainDb>12||typeof ceilingDb!=='number'||!Number.isFinite(ceilingDb)||ceilingDb< -24||ceilingDb>0)fail();
 const src=new DataView(bytes),n=m.frames*m.channels,requested=10**(gainDb/20),ceiling=Math.floor(32767*10**(ceilingDb/20));
 let peak=0;
 for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(src.getInt16(m.dataOffset+i*2,true)));
 const protection=peak?Math.min(1,ceiling/(peak*requested)):1;
 const out=new ArrayBuffer(44+2*n),d=new DataView(out);
 const text=(at,s)=>{for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i));};
 text(0,'RIFF');d.setUint32(4,out.byteLength-8,true);text(8,'WAVE');text(12,'fmt ');d.setUint32(16,16,true);
 d.setUint16(20,1,true);d.setUint16(22,m.channels,true);d.setUint32(24,m.rate,true);d.setUint32(28,m.rate*m.channels*2,true);d.setUint16(32,m.channels*2,true);d.setUint16(34,16,true);
 text(36,'data');d.setUint32(40,2*n,true);
 let outputPeak=0,sum=0;
 for(let i=0;i<n;i++){
  const s=src.getInt16(m.dataOffset+i*2,true)/32768*requested;
  const q=Math.sign(s)*Math.round(Math.abs(s)*32768*protection);
  if(!Number.isSafeInteger(q)||Math.abs(q)>ceiling)fail();
  d.setInt16(44+i*2,q,true);outputPeak=Math.max(outputPeak,Math.abs(q));sum+=(q/32768)**2;
 }
 const verified=inspectLocalPcmWav(out);if(verified.frames!==m.frames||verified.channels!==m.channels||verified.rate!==m.rate)fail();
 return Object.freeze({bytes:out,frames:m.frames,channels:m.channels,rate:m.rate,peak:outputPeak/32768,rms:Math.sqrt(sum/n),peakProtectionGain:protection,metadataPreserved:false,sourceModified:false});
}
export function localWavDerivativeName(name){
 if(typeof name!=='string')fail();
 const stem=name.replace(/\.wav$/i,'').replace(/[^A-Za-z0-9_-]/g,'_').slice(0,80)||'audio';
 return 'negresco-'+stem+'-processado.wav';
}
