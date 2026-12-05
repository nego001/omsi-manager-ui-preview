// Versioned raw PCM stream from an explicitly reviewed native helper.
// The first pipe payload arrival is a process-clock estimate, NOT a device timestamp.
import {captureByteBudget,makeCaptureTiming} from '../src/local-monitor-capture.mjs';
import {performance} from 'node:perf_hooks';
const HEADER=Buffer.from('NEGRESCO-WASAPI-PCM-1\n','ascii');
export function collectWasapiStream(child,seconds,{signal,clock=()=>performance.now(),startMs=clock()}={}){
 const target=captureByteBudget(seconds),pcm=Buffer.alloc(target);
 let headerAt=0,offset=0,first=null,last=null,firstBytes=0,reason=null,done=false;
 return new Promise((ok,fail)=>{
  const stop=why=>{if(!reason)reason=why;try{child.kill();}catch{}};
  const abort=()=>stop('cancelled');
  const timer=setTimeout(()=>stop('timeout'),seconds*1000+12000);
  const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);};
  child.stdout.on('data',chunk=>{
   if(done||reason)return;
   if(!Buffer.isBuffer(chunk)){stop('invalid chunk');return;}
   let at=0;
   while(headerAt<HEADER.length&&at<chunk.length){if(chunk[at++]!==HEADER[headerAt++]){stop('invalid protocol');return;}}
   const size=chunk.length-at;if(!size)return;
   if(offset+size>target){stop('excess data');return;}
   const now=clock();if(first===null){first=now;firstBytes=size;}last=now;
   chunk.copy(pcm,offset,at);offset+=size;
  });
  child.stderr?.resume();child.once('error',()=>stop('spawn error'));
  child.once('close',(code,sig)=>{
   if(done)return;done=true;cleanup();
   if(reason||signal?.aborted||code!==0||sig||headerAt!==HEADER.length||offset!==target||first===null){fail(Error('WASAPI_STREAM_INCOMPLETE'));return;}
   try{ok({pcm,timing:{...makeCaptureTiming({startMs,firstChunkMs:first,lastChunkMs:last,seconds}),captureStartMs:startMs,firstChunkBytes:firstBytes,method:'wasapi-stream-pipe-arrival-v1'}});}catch(e){fail(e);}
  });
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 });
}
