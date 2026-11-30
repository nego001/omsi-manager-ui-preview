// SS08.2: deterministic parameter evaluation, never playback or event execution.
import {inspectFixtureOmsiSoundModel} from './omsi-sound-model.mjs';
const fail=()=>{throw Error('FIXTURE_OMSI_DYNAMICS_REFUSED');};
const freeze=Object.freeze;
function stateMap(v){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length>256)fail();
 const m=new Map();
 for(const key of Reflect.ownKeys(v)){
  if(typeof key!=='string'||!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(key))fail();
  const d=Object.getOwnPropertyDescriptor(v,key);
  if(!d?.enumerable||!Object.hasOwn(d,'value')||typeof d.value!=='number'||!Number.isFinite(d.value)||Math.abs(d.value)>1e9)fail();
  m.set(key,d.value);
 }
 return m;
}
// Only consumes validated, strictly increasing points from the parser.
function interpolate(points,x){
 if(x<=points[0].x)return points[0].y;
 if(x>=points.at(-1).x)return points.at(-1).y;
 let lo=0,hi=points.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].x<=x)lo=mid;else hi=mid;}
 const a=points[lo],b=points[hi];return a.y+(b.y-a.y)*((x-a.x)/(b.x-a.x));
}
export function evaluateFixtureOmsiDynamics(input,variables){
 try{
  const model=inspectFixtureOmsiSoundModel(input),state=stateMap(variables);
  const layers=model.layers.map(l=>{
   const missing=new Set(),factors=[];
   for(const c of l.curves){
    if(!state.has(c.variable)){missing.add(c.variable);continue;}
    factors.push(freeze({variable:c.variable,value:state.get(c.variable),gain:interpolate(c.points,state.get(c.variable))}));
   }
   let rate=null,pitchStatus='not-applicable';
   if(l.pitch){
    const {variable,reference,sampleRate}=l.pitch;
    if(!state.has(variable)){missing.add(variable);pitchStatus='missing-variable';}
    else{
     // Absolute source-variable scaling; enforce finite, explicit preview bounds.
     const hz=Math.abs(state.get(variable))/reference*sampleRate;
     if(!Number.isFinite(hz)||hz>384000){pitchStatus='outside-preview-range';}
     else{rate=hz;pitchStatus=hz<100?'below-audible-rate':'computed';}
    }
   }
   let gain=l.volume,volumeStatus='computed';
   for(const f of factors){gain*=f.gain;if(!Number.isFinite(gain)){volumeStatus='outside-preview-range';break;}}
   if(gain>256)volumeStatus='outside-preview-range';
   const missingVariables=freeze([...missing].sort());
   if(missingVariables.length)volumeStatus='missing-variable';
   const opaque=model.unsupported.some(x=>x.layerLine===null||x.layerLine===l.line);
   // Do not infer activation: triggers, conditions, perspective and spatial routing are not evaluated.
   return freeze({line:l.line,path:l.path,kind:l.kind,curveFactors:freeze(factors),
    missingVariables,parameterGain:volumeStatus==='computed'?gain:null,volumeStatus,
    playbackRateHz:rate,pitchStatus,activation:'not-evaluated',hasUnsupportedDirectives:opaque,
    readyForPlayback:false});
  });
  return freeze({schemaVersion:1,scope:model.scope,layers:freeze(layers),
   interpolation:'linear-held-endpoints',curveCombination:'multiplicative-preview-policy',
   supportedSubsetComplete:model.supportedSubsetComplete,realReadsPerformed:false,
   scriptsExecuted:false,audioPlayed:false,simulatorCompatibilityVerified:false,operationsEnabled:false});
 }catch{fail();}
}
