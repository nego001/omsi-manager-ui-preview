// Explicit evidence import; never records microphone, starts simulator or writes source.
import {open,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {MAX_LOCAL_WAV_BYTES} from '../src/local-pcm-wav.mjs';
import {measureAudioEvidence,alignEvidence} from '../src/local-audio-evidence.mjs';
const fail=()=>{throw Error('EVIDENCE_FILE_REFUSED');};
export async function readEvidenceFile(path,extension,max){
 if(extname(path).toLowerCase()!==extension)fail();
 const before=await lstat(path);if(!before.isFile()||before.isSymbolicLink()||before.size<1||before.size>max)fail();
 const f=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
 try{
  const s=await f.stat();if(!s.isFile()||s.size!==before.size||s.dev!==before.dev||s.ino!==before.ino)fail();
  const b=Buffer.alloc(s.size+1);let offset=0;while(offset<b.length){const r=await f.read(b,offset,b.length-offset,offset);if(!r.bytesRead)break;offset+=r.bytesRead;}
  const after=await f.stat(),end=await lstat(path);if(offset!==s.size||after.size!==s.size||after.mtimeMs!==s.mtimeMs||!end.isFile()||end.isSymbolicLink()||end.dev!==s.dev||end.ino!==s.ino)fail();
  return b.subarray(0,offset);
 }finally{await f.close();}
}
export async function importAudioEvidence(args){
 const keys={'--wav':'wav','--telemetry':'telemetry','--audio-anchor-ms':'audioAnchorMs','--telemetry-anchor-ms':'telemetryAnchorMs','--window-ms':'windowMs'};
 const options=Object.create(null);
 if(args.length<2||args.length>10||args.length%2)fail();
 for(let i=0;i<args.length;i+=2){if(!Object.hasOwn(keys,args[i])||!args[i+1]||Object.hasOwn(options,keys[args[i]]))fail();options[keys[args[i]]]=args[i+1];}
 if(!options.wav||Boolean(options.telemetry)!==Boolean(options.audioAnchorMs!==undefined)||Boolean(options.telemetry)!==Boolean(options.telemetryAnchorMs!==undefined))fail();
 for(const k of ['audioAnchorMs','telemetryAnchorMs','windowMs'])if(options[k]!==undefined){if(!/^\d{1,10}(?:\.\d{1,3})?$/.test(options[k]))fail();options[k]=Number(options[k]);}
 const bytes=await readEvidenceFile(resolve(options.wav),'.wav',MAX_LOCAL_WAV_BYTES);
 const audio=measureAudioEvidence(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),{windowMs:options.windowMs??250});
 let alignment=null;
 if(options.telemetry){const b=await readEvidenceFile(resolve(options.telemetry),'.json',2*1024*1024);const snapshot=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));alignment=alignEvidence(audio,snapshot,{audioAnchorMs:options.audioAnchorMs,telemetryAnchorMs:options.telemetryAnchorMs});}
 return {schemaVersion:1,audio,alignment};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{const r=await importAudioEvidence(process.argv.slice(2));process.stdout.write(JSON.stringify(r)+'\n');}catch{process.stderr.write('Evidence refused. Usage: node scripts/openomsi-audio-evidence.mjs --wav /path/recording.wav [--window-ms 250] [--telemetry snapshot.json --audio-anchor-ms 0 --telemetry-anchor-ms 1000]\n');process.exitCode=2;}}
