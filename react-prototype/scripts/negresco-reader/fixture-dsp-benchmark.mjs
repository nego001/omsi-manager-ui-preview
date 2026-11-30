// SS09.1: bounded observational benchmark of the existing DSP and STFT engines.
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {processDspSamples} from '../../src/sound-dsp-core.mjs';
import {analyzeFixtureSpectrum} from '../../src/sound-spectral-core.mjs';
const fail=()=>{throw Error('FIXTURE_DSP_BENCHMARK_REFUSED');};
const freeze=Object.freeze;
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const rate=48000;
const sizes=freeze([4096,16384,32768]);
function summarize(values){
 const s=[...values].sort((a,b)=>a-b);
 return freeze({minMs:s[0],medianMs:s.length%2?s[s.length>>1]:(s[s.length/2-1]+s[s.length/2])/2,p95Ms:s[Math.ceil(s.length*.95)-1],maxMs:s.at(-1)});
}
function measure(run,iterations,frames){
 const warmup=run(),expected=digest(warmup),wall=[],cpu=[];
 let observedRss=process.memoryUsage().rss;
 for(let i=0;i<iterations;i++){
  const c=process.cpuUsage(),start=performance.now();
  const result=run(),elapsed=performance.now()-start,usage=process.cpuUsage(c);
  if(!Number.isFinite(elapsed)||elapsed<=0||digest(result)!==expected)fail();
  wall.push(elapsed);cpu.push((usage.user+usage.system)/1000);
  observedRss=Math.max(observedRss,process.memoryUsage().rss);
 }
 const timing=summarize(wall);
 return freeze({iterations,frames,wall:timing,cpu:summarize(cpu),framesPerSecond:frames*1000/timing.medianMs,
  realtimeFactor:(frames/rate)*1000/timing.medianMs,observedProcessRssBytes:observedRss,
  resultDigest:expected,sameRunnerRepeatabilityVerified:true});
}
export function benchmarkFixtureDsp(input){
 try{
  if(!input||Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).length!==3)fail();
  const get=k=>{const d=Object.getOwnPropertyDescriptor(input,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();return d.value;};
  const scope=get('scope'),frames=get('frames'),iterations=get('iterations');
  if(scope!=='synthetic-fixture'||!sizes.includes(frames)||!Number.isSafeInteger(iterations)||iterations<3||iterations>9)fail();
  const channels=2,samples=Array.from({length:frames*channels},(_,i)=>{
   const t=Math.floor(i/2)/rate,phase=i%2*.3;
   return Math.round(14000*Math.sin(2*Math.PI*375*t+phase)+3000*Math.sin(2*Math.PI*1500*t))||0;
  });
  const chain=[{type:'gain',db:3},{type:'highpass',hz:80,q:.707},{type:'peaking',hz:1000,q:1,db:4},{type:'lowpass',hz:6000,q:.707},{type:'compressor',thresholdDb:-18,ratio:4,attackMs:5,releaseMs:80}];
  const signalDigest=digest(samples);
  const dsp=measure(()=>processDspSamples({samples,rate,channels,chain,ceilingDb:-1}),iterations,frames);
  const spectrum=measure(()=>analyzeFixtureSpectrum({samples,rate,channels,channel:0,fftSize:2048}),iterations,frames);
  if(digest(samples)!==signalDigest)fail();
  return freeze({schemaVersion:1,scope,rate,channels,frames,iterations,signalDigest,
   environment:freeze({platform:process.platform,arch:process.arch,node:process.version}),
   dsp,spectrum,sourceUnchanged:true,measurementPolicy:'warmup-excluded-digest-outside-timing-observational',
   timingThresholdEnforced:false,peakMemoryMeasured:false,crossHostEquivalenceVerified:false,
   realAudioProcessed:false,audioPlayed:false,operationsEnabled:false});
 }catch{fail();}
}
