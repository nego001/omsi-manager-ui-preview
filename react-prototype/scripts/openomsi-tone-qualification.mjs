// R05.6C.1 — offline operator tone evidence; no device access or playback.
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readEvidenceFile} from './openomsi-audio-evidence.mjs';
import {pcmToCaptureWav,captureByteBudget} from '../src/local-monitor-capture.mjs';
import {inspectLocalPcmWav} from '../src/local-pcm-wav.mjs';
import {measureAudioEvidence} from '../src/local-audio-evidence.mjs';
const fail=()=>{throw Error('TONE_QUALIFICATION_REFUSED');};
const sha=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
export const TONE_PROFILE=Object.freeze({seconds:15,rate:48000,leftHz:750,rightHz:1500,amplitude:0.125});
export function createQualificationTone(){
 const pcm=new Uint8Array(captureByteBudget(TONE_PROFILE.seconds)),d=new DataView(pcm.buffer);
 for(let i=0;i<TONE_PROFILE.seconds*48000;i++){
  const fade=Math.min(1,i/4800,(TONE_PROFILE.seconds*48000-1-i)/4800);
  for(let c=0;c<2;c++)d.setInt16(i*4+c*2,Math.round(32767*TONE_PROFILE.amplitude*fade*Math.sin(2*Math.PI*(c?1500:750)*i/48000)),true);
 }
 return pcmToCaptureWav(pcm,TONE_PROFILE.seconds);
}
export function reviewQualificationTone(wav,manifest){
 const m=inspectLocalPcmWav(wav);
 if(!manifest||typeof manifest!=='object'||!['explicit-local-sink-monitor','explicit-wasapi-render-loopback'].includes(manifest.source)||manifest.schemaVersion!==1||manifest.mixedOutputPossible!==true||manifest.simulatorOriginVerified!==false||manifest.layerIsolationVerified!==false)fail();
 if(!Number.isInteger(manifest.seconds)||manifest.seconds<5||manifest.seconds>10||m.rate!==48000||m.channels!==2||m.frames!==manifest.seconds*48000||manifest.bytes!==wav.byteLength||typeof manifest.sha256!=='string'||!/^[0-9a-f]{64}$/.test(manifest.sha256)||sha(wav)!==manifest.sha256)fail();
 if(manifest.source==='explicit-local-sink-monitor'&&(typeof manifest.sink!=='string'||!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,199}$/.test(manifest.sink)||manifest.monitor!==manifest.sink+'.monitor'))fail();
 if(manifest.source==='explicit-wasapi-render-loopback'&&(typeof manifest.endpoint!=='string'||manifest.endpoint.length<4||manifest.endpoint.length>2048||manifest.endpoint.length%4!==0||!/^[0-9a-f]+$/.test(manifest.endpoint)))fail();
 const evidence=measureAudioEvidence(wav),channels=[750,1500].map((expectedHz,c)=>{
  let matched=0,silent=0,rails=0,minRms=1,maxRms=0;
  for(const w of evidence.windows){const o=w.channels[c];if(o.silent)silent++;rails+=o.railSamples;minRms=Math.min(minRms,o.rms);maxRms=Math.max(maxRms,o.rms);
   if(o.spectrum&&Math.abs(o.spectrum.peakBinHz-expectedHz)<=o.spectrum.resolutionHz&&o.rms>=0.001)matched++;
  }
  const windows=evidence.windows.length;
  return {channel:c,expectedHz,windows,matched,ratio:matched/windows,silentWindows:silent,railSamples:rails,minRms,maxRms,consistent:matched/windows>=0.8&&rails===0};
 });
 return {schemaVersion:1,method:'offline-stereo-known-tone-consistency',source:manifest.source,wavSha256:manifest.sha256,bytes:wav.byteLength,seconds:manifest.seconds,frames:m.frames,channels,consistent:channels.every(c=>c.consistent),manifestHashMatches:true,importedMeasurementsReused:false,physicalDeviceVerified:false,simulatorVerified:false,sourceIsolated:false,clockSynchronizationVerified:false,sourceModified:false,limitations:['manifest provenance not authenticated','generated or replayed fixture can pass','frequency consistency only; not distortion, calibrated level or channel isolation proof','operator must separately document actual playback and capture']};
}
export async function runToneQualification(args){
 if(args.length===3&&args[0]==='--generate'&&args[1]==='--output'&&extname(args[2]).toLowerCase()==='.wav'){
  const wav=createQualificationTone();await writeFile(resolve(args[2]),new Uint8Array(wav),{flag:'wx',mode:0o600});
  return {schemaVersion:1,source:'generated-reference-tone',sha256:sha(wav),bytes:wav.byteLength,...TONE_PROFILE,played:false,deviceVerified:false};
 }
 if(args.length!==5||args[0]!=='--review')fail();
 const o=Object.create(null);for(let i=1;i<args.length;i+=2){if(!['--wav','--manifest'].includes(args[i])||Object.hasOwn(o,args[i])||!args[i+1])fail();o[args[i]]=args[i+1];}
 if(!o['--wav']||!o['--manifest'])fail();
 const wav=await readEvidenceFile(resolve(o['--wav']),'.wav',32*1024*1024),raw=await readEvidenceFile(resolve(o['--manifest']),'.json',8*1024*1024);
 return reviewQualificationTone(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength),JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{const r=await runToneQualification(process.argv.slice(2));process.stdout.write(JSON.stringify(r,null,2)+'\n');if(r.consistent===false)process.exitCode=3;}
 catch{process.stderr.write('Tone qualification refused. Use --generate --output NEW.wav or --review --wav CAPTURE.wav --manifest CAPTURE.json.\n');process.exitCode=2;}
}
