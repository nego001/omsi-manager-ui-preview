// Explicit coordinated session. No simulator launch, control or automatic device selection.
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {captureMonitor,parseCaptureArgs} from './openomsi-monitor-capture.mjs';
import {runWasapi,parseWasapiArgs} from './openomsi-wasapi-capture.mjs';
import {receiveBridge} from './openomsi-advanced-bridge.mjs';
import {captureByteBudget} from '../src/local-monitor-capture.mjs';
import {createSessionTimeline,correlateCaptureArrival} from '../src/local-capture-sync.mjs';
export async function runCaptureSession(options,{capture=captureMonitor,receive=receiveBridge,clock=()=>performance.now(),port=47836,signal,source='coordinated-local-monitor-and-udp'}={}){
 captureByteBudget(options.seconds);
 if(!['coordinated-local-monitor-and-udp','coordinated-wasapi-stream-and-udp'].includes(source))throw Error('SESSION_SOURCE_REFUSED');
 if(signal?.aborted)throw Error('SESSION_CANCELLED');
 const origin=clock(),elapsed=()=>clock()-origin,controller=new AbortController(),timeline=createSessionTimeline();
 const stop=()=>controller.abort();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();
 let ready,failed;const started=new Promise((ok,fail)=>{ready=ok;failed=fail;});
 let receiverError=null,receiverDone=false;
 const receiver=Promise.resolve().then(()=>receive({port,durationMs:(options.seconds+30)*1000,maxPackets:2049,signal:controller.signal,onReady:ready,onRecord:r=>timeline.ingest(r,elapsed())})).then(summary=>{receiverDone=true;if(!controller.signal.aborted){receiverError=Error('RECEIVER_ENDED_EARLY');failed(receiverError);stop();}return summary;},err=>{receiverError=err;failed(err);stop();return null;});
 try{
  // If cancelled before bind, receiver may return without invoking onReady.
  const bound=await Promise.race([started,receiver.then(()=>{throw Error('RECEIVER_NOT_READY');})]);
  if(controller.signal.aborted)throw Error('SESSION_CANCELLED');
  const result=await capture({...options,signal:controller.signal,clock:elapsed,includeEvidence:true});
  if(controller.signal.aborted||receiverDone||receiverError)throw Error('SESSION_INCOMPLETE');
  stop();const transport=await receiver;if(receiverError||!transport||signal?.aborted)throw Error('SESSION_INCOMPLETE');
  if(source==='coordinated-wasapi-stream-and-udp'&&(result.source!=='explicit-wasapi-stream-loopback'||result.timing?.method!=='wasapi-stream-pipe-arrival-v1'))throw Error('SESSION_CAPTURE_SOURCE_REFUSED');
  const records=timeline.snapshot(),alignment=correlateCaptureArrival(result,records);
  return {schemaVersion:1,source,sessionDurationMs:elapsed(),transport,capture:result,records,alignment,telemetrySourceAuthenticated:false,clockSynchronizationVerified:false,simulatorOriginVerified:false,layerIsolationVerified:false};
 }finally{stop();await receiver;signal?.removeEventListener('abort',stop);}
}
export function runWasapiSession(options,dependencies={}){
 return runCaptureSession(options,{...dependencies,source:'coordinated-wasapi-stream-and-udp',capture:dependencies.capture??(o=>runWasapi(o,{signal:o.signal,clock:o.clock,streamed:true}))});
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const c=new AbortController(),stop=()=>c.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{const args=process.argv.slice(2),win=args[0]==='--capture-wasapi',o=win?parseWasapiArgs(['--capture',...args.slice(1)]):parseCaptureArgs(args);if(o.list)throw Error('EXPLICIT_CAPTURE_REQUIRED');process.stderr.write('Capturing selected output (may include other applications) with local UDP. Close other receiver sessions. Ctrl+C cancels.\n');const r=await (win?runWasapiSession:runCaptureSession)({...o,output:resolve(o.output)},{signal:c.signal});process.stdout.write(JSON.stringify(r)+'\n');}
 catch{process.stderr.write('Coordinated session refused or incomplete. A completed WAV may exist; no synchronization claim. Usage: node scripts/openomsi-capture-session.mjs --capture-monitor --sink NAME --seconds 10 --output NEW.wav (Linux); --capture-wasapi --helper ABSOLUTE_EXE --endpoint TOKEN --seconds 10 --output NEW.wav (Windows).\n');process.exitCode=2;}
 finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
