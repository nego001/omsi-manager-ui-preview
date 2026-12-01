// Linux only, explicit named sink monitor. Fixed system binaries; no shell or fallback.
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {lstat,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {selectMonitor,captureByteBudget,pcmToCaptureWav,makeCaptureTiming,CAPTURE_RATE,CAPTURE_CHANNELS} from '../src/local-monitor-capture.mjs';
import {measureAudioEvidence} from '../src/local-audio-evidence.mjs';
const execute=promisify(execFile),fail=()=>{throw Error('MONITOR_CAPTURE_REFUSED');};
const env=()=>{const e={...process.env,LC_ALL:'C'};for(const k of Object.keys(e))if(k.startsWith('PULSE_')||k.startsWith('LD_'))delete e[k];return e;};
async function localServer(){
 if(process.platform!=='linux'||typeof process.getuid!=='function')fail();
 const socket='/run/user/'+process.getuid()+'/pulse/native';const s=await lstat(socket);
 if(!s.isSocket()||s.uid!==process.getuid())fail();
 return 'unix:'+socket;
}
async function list(server,kind){
 const {stdout}=await execute('/usr/bin/pactl',['--server='+server,'list','short',kind],{encoding:'utf8',timeout:3000,maxBuffer:256*1024,env:env()});
 const lines=stdout.trim().split(/\r?\n/).filter(Boolean);
 if(lines.length>1024)fail();return lines.map(x=>x.split('\t')[1]).filter(Boolean);
}
export async function listMonitors(){
 const server=await localServer(),sinks=await list(server,'sinks'),sources=await list(server,'sources');
 return sinks.flatMap(sink=>{try{return [{sink,monitor:selectMonitor(sinks,sources,sink)}];}catch{return [];}});
}
export function collectPcm(child,seconds,{signal,clock=()=>performance.now()}={}){
 const max=captureByteBudget(seconds),buffer=Buffer.alloc(max),startMs=clock();let firstChunkMs=null,firstChunkBytes=0,lastChunkMs=null,offset=0,finished=false,complete=false,reason=null,killTimer;
 return new Promise((ok,failResult)=>{
  const deadline=setTimeout(()=>stop('timeout'),seconds*1000+8000);
  const abort=()=>stop('cancelled');
  function stop(why){if(finished)return;if(why)reason=why;try{child.kill('SIGTERM');}catch{}if(!killTimer)killTimer=setTimeout(()=>{try{child.kill('SIGKILL');}catch{}},1000);}
  function cleanup(){clearTimeout(deadline);clearTimeout(killTimer);signal?.removeEventListener('abort',abort);}
  child.stdout.on('data',chunk=>{
   if(finished||reason||complete)return;
   const at=clock();if(firstChunkMs===null){firstChunkMs=at;firstChunkBytes=Math.min(chunk.length,max);}lastChunkMs=at;
   const n=Math.min(chunk.length,max-offset);chunk.copy(buffer,offset,0,n);offset+=n;
   if(offset===max){complete=true;stop(null);}
  });
  child.stderr?.resume();
  child.once('error',()=>{reason='spawn-failure';});
  child.once('close',(code,sig)=>{if(finished)return;finished=true;cleanup();if(reason||!complete||offset!==max||!(code===0||sig==='SIGTERM'||sig==='SIGKILL')){failResult(Error('CAPTURE_INCOMPLETE'));return;}try{ok({pcm:buffer,timing:{...makeCaptureTiming({startMs,firstChunkMs,lastChunkMs,seconds}),captureStartMs:startMs,firstChunkBytes}});}catch(e){failResult(e);}});
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 });
}
export async function captureMonitor({sink,seconds,output,signal,clock=()=>performance.now(),includeEvidence=false}){
 captureByteBudget(seconds);if(signal?.aborted||typeof output!=='string'||extname(output).toLowerCase()!=='.wav')fail();
 const server=await localServer(),monitor=selectMonitor(await list(server,'sinks'),await list(server,'sources'),sink);
 // Refuse pre-existing output before opening any audio stream; exclusive write still enforced at end.
 try{await lstat(output);fail();}catch(e){if(e?.code!=='ENOENT')throw e;}
 if(signal?.aborted)fail();
 const child=spawn('/usr/bin/parec',['--server='+server,'--device='+monitor,'--raw','--format=s16le','--rate='+CAPTURE_RATE,'--channels='+CAPTURE_CHANNELS,'--latency-msec=100','--client-name=Negresco-Evidence'],{shell:false,env:env(),stdio:['ignore','pipe','pipe']});
 const {pcm,timing}=await collectPcm(child,seconds,{signal,clock});
 if(signal?.aborted)fail();
 const wavBytes=pcmToCaptureWav(pcm,seconds),wav=Buffer.from(wavBytes);
 const evidence=includeEvidence?measureAudioEvidence(wavBytes):null;
 if(signal?.aborted)fail();
 await writeFile(output,wav,{flag:'wx',mode:0o600});
 return {schemaVersion:1,source:'explicit-local-sink-monitor',sink,monitor,bytes:wav.byteLength,sha256:createHash('sha256').update(wav).digest('hex'),rate:CAPTURE_RATE,channels:CAPTURE_CHANNELS,seconds,timing,...(evidence?{evidence}:{}),sourceModified:false,simulatorOriginVerified:false,layerIsolationVerified:false,mixedOutputPossible:true};
}
export function parseCaptureArgs(args){
 if(args.length===1&&args[0]==='--list')return {list:true};
 if(args.length!==7||args[0]!=='--capture-monitor')fail();
 const keys={'--sink':'sink','--seconds':'seconds','--output':'output'},v={};
 for(let i=1;i<args.length;i+=2){if(!Object.hasOwn(keys,args[i])||Object.hasOwn(v,keys[args[i]])||!args[i+1])fail();v[keys[args[i]]]=args[i+1];}
 if(!v.sink||!v.output||!/^[1-9][0-9]?$/.test(v.seconds))fail();v.seconds=Number(v.seconds);captureByteBudget(v.seconds);return v;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const c=new AbortController(),stop=()=>c.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{const v=parseCaptureArgs(process.argv.slice(2));if(v.list)process.stdout.write(JSON.stringify(await listMonitors())+'\n');else{process.stderr.write('Recording selected output monitor (may include other applications). Ctrl+C cancels.\n');const r=await captureMonitor({...v,output:resolve(v.output),signal:c.signal});process.stdout.write(JSON.stringify(r)+'\n');}}
 catch{process.stderr.write('Capture refused or incomplete. Linux local PulseAudio-compatible service required; use --list or --capture-monitor --sink NAME --seconds 10 --output NEW.wav.\n');process.exitCode=2;}
 finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
