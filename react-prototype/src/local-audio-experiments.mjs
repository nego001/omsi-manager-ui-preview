// AI07.06A — bounded deterministic experiment execution; no approval/export authority.
import {createAudioEngineeringSession,engineeringAlternatives,engineeringSettings,MAX_ENGINEERING_WAV_BYTES} from './local-audio-engineering.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
export const EXPERIMENT_MAX_TRIALS=6,EXPERIMENT_MAX_RACK_VISITS=24000000,EXPERIMENT_MAX_MS=30000;
const fail=()=>{throw Error('AUDIO_EXPERIMENT_REFUSED');};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();}
 return v;
}
export function experimentTrials(suite,rate){
 const goals=suite==='headroom'?['peak-headroom']:suite==='filters'?['low-cut']:suite==='equalization'?['parametric-eq']:suite==='tone-study'?['low-cut','parametric-eq']:null;
 if(!goals)fail();
 return Object.freeze(goals.flatMap(goal=>engineeringAlternatives(goal,rate).map(parameters=>Object.freeze({goal,parameters}))));
}
export function defineAudioExperiment(bytes,request){
 const info=inspectLocalPcmWav(bytes);
 if(bytes.byteLength>MAX_ENGINEERING_WAV_BYTES)fail();
 exact(request,['trials','maxRackVisits','maxElapsedMs']);
 const {trials,maxRackVisits,maxElapsedMs}=request;
 if(!Array.isArray(trials)||Object.getPrototypeOf(trials)!==Array.prototype||trials.length<1||trials.length>EXPERIMENT_MAX_TRIALS||Reflect.ownKeys(trials).length!==trials.length+1||!Number.isSafeInteger(maxRackVisits)||maxRackVisits<1||maxRackVisits>EXPERIMENT_MAX_RACK_VISITS||!Number.isSafeInteger(maxElapsedMs)||maxElapsedMs<100||maxElapsedMs>EXPERIMENT_MAX_MS)fail();
 const rows=Array.from({length:trials.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(trials,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();
  const r=exact(d.value,['goal','parameters']);if(r.parameters===undefined)fail();
  return Object.freeze({goal:r.goal,parameters:engineeringSettings(r.goal,info.rate,r.parameters)});
 });
 if(new Set(rows.map(r=>JSON.stringify(r))).size!==rows.length)fail();
 const estimatedRackVisits=info.frames*info.channels*2*rows.length;
 if(!Number.isSafeInteger(estimatedRackVisits)||estimatedRackVisits>maxRackVisits)fail();
 return Object.freeze({schemaVersion:1,algorithm:'engineering-rack-v1',frames:info.frames,channels:info.channels,rate:info.rate,trials:Object.freeze(rows),maxRackVisits,maxElapsedMs,estimatedRackVisits});
}
export async function runAudioExperiment(source,request,{signal,isCurrent=()=>true}={}){
 if(typeof isCurrent!=='function'||signal?.aborted||!isCurrent())throw Error('AUDIO_EXPERIMENT_CANCELLED');
 const spec=defineAudioExperiment(source,request),start=performance.now(),snapshot=source.slice(0);
 let stopReason=null;
 const current=()=>{
  if(signal?.aborted||!isCurrent()){stopReason='cancelled';return false;}
  if(performance.now()-start>spec.maxElapsedMs){stopReason='elapsed-budget';return false;}
  return true;
 };
 const check=()=>{if(!current())throw Error('AUDIO_EXPERIMENT_STOPPED');};
 const results=[];let inputSha256=null,specSha256=null,session=null;
 try{
  check();inputSha256=await sha(snapshot);check();
  specSha256=await sha(new TextEncoder().encode(JSON.stringify({inputSha256,spec})));check();
  session=createAudioEngineeringSession(snapshot);
  for(let i=0;i<spec.trials.length;i++){
   check();const trial=spec.trials[i],plan=await session.prepare(trial.goal,{parameters:trial.parameters,isCurrent:current});check();
   if(plan.inputSha256!==inputSha256)fail();
   results.push(Object.freeze({trial:i+1,goal:plan.goal,parameters:plan.settings,outputSha256:plan.outputSha256,before:plan.before,after:plan.after,delta:plan.delta,ceilingDb:plan.ceilingDb}));
   session.cancel(); // discard private candidate bytes before next trial
  }
  if(await sha(source)!==inputSha256){stopReason='source-changed';throw Error('AUDIO_EXPERIMENT_STOPPED');}check();
  return Object.freeze({schemaVersion:1,state:'complete',spec,inputSha256,specSha256,results:Object.freeze(results),elapsedMs:performance.now()-start,approvalGranted:false,sourceModified:false,perceptualQualityVerified:false,hardResourceLimitsEnforced:false});
 }catch(error){
  if(!stopReason)throw error;
  return Object.freeze({schemaVersion:1,state:stopReason,spec,inputSha256,specSha256,results:Object.freeze([]),elapsedMs:performance.now()-start,approvalGranted:false,sourceModified:false,perceptualQualityVerified:false,hardResourceLimitsEnforced:false});
 }finally{session?.cancel();}
}
