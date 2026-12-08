// SS07.2: synthetic vehicle event scheduling and listener perspective.
import {renderFixtureEngine} from './sound-engine-designer.mjs';
import {mixFixtureTracks} from './sound-mix-core.mjs';
import {processDspSamples} from './sound-dsp-core.mjs';
const fail=()=>{throw Error('FIXTURE_VEHICLE_ENVIRONMENT_REFUSED');};
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
function record(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();out[k]=d.value;}return out;
}
const types=['gear','air','door'];
const duration={gear:.12,air:.3,door:.24};
export function renderFixtureVehicleEnvironment(input){
 const x=record(input,['scope','rate','frames','points','events','perspective','distance','bearing']);
 if(x.scope!=='synthetic-fixture'||!integer(x.rate,8000,48000)||!integer(x.frames,256,16384)||
 !['interior','exterior'].includes(x.perspective)||!finite(x.distance,1,50)||!finite(x.bearing,-1,1)||
 !Array.isArray(x.events)||Object.getPrototypeOf(x.events)!==Array.prototype||x.events.length>8||Reflect.ownKeys(x.events).length!==x.events.length+1)fail();
 const events=Array.from({length:x.events.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(x.events,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();
  const e=record(d.value,['type','frame','intensity']);
  if(!types.includes(e.type)||!integer(e.frame,0,x.frames-1)||!finite(e.intensity,0,1))fail();
  const count=Math.round(duration[e.type]*x.rate);if(e.frame+count>x.frames)fail();
  return {...e,count};
 });
 if(events.some((e,i)=>i>0&&e.frame<events[i-1].frame))fail();
 const base=renderFixtureEngine({scope:x.scope,rate:x.rate,frames:x.frames,points:x.points,masterDb:0});
 const buffers=types.map(()=>new Float64Array(x.frames)),reports=[];
 for(const e of events){
  const buffer=buffers[types.indexOf(e.type)];let seed=0x12345678^(e.frame+types.indexOf(e.type)),previous=0,phase=0,peak=0;
  for(let j=0;j<e.count;j++){
   const t=j/(e.count-1),env=Math.sin(Math.PI*t)**2;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1,high=noise-previous;previous=noise;
   const hz=e.type==='gear'?480-300*t:e.type==='door'?180+160*t:1000;
   const v=e.type==='air'?high*.5:e.type==='gear'?.65*Math.sin(phase)+.2*noise:.65*Math.sin(phase)+.25*Math.sin(phase*2)+.1*noise;
   const sample=j===0||j===e.count-1?0:Math.round(5000*e.intensity*env*v)||0;
   buffer[e.frame+j]+=sample;peak=Math.max(peak,Math.abs(sample));
   phase=(phase+2*Math.PI*hz/x.rate)%(2*Math.PI);
  }
  reports.push(Object.freeze({type:e.type,frame:e.frame,frames:e.count,intensity:e.intensity,peak}));
 }
 // Per-event-kind normalization only if overlapping events exceed PCM range.
 const eventTracks=buffers.map((a,i)=>{
  let peak=0;for(const v of a)peak=Math.max(peak,Math.abs(v));
  const gain=peak>32767?32767/peak:1;
  return Object.freeze({id:types[i],samples:Object.freeze(Array.from(a,v=>Math.round(v*gain)||0)),overlapProtectionGain:gain});
 });
 const interior=x.perspective==='interior',distanceGain=interior?1:1/x.distance,pan=interior?0:x.bearing;
 const mix=mixFixtureTracks({scope:x.scope,rate:x.rate,frames:x.frames,masterDb:20*Math.log10(distanceGain),ceilingDb:-1,
  tracks:[...base.layers,...eventTracks].map((l,i)=>({id:i<5?l.id:'event-'+l.id,samples:l.samples,offset:0,gainDb:0,pan,mute:false,solo:false,fadeIn:0,fadeOut:0}))});
 const cabin=interior?processDspSamples({samples:mix.samples,rate:x.rate,channels:2,chain:[{type:'lowpass',hz:700,q:.707},{type:'gain',db:-6}],ceilingDb:-1}):null;
 return Object.freeze({scope:x.scope,rate:x.rate,frames:x.frames,perspective:x.perspective,distanceGain,pan,
  events:Object.freeze(reports),eventTracks:Object.freeze(eventTracks),samples:cabin?cabin.outputSamples:mix.samples,
  outputMetrics:cabin?cabin.outputMetrics:mix.outputMetrics,cabinFilterHz:interior?700:null,
  masterProtectionGain:mix.peakProtectionGain,postFilterProtectionGain:cabin?cabin.peakProtectionGain:1,
  physicalAcousticsVerified:false,recordedVehicle:false,realPlayback:false,operationsEnabled:false});
}
