// R05.4E.3 — measured persistent narrow spectral peaks; explicit user-selected attenuation.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {analyzeLocalWav} from './local-spectrum.mjs';
import {editLocalWav} from './local-wav-edit.mjs';
import {renderLocalWavRack} from './local-wav-rack.mjs';
export const MAX_ADAPTIVE_EQ_FRAMES=262144;
const fail=()=>{throw Error('LOCAL_ADAPTIVE_EQ_REFUSED');};
function region(bytes,first,end){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||end-first<2048||end-first>MAX_ADAPTIVE_EQ_FRAMES)fail();
 return m;
}
export function suggestLocalAdaptiveEq(bytes,first,end,minProminence=12){
 const m=region(bytes,first,end);
 if(!Number.isFinite(minProminence)||minProminence<6||minProminence>30)fail();
 const n=2048,spacing=m.rate/n,starts=[...new Set([first,first+Math.floor((end-first-n)/2),end-n])],candidates=[];
 const maxHz=Math.min(20000,m.rate*.45);
 for(let c=0;c<m.channels;c++){
  const frames=starts.map(s=>analyzeLocalWav(bytes,s,s+n,c,n).spectrum.spectrum.map(b=>b.dbfs));
  const need=Math.ceil(frames.length*2/3);
  for(let k=9;k<n/2-8;k++){
   const hz=k*spacing;if(hz<80||hz>maxHz)continue;
   const observations=[];
   for(const f of frames){
    const level=f[k];if(level< -75||level<f[k-1]||level<=f[k+1])continue;
    const neighbor=[];for(let j=3;j<=8;j++)neighbor.push(f[k-j],f[k+j]);
    neighbor.sort((a,b)=>a-b);const floor=(neighbor[5]+neighbor[6])/2,contrast=level-floor;
    if(contrast>=minProminence)observations.push({level,contrast});
   }
   if(observations.length>=need){
    const prominence=Math.min(...observations.map(o=>o.contrast));
    candidates.push({hz,channel:c,windows:observations.length,prominenceDb:prominence,peakDbfs:Math.max(...observations.map(o=>o.level)),q:Math.max(2,Math.min(8,hz/(spacing*6))),db:-Math.min(9,Math.max(3,Math.round(prominence/3)))});
   }
  }
 }
 candidates.sort((a,b)=>b.windows-a.windows||b.peakDbfs-a.peakDbfs||b.prominenceDb-a.prominenceDb||a.hz-b.hz||a.channel-b.channel);
 const chosen=[];
 for(const p of candidates){if(chosen.some(x=>Math.abs(x.hz-p.hz)<Math.max(3*spacing,Math.min(x.hz,p.hz)*.08)))continue;chosen.push(Object.freeze(p));if(chosen.length===3)break;}
 return Object.freeze({first,end,fftSize:n,binSpacingHz:spacing,windowCount:starts.length,bands:Object.freeze(chosen),sourceModified:false,acousticDefectVerified:false});
}
export function renderLocalAdaptiveEq(bytes,first,end,bands,ceilingDb=-1){
 const m=region(bytes,first,end);
 if(!Array.isArray(bands)||bands.length>3||!Number.isFinite(ceilingDb)||ceilingDb< -24||ceilingDb>0)fail();
 const chain=bands.map(b=>{
  if(!b||!Number.isFinite(b.hz)||b.hz<80||b.hz>Math.min(20000,m.rate*.45)||!Number.isFinite(b.q)||b.q<2||b.q>8||!Number.isFinite(b.db)||b.db< -9||b.db>=0)fail();
  return {type:'peaking',hz:b.hz,q:b.q,db:b.db};
 });
 const copy=editLocalWav(bytes,'trim',first,end);
 if(!chain.length)return Object.freeze({bytes:copy.bytes,info:copy.info,first,end,bandCount:0,peakProtectionGain:1,sourceModified:false,metadataPreserved:false});
 const rendered=renderLocalWavRack(copy.bytes,chain,ceilingDb);
 return Object.freeze({bytes:rendered.bytes,info:inspectLocalPcmWav(rendered.bytes),first,end,bandCount:chain.length,peakProtectionGain:rendered.peakProtectionGain,sourceModified:false,metadataPreserved:false});
}
