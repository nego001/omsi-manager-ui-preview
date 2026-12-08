// SS08.3: synthetic timeline of activation intents, not an audio scheduler.
import {inspectFixtureOmsiSoundModel} from './omsi-sound-model.mjs';
const fail=()=>{throw Error('FIXTURE_OMSI_EVENT_ENGINE_REFUSED');};
const freeze=Object.freeze;
const name=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(s);
function record(o,keys){
 if(!o||Object.getPrototypeOf(o)!==Object.prototype||Reflect.ownKeys(o).length!==keys.length)fail();
 return Object.fromEntries(keys.map(k=>{const d=Object.getOwnPropertyDescriptor(o,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();return [k,d.value];}));
}
function array(v,max){
 if(!Array.isArray(v)||Object.getPrototypeOf(v)!==Array.prototype||v.length>max||Reflect.ownKeys(v).length!==v.length+1)fail();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();return d.value;});
}
function variables(v){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length>256)fail();
 const out=new Map();
 for(const k of Reflect.ownKeys(v)){
  if(!name(k))fail();const d=Object.getOwnPropertyDescriptor(v,k);
  if(!d?.enumerable||!Object.hasOwn(d,'value')||typeof d.value!=='number'||!Number.isFinite(d.value)||Math.abs(d.value)>1e9)fail();
  out.set(k,d.value);
 }return out;
}
function relation(a,b,r){switch(r){case 0:return a!==b;case 1:return a===b;case 2:return a<b;case 3:return a>b;case 4:return a<=b;case 5:return a>=b;default:fail();}}
function check(conditions,state){
 let unknown=false,negative=false;
 for(const c of conditions){
  const a=state.get(c.variable);
  if(a===undefined||(c.kind==='conditionInt'&&!Number.isInteger(a))||(c.kind==='conditionBool'&&a!==0&&a!==1)){unknown=true;continue;}
  if(!relation(a,c.value,c.relation))negative=true;
 }
 return unknown?null:!negative;
}
export function simulateFixtureOmsiEvents(input,timeline){
 try{
  const model=inspectFixtureOmsiSoundModel(input),frames=array(timeline,256);
  if(!frames.length||frames.length*model.layers.length>32768)fail();
  const opaque=new Set(model.unsupported.map(x=>x.layerLine));
  const previous=model.layers.map(()=>false);
  const reports=[];let last=-1;
  for(const raw of frames){
   const f=record(raw,['timeMs','variables','triggers']);
   if(!Number.isSafeInteger(f.timeMs)||f.timeMs<=last||f.timeMs>86400000)fail();last=f.timeMs;
   const state=variables(f.variables),events=array(f.triggers,64);
   if(events.some(e=>!name(e)))fail();
   const counts=new Map();for(const e of events)counts.set(e,(counts.get(e)??0)+1);
   const layers=model.layers.map((l,i)=>{
    let intent='none',condition=null,triggerCount=0;
    if(opaque.has(null)||opaque.has(l.line)){intent='unsupported';previous[i]=null;}
    else if(l.trigger!==null){
     triggerCount=counts.get(l.trigger)??0;
     if(triggerCount)intent='trigger-once';
    }else{
     condition=check(l.conditions,state);
     if(condition===null){intent='unresolved';previous[i]=null;}
     else if(l.noLoop){
      if(condition&&previous[i]===false)intent='start-once';
      else if(condition&&previous[i]===null)intent='unresolved-transition';
      previous[i]=condition;
     }else{
      if(condition)intent=previous[i]===true?'continue-loop':'start-loop';
      else if(previous[i]!==false)intent='stop-loop';
      previous[i]=condition;
     }
    }
    return freeze({line:l.line,path:l.path,intent,condition,triggerCount,conditionsIgnoredForTrigger:l.trigger!==null});
   });
   reports.push(freeze({timeMs:f.timeMs,layers:freeze(layers)}));
  }
  return freeze({scope:model.scope,schemaVersion:1,frames:freeze(reports),
   policy:'synthetic-condition-intents-only',audioPlayed:false,scriptsExecuted:false,
   realReadsPerformed:false,simulatorCompatibilityVerified:false,operationsEnabled:false});
 }catch{fail();}
}
