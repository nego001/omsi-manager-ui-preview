// R05.4E.6 — explicit file descriptors, bounded sequential full-WAV derivatives.
import {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES} from './local-pcm-wav.mjs';
import {normalizeLocalWav} from './local-audio-normalization.mjs';
import {renderLocalWavRackAsync} from './local-wav-rack.mjs';
export const MAX_BATCH_FILES=16,MAX_BATCH_BYTES=64*1024*1024;
const fail=()=>{throw Error('LOCAL_AUDIO_BATCH_REFUSED');};
const db=x=>x===0?null:20*Math.log10(x);
const finite=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
export async function processLocalAudioBatch(files,settings,isCurrent=()=>true,onProgress=()=>{}){
 if(!Array.isArray(files)||files.length<1||files.length>MAX_BATCH_FILES||typeof isCurrent!=='function'||!isCurrent()||typeof onProgress!=='function'||!settings)fail();
 const mode=settings.mode,ceilingDb=settings.ceilingDb;
 if(!['rms','peak','rack'].includes(mode)||!finite(ceilingDb,-12,-1))fail();
 const targetDb=settings.targetDb,maxBoostDb=settings.maxBoostDb,gainDb=settings.gainDb,highpass=settings.highpass;
 if(mode==='rack'?!finite(gainDb,-24,12)||!finite(highpass,0,1000)||(highpass!==0&&highpass<20):!finite(targetDb,mode==='rms'?-30:-12,mode==='rms'?-10:-1)||!finite(maxBoostDb,0,12))fail();
 const queue=files.map((f,i)=>{
  if(!f||typeof f.name!=='string'||f.name.length<5||f.name.length>255||!/\.wav$/i.test(f.name)||/[\/\\\x00-\x1f\x7f]/u.test(f.name)||!Number.isSafeInteger(f.size)||f.size<0||f.size>MAX_LOCAL_WAV_BYTES||typeof f.read!=='function')fail();
  const name=f.name,stem=name.replace(/\.wav$/i,'').replace(/[^A-Za-z0-9_-]/g,'_').slice(0,72)||'audio';
  return Object.freeze({name,size:f.size,read:f.read.bind(f),outputName:'negresco-batch-'+String(i+1).padStart(2,'0')+'-'+stem+'.wav'});
 });
 const inputBytes=queue.reduce((n,f)=>n+f.size,0);
 if(inputBytes>MAX_BATCH_BYTES)fail();
 const rows=[];let retainedBytes=0;
 for(let i=0;i<queue.length;i++){
  if(!isCurrent())fail();const f=queue[i];
  onProgress(i,queue.length,f.name);if(!isCurrent())fail();
  let b=null,result=null,status='read-failed',outputRmsDb=null,outputPeakDb=null,targetReached=null;
  try{b=await f.read();if(!(b instanceof ArrayBuffer)||b.byteLength!==f.size)b=null;}catch{}
  if(!isCurrent())fail();
  if(b){
   let m=null;try{m=inspectLocalPcmWav(b);}catch{}
   status='invalid-wav';
   if(m){
    status='processing-failed';
    try{
     if(mode==='rack'){
      const chain=[{type:'gain',db:gainDb}];if(highpass)chain.push({type:'highpass',hz:highpass,q:.707});
      result=await renderLocalWavRackAsync(b,chain,ceilingDb,4096,isCurrent);
      outputRmsDb=db(result.rms);outputPeakDb=db(result.peak);
     }else{
      result=await normalizeLocalWav(b,0,m.frames,{mode,targetDb,ceilingDb,maxBoostDb},isCurrent);
      outputRmsDb=result.outputRmsDb;outputPeakDb=result.outputPeakDb;targetReached=result.targetReached;
     }
     if(result.bytes.byteLength>f.size||retainedBytes+result.bytes.byteLength>MAX_BATCH_BYTES)fail();
     const verified=inspectLocalPcmWav(result.bytes);if(verified.frames!==m.frames||verified.rate!==m.rate||verified.channels!==m.channels)fail();
     status='processed';retainedBytes+=result.bytes.byteLength;
    }catch{result=null;outputRmsDb=null;outputPeakDb=null;targetReached=null;}
   }
  }
  if(!isCurrent())fail();
  rows.push(Object.freeze({name:f.name,outputName:f.outputName,status,inputBytes:f.size,bytes:result?.bytes??null,outputRmsDb,outputPeakDb,targetReached}));
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 if(!isCurrent())fail();onProgress(queue.length,queue.length,'');
 if(!isCurrent())fail();
 return Object.freeze({mode,inputBytes,retainedBytes,rows:Object.freeze(rows),sourceModified:false,metadataPreserved:false});
}
