// R05.4E.4 — linked-channel two-pass normalization, bounded memory and explicit peak constraints.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
const fail=()=>{throw Error('LOCAL_NORMALIZATION_REFUSED');};
const db=x=>x===0?null:20*Math.log10(x);
const block=131072;
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function normalizeLocalWav(bytes,first,end,{mode='rms',targetDb=-18,ceilingDb=-1,maxBoostDb=6}={},isCurrent=()=>true){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||end<=first||
 !['rms','peak'].includes(mode)||!Number.isFinite(targetDb)||targetDb<(mode==='rms'?-30:-12)||targetDb>(mode==='rms'?-10:-1)||
 !Number.isFinite(ceilingDb)||ceilingDb< -12||ceilingDb> -1||!Number.isFinite(maxBoostDb)||maxBoostDb<0||maxBoostDb>12||
 typeof isCurrent!=='function'||!isCurrent())fail();
 const frames=end-first,ch=m.channels,n=frames*ch,src=new DataView(bytes),offset=m.dataOffset+first*ch*2;
 let peak=0,squares=0;
 for(let start=0;start<n;start+=block){
  if(!isCurrent())fail();
  for(let i=start;i<Math.min(n,start+block);i++){const x=src.getInt16(offset+i*2,true);peak=Math.max(peak,Math.abs(x));squares+=(x/32768)**2;}
  if(start+block<n)await pause();
 }
 if(!isCurrent())fail();
 const rms=Math.sqrt(squares/n),peakDb=db(peak/32768),rmsDb=db(rms),measured=mode==='rms'?rmsDb:peakDb;
 const requestedDb=measured===null?0:targetDb-measured;
 const quietGuard=rms<.001&&requestedDb>0;
 const boost=Math.min(requestedDb,quietGuard?0:maxBoostDb);
 const ceiling=Math.floor(32768*10**(ceilingDb/20)),peakLimit=peak?20*Math.log10(ceiling/peak):0;
 const appliedDb=peak?Math.min(boost,peakLimit):0,gain=10**(appliedDb/20);
 const output=new ArrayBuffer(44+2*n),d=new DataView(output),label=(at,s)=>{for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i));};
 label(0,'RIFF');d.setUint32(4,output.byteLength-8,true);label(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,ch,true);d.setUint32(24,m.rate,true);d.setUint32(28,m.rate*ch*2,true);d.setUint16(32,ch*2,true);d.setUint16(34,16,true);label(36,'data');d.setUint32(40,n*2,true);
 let outputPeak=0,outputSquares=0;
 for(let start=0;start<n;start+=block){
  if(!isCurrent())fail();
  for(let i=start;i<Math.min(n,start+block);i++){const x=src.getInt16(offset+i*2,true),q=Math.sign(x)*Math.round(Math.abs(x)*gain);if(Math.abs(q)>ceiling)fail();d.setInt16(44+i*2,q,true);outputPeak=Math.max(outputPeak,Math.abs(q));outputSquares+=(q/32768)**2;}
  if(start+block<n)await pause();
 }
 if(!isCurrent())fail();
 const outputRmsDb=db(Math.sqrt(outputSquares/n)),outputPeakDb=db(outputPeak/32768),achieved=mode==='rms'?outputRmsDb:outputPeakDb;
 return Object.freeze({bytes:output,info:inspectLocalPcmWav(output),first,end,mode,targetDb,ceilingDb,maxBoostDb,requestedDb,appliedDb,inputRmsDb:rmsDb,inputPeakDb:peakDb,outputRmsDb,outputPeakDb,quietGuard,boostLimited:requestedDb>boost+1e-9,peakLimited:boost>peakLimit+1e-9&&peak>0,targetReached:achieved!==null&&Math.abs(achieved-targetDb)<=.1,sourceModified:false,metadataPreserved:false});
}
