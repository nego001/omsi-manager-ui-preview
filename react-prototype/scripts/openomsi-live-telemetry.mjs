// Explicit read-only polling; never creates the enable-file or starts openOMSI.
import {open,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {MAX_TELEMETRY_BYTES,decodeOpenOmsiTelemetry,assessTelemetry} from '../src/openomsi-telemetry-v2.mjs';
const refuse=()=>{throw Error('TELEMETRY_FILE_REFUSED');};
export async function readTelemetryFile(path){
 if(typeof path!=='string'||basename(path)!=='telemetry.json')refuse();
 const before=await lstat(path);if(!before.isFile()||before.isSymbolicLink()||before.size>MAX_TELEMETRY_BYTES)refuse();
 const f=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
 try{
  const s=await f.stat();if(!s.isFile()||s.size>MAX_TELEMETRY_BYTES||s.dev!==before.dev||s.ino!==before.ino)refuse();
  const buf=Buffer.alloc(s.size+1);let offset=0;
  while(offset<buf.length){const r=await f.read(buf,offset,buf.length-offset,offset);if(!r.bytesRead)break;offset+=r.bytesRead;}
  const after=await f.stat(),end=await lstat(path);
  if(offset!==s.size||after.size!==s.size||after.mtimeMs!==s.mtimeMs||!end.isFile()||end.isSymbolicLink()||end.dev!==s.dev||end.ino!==s.ino)refuse();
  return decodeOpenOmsiTelemetry(buf.subarray(0,offset));
 }finally{await f.close();}
}
export async function pollTelemetry(path,{count=120,intervalMs=500,signal,onRecord=()=>{}}={}){
 if(!Number.isSafeInteger(count)||count<1||count>7200||!Number.isSafeInteger(intervalMs)||intervalMs<250||intervalMs>5000||typeof onRecord!=='function')refuse();
 let previous=null;
 for(let i=0;i<count&&!signal?.aborted;i++){
  let record;
  try{const s=await readTelemetryFile(path);record=assessTelemetry(s,previous,Date.now()/1000);if(!['future','regressed','stale'].includes(record.freshness))previous=s;}
  catch{record=Object.freeze({source:'openomsi-telemetry-v2',freshness:'unavailable',player:null,runtimeAttested:false,sourceModified:false});}
  if(signal?.aborted)break;await onRecord(record);
  if(i+1<count&&!signal?.aborted)try{await sleep(intervalMs,undefined,{signal});}catch(e){if(!signal?.aborted)throw e;}
 }
}
async function main(args){
 if(args.length!==2&&args.length!==4||args[0]!=='--file'||(args.length===4&&(args[2]!=='--count'||!/^[1-9][0-9]{0,3}$/.test(args[3])))){process.stderr.write('Usage: node scripts/openomsi-live-telemetry.mjs --file /explicit/telemetry.json [--count 120]\n');process.exitCode=2;return;}
 const c=new AbortController();const stop=()=>c.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{await pollTelemetry(resolve(args[1]),{count:args.length===4?Number(args[3]):120,signal:c.signal,onRecord:r=>new Promise((ok,fail)=>process.stdout.write(JSON.stringify(r)+'\n',e=>e?fail(e):ok()))});}
 catch{process.stderr.write('Telemetry polling refused or interrupted.\n');process.exitCode=1;}
 finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await main(process.argv.slice(2));
