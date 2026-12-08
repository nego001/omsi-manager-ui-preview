// R03.5 — two-pass offline mixer for explicitly selected local WAV files.
import {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES} from './local-pcm-wav.mjs';
const fail=()=>{throw Error('LOCAL_MULTITRACK_REFUSED');};
export const MAX_MIX_TRACKS=8,MAX_MIX_SOURCE_BYTES=64*1024*1024;
const finite=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
export function mixLocalWavs(tracks,masterDb=0,ceilingDb=-1){
 if(!Array.isArray(tracks)||tracks.length<1||tracks.length>MAX_MIX_TRACKS||!finite(masterDb,-60,12)||!finite(ceilingDb,-24,0))fail();
 let rate=0,frames=0,total=0;
 const ids=new Set(),parsed=[];
 for(const t of tracks){
  if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||!finite(t.gainDb,-60,12)||!finite(t.pan,-1,1)||typeof t.mute!=='boolean'||typeof t.solo!=='boolean'||!Number.isSafeInteger(t.offset)||t.offset<0)fail();
  ids.add(t.id);
  const m=inspectLocalPcmWav(t.bytes);
  total+=t.bytes.byteLength;if(total>MAX_MIX_SOURCE_BYTES)fail();
  if(rate&&rate!==m.rate)fail();rate=m.rate;
  frames=Math.max(frames,t.offset+m.frames);
  if(!Number.isSafeInteger(frames)||44+frames*4>MAX_LOCAL_WAV_BYTES)fail();
  const g=10**(t.gainDb/20),a=(t.pan+1)*Math.PI/4;
  // Mono equal-power pan; stereo balance attenuates the opposite channel, center unity.
  const l=m.channels===1?(t.pan===1?0:Math.cos(a))*g:(t.pan>0?1-t.pan:1)*g;
  const r=m.channels===1?(t.pan===-1?0:Math.sin(a))*g:(t.pan<0?1+t.pan:1)*g;
  parsed.push({...t,m,d:new DataView(t.bytes),l,r});
 }
 const solo=parsed.some(t=>t.solo),active=parsed.filter(t=>!t.mute&&(!solo||t.solo));
 const master=10**(masterDb/20),ceiling=Math.floor(32767*10**(ceilingDb/20));
 function visit(consume){
  for(let f=0;f<frames;f++){
   let l=0,r=0;
   for(const t of active){
    const i=f-t.offset;if(i<0||i>=t.m.frames)continue;
    const at=t.m.dataOffset+i*t.m.channels*2;
    const left=t.d.getInt16(at,true)/32768,right=t.m.channels===1?left:t.d.getInt16(at+2,true)/32768;
    l+=left*t.l;r+=right*t.r;
   }
   consume(f,l*master,r*master);
  }
 }
 let peak=0;visit((_,l,r)=>{peak=Math.max(peak,Math.abs(l),Math.abs(r));});
 const protection=peak?Math.min(1,ceiling/(32768*peak)):1;
 const bytes=new ArrayBuffer(44+frames*4),d=new DataView(bytes);
 const text=(at,s)=>{for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i));};
 text(0,'RIFF');d.setUint32(4,bytes.byteLength-8,true);text(8,'WAVE');text(12,'fmt ');d.setUint32(16,16,true);
 d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);
 text(36,'data');d.setUint32(40,frames*4,true);
 let outputPeak=0,sum=0;
 visit((f,l,r)=>{for(let c=0;c<2;c++){const x=c?r:l,q=Math.sign(x)*Math.round(Math.abs(x)*32768*protection);if(!Number.isSafeInteger(q)||Math.abs(q)>ceiling)fail();d.setInt16(44+f*4+c*2,q,true);outputPeak=Math.max(outputPeak,Math.abs(q));sum+=(q/32768)**2;}});
 const info=inspectLocalPcmWav(bytes);
 return Object.freeze({bytes,info,peak:outputPeak/32768,rms:Math.sqrt(sum/(frames*2)),peakProtectionGain:protection,activeIds:Object.freeze(active.map(t=>t.id)),sourceModified:false,metadataPreserved:false});
}
