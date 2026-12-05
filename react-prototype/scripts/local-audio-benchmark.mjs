// R05.2 — isolated-process benchmarks of production local WAV algorithms.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {openSync,fstatSync,readSync,closeSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {cpus,totalmem} from 'node:os';
import {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES} from '../src/local-pcm-wav.mjs';
import {renderLocalWavRack} from '../src/local-wav-rack.mjs';
import {mixLocalWavs} from '../src/local-multitrack.mjs';
import {analyzeLocalWav} from '../src/local-spectrum.mjs';
import {localWaveform} from '../src/local-waveform.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const sha=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
const cases=['rack','mix','spectrum','waveform','selected-rack'];
const chain=[{type:'gain',db:3},{type:'highpass',hz:80,q:.707},{type:'peaking',hz:1000,q:1,db:3},{type:'lowpass',hz:3000,q:.707},{type:'compressor',thresholdDb:-18,ratio:4,attackMs:5,releaseMs:80}];
function wav(frames,channels=2,seed=0){
 const b=new ArrayBuffer(44+frames*channels*2),d=new DataView(b),str=(at,s)=>{for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i));};
 str(0,'RIFF');d.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,channels,true);d.setUint32(24,48000,true);d.setUint32(28,48000*channels*2,true);d.setUint16(32,channels*2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,b.byteLength-44,true);
 for(let i=0;i<frames*channels;i++)d.setInt16(44+2*i,((i*7919+seed*997)%30001)-15000,true);
 return b;
}
function readSelected(path){
 const fd=openSync(path,'r');
 try{const stat=fstatSync(fd);check(stat.isFile()&&stat.size>=44&&stat.size<=MAX_LOCAL_WAV_BYTES,'Selected WAV size/type refused');const b=new ArrayBuffer(stat.size),v=new Uint8Array(b);let at=0;while(at<v.length){const n=readSync(fd,v,at,v.length-at,null);check(n>0,'Incomplete WAV read');at+=n;}check(fstatSync(fd).size===stat.size,'WAV size changed during read');inspectLocalPcmWav(b);return b;}finally{closeSync(fd);}
}
function measure(kind,quick,path){
 let src,tracks,run,validate,frames,rate=48000,iterations=1,inputBytes;
 if(kind==='mix'){
  frames=quick?8192:Math.floor((8*1024*1024-44)/4);
  tracks=Array.from({length:8},(_,i)=>({id:String(i),bytes:wav(frames,2,i),offset:quick?i*10:i*frames,gainDb:-12,pan:(i-3.5)/3.5,mute:false,solo:false}));
  // Four overlapping pairs on the full-size timeline (8 sources within 64 MiB).
  for(let i=0;i<8;i++)tracks[i].offset=quick?i*10:Math.floor(i/2)*frames;
  const extent=Math.max(...tracks.map(t=>t.offset+frames));inputBytes=tracks.reduce((n,t)=>n+t.bytes.byteLength,0);
  run=()=>mixLocalWavs(tracks);validate=r=>{check(r.info.frames===extent&&r.info.channels===2&&r.activeIds.length===8&&r.peak<=10**(-1/20),'mix invariant');return {outputBytes:r.bytes.byteLength,outputFrames:r.info.frames,digest:sha(r.bytes)};};
 }else{
  src=kind==='selected-rack'?readSelected(path):wav(kind==='spectrum'?8192:quick?8192:Math.floor((MAX_LOCAL_WAV_BYTES-44)/4));
  const m=inspectLocalPcmWav(src);frames=m.frames;rate=m.rate;inputBytes=src.byteLength;
  if(kind==='rack'||kind==='selected-rack'){
   const adjusted=chain.map(s=>s.hz?{...s,hz:Math.min(s.hz,rate*.45)}:s);
   run=()=>renderLocalWavRack(src,adjusted,-1,4096);validate=r=>{check(r.frames===frames&&r.channels===m.channels&&r.peak<=10**(-1/20)&&r.scratchBytes<=65536,'rack invariant');return {outputBytes:r.bytes.byteLength,scratchBytes:r.scratchBytes,digest:sha(r.bytes)};};
  }else if(kind==='spectrum'){
   iterations=quick?3:32;run=()=>{let r;for(let i=0;i<iterations;i++)r=analyzeLocalWav(src,0,8192,i%2,2048);return r;};validate=r=>{check(r.spectrum.frames.length===7&&Number.isFinite(r.rms),'FFT invariant');return {windows:r.spectrum.frames.length,fftSize:2048,digest:sha(new TextEncoder().encode(JSON.stringify(r)).buffer)};};
  }else{
   run=()=>localWaveform(src,0,frames,512);validate=r=>{check(r.channels.length===m.channels&&r.channels[0].length===512,'waveform invariant');return {bins:r.channels[0].length,digest:sha(new TextEncoder().encode(JSON.stringify(r)).buffer)};};
  }
 }
 const inputs=tracks?tracks.map(t=>t.bytes):[src],before=inputs.map(sha);
 const memoryBefore=process.memoryUsage(),cpuBefore=process.cpuUsage(),start=performance.now();
 const result=run(),elapsedMs=performance.now()-start,cpu=process.cpuUsage(cpuBefore),memoryAfter=process.memoryUsage(),maxRssKiB=process.resourceUsage().maxRSS;
 const evidence=validate(result);
 check(inputs.every((b,i)=>sha(b)===before[i]),'source changed');
 return {case:kind,source:kind==='selected-rack'?'user-selected-file':'generated-stress-fixture',inputBytes,framesPerSource:frames,sampleRate:rate,iterations,elapsedMs,cpuUserMs:cpu.user/1000,cpuSystemMs:cpu.system/1000,memoryBefore,memoryAfter,maxRssKiB,sourceUnchanged:true,...evidence};
}
function main(args){
 if(args[0]==='--child'){const kind=args[1];check(cases.includes(kind),'Unknown case');const quick=args[2]==='quick';console.log(JSON.stringify(measure(kind,quick,args[3])));return;}
 const quick=args.includes('--quick'),local=args[0]==='--wav';
 check((local&&args.length===2&&args[1])||(!local&&(args.length===0||(args.length===1&&quick))),'Usage: node scripts/local-audio-benchmark.mjs [--quick | --wav PATH]');
 const selected=local?['selected-rack']:cases.slice(0,4),results=[];
 for(const kind of selected){
  const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child',kind,quick?'quick':'full',...(local?[args[1]]:[])],{encoding:'utf8',timeout:180000,maxBuffer:1024*1024,windowsHide:true});
  check(!child.error&&child.status===0,'Benchmark child failed: '+kind+' '+(child.stderr??'').slice(0,400));results.push(JSON.parse(child.stdout));
 }
 console.log(JSON.stringify({schema:1,scope:local?'selected-local-wav':'generated-stress-fixtures',profile:quick?'quick':'full',platform:process.platform,arch:process.arch,node:process.version,cpu:cpus()[0]?.model??'unknown',logicalCpus:cpus().length,totalMemoryBytes:totalmem(),results,physicalPlaybackVerified:false,uiResponsivenessMeasured:false},null,2));
}
main(process.argv.slice(2));
