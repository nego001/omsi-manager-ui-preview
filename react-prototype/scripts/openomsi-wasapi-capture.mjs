// Explicit operator-built native helper; no implicit executable discovery.
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {lstat,writeFile} from 'node:fs/promises';
import {resolve,isAbsolute,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {collectWasapiStream} from './wasapi-stream-collector.mjs';
import {captureByteBudget,pcmToCaptureWav} from '../src/local-monitor-capture.mjs';
import {measureAudioEvidence} from '../src/local-audio-evidence.mjs';
const exec=promisify(execFile),fail=()=>{throw Error('WASAPI_REFUSED');};
export const validEndpointToken=s=>typeof s==='string'&&s.length>=4&&s.length<=2048&&s.length%4===0&&/^[0-9a-f]+$/.test(s);
export function parseEndpointList(text){
 if(typeof text!=='string'||text.length>2100000)fail();
 const rows=text.split(/\r?\n/);if(rows.at(-1)==='')rows.pop();
 if(rows.length>1024||rows.some(x=>!validEndpointToken(x))||new Set(rows).size!==rows.length)fail();
 return rows;
}
// Versioned ASCII framing with UTF-16 hex names. Labels are display-only; never select by name.
export function parseEndpointDetails(text){
 if(typeof text!=='string'||text.length>4300000)fail();
 const rows=text.split(/\r?\n/);if(rows.at(-1)==='')rows.pop();
 if(rows.shift()!=='NEGRESCO-WASAPI-LIST-2'||rows.length>1024)fail();
 const seen=new Set();
 return rows.map(row=>{
  const parts=row.split('\t'),[token,hex]=parts;
  if(parts.length!==2||!validEndpointToken(token)||seen.has(token)||!(hex==='-'||validEndpointToken(hex)))fail();
  seen.add(token);let label=null;
  if(hex!=='-'){
   const units=hex.match(/.{4}/g).map(x=>parseInt(x,16));const raw=String.fromCharCode(...units);
   // Reject malformed surrogate sequences, hidden controls and deceptive directional formatting.
   if(!/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(raw)&&!(/[\ud800-\udfff]/u.test(raw))&&raw.trim())label=raw.trim();
  }
  return {token,label,displayName:label??'Saída sem nome',kind:'render'};
 });
}
export function prepareWasapiEvidence(pcm,seconds){
 if(!(pcm instanceof Uint8Array)||pcm.byteLength!==captureByteBudget(seconds))fail();
 const bytes=pcmToCaptureWav(pcm,seconds);
 return {wav:Buffer.from(bytes),evidence:measureAudioEvidence(bytes)};
}
export function parseWasapiArgs(args){
 if(args.length!==3&&args.length!==9)fail();
 const mode=args[0];if(mode!=='--list'&&mode!=='--capture')fail();
 if((mode==='--list'&&args.length!==3)||(mode==='--capture'&&args.length!==9))fail();
 const out={list:mode==='--list'},keys={'--helper':'helper','--endpoint':'endpoint','--seconds':'seconds','--output':'output'};
 for(let i=1;i<args.length;i+=2){if(!Object.hasOwn(keys,args[i])||Object.hasOwn(out,keys[args[i]])||!args[i+1])fail();out[keys[args[i]]]=args[i+1];}
 if(!out.helper||!isAbsolute(out.helper)||extname(out.helper).toLowerCase()!=='.exe')fail();
 if(!out.list){if(!validEndpointToken(out.endpoint)||!/^[1-9][0-9]?$/.test(out.seconds)||extname(out.output??'').toLowerCase()!=='.wav')fail();out.seconds=Number(out.seconds);captureByteBudget(out.seconds);}
 return out;
}
async function checkHelper(path){
 if(process.platform!=='win32'||!isAbsolute(path)||extname(path).toLowerCase()!=='.exe')fail();
 const s=await lstat(path);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>32*1024*1024)fail();
}
export async function runWasapi(o,{signal,clock=()=>performance.now(),streamed=false}={}){
 await checkHelper(o.helper);if(signal?.aborted)fail();
 const common={windowsHide:true,shell:false,signal};
 const {stdout}=await exec(o.helper,['--list-details'],{...common,encoding:'utf8',timeout:5000,maxBuffer:4400000});
 const devices=parseEndpointDetails(stdout);if(o.list)return {schemaVersion:2,devices,source:'active-render-endpoints',microphone:false};
 if(!devices.some(d=>d.token===o.endpoint))fail();
 const expected=captureByteBudget(o.seconds);
 try{await lstat(o.output);fail();}catch(e){if(e?.code!=='ENOENT')throw e;}
 // Legacy buffer mode is deliberately not eligible for coordinated correlation.
 let pcm,timing=null;
 if(streamed){
  if(signal?.aborted)fail();
  const startMs=clock(),child=spawn(o.helper,['--capture-stream-v1',o.endpoint,String(o.seconds)],{windowsHide:true,shell:false,stdio:['ignore','pipe','pipe']});
  ({pcm,timing}=await collectWasapiStream(child,o.seconds,{signal,clock,startMs}));
 }else{
  const r=await exec(o.helper,['--capture',o.endpoint,String(o.seconds)],{...common,encoding:'buffer',timeout:o.seconds*1000+12000,maxBuffer:expected+4096});pcm=r.stdout;
 }
 if(signal?.aborted)fail();
 const {wav,evidence}=prepareWasapiEvidence(pcm,o.seconds);
 if(signal?.aborted)fail();
 await writeFile(o.output,wav,{flag:'wx',mode:0o600});
 return {schemaVersion:1,source:streamed?'explicit-wasapi-stream-loopback':'explicit-wasapi-render-loopback',...(timing?{timing}:{}),endpoint:o.endpoint,seconds:o.seconds,sha256:createHash('sha256').update(wav).digest('hex'),bytes:wav.length,evidence,mixedOutputPossible:true,simulatorOriginVerified:false,layerIsolationVerified:false,clockSynchronizationVerified:false,deviceTimestampAvailable:false,helperAuthenticityVerified:false};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const c=new AbortController(),stop=()=>c.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{const o=parseWasapiArgs(process.argv.slice(2));if(!o.list)process.stderr.write('Capturing selected Windows output; other applications may be included. Ctrl+C cancels.\n');process.stdout.write(JSON.stringify(await runWasapi(o,{signal:c.signal}))+'\n');}
 catch{process.stderr.write('WASAPI refused. Use a trusted locally built absolute --helper path; --list or --capture --endpoint TOKEN --seconds 10 --output NEW.wav.\n');process.exitCode=2;}
 finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
