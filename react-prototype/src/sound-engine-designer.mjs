// SS07.1: deterministic synthetic engine layers, continuously integrated oscillator phases.
// Not an engine recording, physical vehicle simulation, sound.cfg editor or live audio API.
import {mixFixtureTracks} from './sound-mix-core.mjs';
const fail=()=>{throw Error('FIXTURE_ENGINE_SOUND_REFUSED');};
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
function record(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();out[k]=d.value;}return out;
}
const ids=['idle','low','high','turbo','transmission'];
function weights(rpm,load){
 const lo=rpm<=1200, t=lo?(rpm-600)/600:(rpm-1200)/1200;
 const a=Math.cos(t*Math.PI/2),b=Math.sin(t*Math.PI/2),engine=.55+.45*load;
 return [lo?a*engine:0,lo?b*engine:a*engine,lo?0:b*engine,
  load*(rpm-600)/1800*.65,(.2+.8*load)*(rpm-600)/1800*.4];
}
export function engineLayerWeights(input){
 const {rpm,load}=record(input,['rpm','load']);if(!finite(rpm,600,2400)||!finite(load,0,1))fail();
 return Object.freeze(Object.fromEntries(ids.map((id,i)=>[id,weights(rpm,load)[i]])));
}
export function renderFixtureEngine(input){
 const x=record(input,['scope','rate','frames','points','masterDb']);
 if(x.scope!=='synthetic-fixture'||!integer(x.rate,8000,48000)||!integer(x.frames,256,16384)||!finite(x.masterDb,-24,12)||
 !Array.isArray(x.points)||Object.getPrototypeOf(x.points)!==Array.prototype||!integer(x.points.length,2,16)||Reflect.ownKeys(x.points).length!==x.points.length+1)fail();
 const points=Array.from({length:x.points.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(x.points,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();
  const p=record(d.value,['frame','rpm','load']);
  if(!integer(p.frame,0,x.frames-1)||!finite(p.rpm,600,2400)||!finite(p.load,0,1))fail();return p;
 });
 if(points[0].frame!==0||points.at(-1).frame!==x.frames-1||points.some((p,i)=>i>0&&p.frame<=points[i-1].frame))fail();
 const layers=ids.map(()=>new Array(x.frames)),phase=new Float64Array(5),report=[],pan=[0,-.1,.1,.35,-.25];
 let k=0;
 for(let i=0;i<x.frames;i++){
  while(k<points.length-2&&i>points[k+1].frame)k++;
  const a=points[k],b=points[k+1],t=(i-a.frame)/(b.frame-a.frame),rpm=a.rpm+(b.rpm-a.rpm)*t,load=a.load+(b.load-a.load)*t,w=weights(rpm,load);
  // Six-cylinder four-stroke firing fundamental is rpm/20; timbres are illustrative.
  const hz=[rpm/20,rpm/20,rpm/20,300+rpm*.22+load*180,90+rpm*.14];
  const signals=[Math.sin(phase[0])+.3*Math.sin(2*phase[0]),Math.sin(phase[1])+.5*Math.sin(3*phase[1]),.65*Math.sin(phase[2])+.6*Math.sin(4*phase[2]),Math.sin(phase[3]),Math.sin(phase[4])+.2*Math.sin(2*phase[4])];
  for(let j=0;j<5;j++){
   layers[j][i]=Math.round(6500*w[j]*signals[j])||0;
   phase[j]=(phase[j]+2*Math.PI*hz[j]/x.rate)%(2*Math.PI);
  }
  if(i%Math.ceil(x.frames/128)===0||i===x.frames-1)report.push(Object.freeze({frame:i,rpm,load,weights:Object.freeze(w)}));
 }
 const mix=mixFixtureTracks({scope:x.scope,rate:x.rate,frames:x.frames,masterDb:x.masterDb,ceilingDb:-1,tracks:ids.map((id,i)=>({id,samples:layers[i],offset:0,gainDb:0,pan:pan[i],mute:false,solo:false,fadeIn:0,fadeOut:0}))});
 return Object.freeze({scope:x.scope,rate:x.rate,frames:x.frames,layers:Object.freeze(ids.map((id,i)=>Object.freeze({id,samples:Object.freeze(layers[i]),peak:mix.tracks[i].peak}))),
  trajectory:Object.freeze(report),samples:mix.samples,outputMetrics:mix.outputMetrics,peakProtectionGain:mix.peakProtectionGain,
  phaseIntegrated:true,recordedEngine:false,physicalModelVerified:false,realPlayback:false,operationsEnabled:false});
}
