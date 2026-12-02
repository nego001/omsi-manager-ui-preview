// AI07.06C: bounded two-round deterministic investigation, no approval authority.
import {engineeringAlternatives,engineeringSettings} from './local-audio-engineering.mjs';
import {defineAudioExperiment,runAudioExperiment,EXPERIMENT_MAX_MS,EXPERIMENT_MAX_RACK_VISITS} from './local-audio-experiments.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
export const HYPOTHESIS_MAX_ROUNDS=2,HYPOTHESIS_MAX_TRIALS=5;
const fail=()=>{throw Error('AUDIO_HYPOTHESIS_REFUSED');};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const metric=(r,criterion)=>criterion==='min-peak'?r.after.peak:Math.abs(r.after.rms-r.before.rms);
const key=r=>JSON.stringify({goal:r.goal,parameters:r.parameters});
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();}
}
export function defineAudioHypothesis(source,request){
 exact(request,['goal','parameters','criterion','maxRackVisits','maxElapsedMs']);
 const {goal,parameters,criterion,maxRackVisits,maxElapsedMs}=request;
 if(!['min-peak','preserve-rms'].includes(criterion)||!Number.isSafeInteger(maxRackVisits)||maxRackVisits<1||maxRackVisits>EXPERIMENT_MAX_RACK_VISITS||!Number.isSafeInteger(maxElapsedMs)||maxElapsedMs<100||maxElapsedMs>EXPERIMENT_MAX_MS)fail();
 const info=inspectLocalPcmWav(source),settings=engineeringSettings(goal,info.rate,parameters);
 const trials=Object.freeze(engineeringAlternatives(goal,info.rate,settings).map(parameters=>Object.freeze({goal,parameters})));
 const first=defineAudioExperiment(source,{trials,maxRackVisits,maxElapsedMs});
 return Object.freeze({schemaVersion:1,algorithm:'two-round-coordinate-v1',goal,parameters:settings,criterion,maxRackVisits,maxElapsedMs,frames:first.frames,channels:first.channels,rate:first.rate,initialTrials:trials,initialRackVisits:first.estimatedRackVisits});
}
function nextTrials(spec,results){
 const scores=results.map(r=>metric(r,spec.criterion)),best=Math.min(...scores),winners=results.filter((r,i)=>scores[i]===best);
 if(best===0)return {reason:'objective-floor',trials:[]};
 if(winners.length!==1)return {reason:'tie',trials:[]};
 const winner=winners[0],settings=winner.parameters,k=spec.goal==='peak-headroom'?'targetDb':spec.goal==='low-cut'?'hz':'db',v=settings[k];
 const low=k==='targetDb'?-12:k==='hz'?20:-12,high=k==='targetDb'?-1:k==='hz'?Math.min(20000,Math.floor(spec.rate*.45)):12;
 const candidates=k==='hz'?[v/Math.SQRT2,v*Math.SQRT2]:[v-1.5,v+1.5];
 const seen=new Set(results.map(key)),trials=[];
 for(const raw of candidates){
  const n=Math.max(low,Math.min(high,raw)),parameters=engineeringSettings(spec.goal,spec.rate,{...settings,[k]:n}),trial=Object.freeze({goal:spec.goal,parameters});
  if(!seen.has(key(trial))){seen.add(key(trial));trials.push(trial);}
 }
 return {reason:trials.length?'refine-unique-metric-leader':'no-new-settings',trials};
}
export async function runAudioHypothesis(source,request,{signal,isCurrent=()=>true}={}){
 if(typeof isCurrent!=='function'||signal?.aborted||!isCurrent())throw Error('AUDIO_HYPOTHESIS_CANCELLED');
 const spec=defineAudioHypothesis(source,request),start=performance.now(),snapshot=source.slice(0),rounds=[];
 let stop=null,inputSha256=null,investigationSha256=null,used=0;
 const current=()=>{
  if(signal?.aborted||!isCurrent()){stop='cancelled';return false;}
  if(performance.now()-start>=spec.maxElapsedMs){stop='elapsed-budget';return false;}
  return true;
 };
 const check=()=>{if(!current())throw Error('AUDIO_HYPOTHESIS_STOPPED');};
 const report=(state,reason,results=[])=>{
  const best=results.length?Math.min(...results.map(r=>metric(r,spec.criterion))):null;
  const leaders=Object.freeze(results.filter(r=>metric(r,spec.criterion)===best).map(r=>Object.freeze({round:r.round,trial:r.trial})));
  return Object.freeze({schemaVersion:1,state,stopReason:reason,spec,inputSha256,investigationSha256,rounds:Object.freeze(state==='complete'?[...rounds]:[]),results:Object.freeze(results),leaders,estimatedRackVisitsUsed:used,elapsedMs:performance.now()-start,approvalGranted:false,automaticSelection:false,perceptualQualityVerified:false,hardResourceLimitsEnforced:false});
 };
 async function runRound(trials,reason){
  check();
  const visits=spec.frames*spec.channels*2*trials.length,remaining=Math.floor(spec.maxElapsedMs-(performance.now()-start));
  if(remaining<100){stop='elapsed-budget';throw Error('AUDIO_HYPOTHESIS_STOPPED');}
  if(used+visits>spec.maxRackVisits)fail();
  // Charge planned work before execution. Interrupted counts are upper estimates, not CPU measurements.
  used+=visits;
  const r=await runAudioExperiment(snapshot,{trials,maxRackVisits:visits,maxElapsedMs:remaining},{signal,isCurrent:current});
  if(r.state!=='complete'){stop=stop??r.state;throw Error('AUDIO_HYPOTHESIS_STOPPED');}
  check();if(r.inputSha256!==inputSha256)fail();
  const number=rounds.length+1;
  rounds.push(Object.freeze({round:number,reason,report:r}));
  return r.results.map(row=>Object.freeze({...row,round:number}));
 }
 try{
  check();inputSha256=await sha(snapshot);check();
  investigationSha256=await sha(new TextEncoder().encode(JSON.stringify({inputSha256,spec})));check();
  const initial=await runRound(spec.initialTrials,'initial-grid');
  const next=nextTrials(spec,initial);let result=initial,reason=next.reason;
  if(next.trials.length){
   const perTrial=spec.frames*spec.channels*2,capacity=Math.floor((spec.maxRackVisits-used)/perTrial);
   // Refuse partial refinement: compare both available directions if budget allows.
   if(capacity<next.trials.length)reason='rack-budget';
   else{
    const refined=await runRound(next.trials,next.reason);
    result=[...initial,...refined];
    reason=Math.min(...refined.map(r=>metric(r,spec.criterion)))<Math.min(...initial.map(r=>metric(r,spec.criterion)))?'round-limit-improved':'round-limit-no-improvement';
   }
  }
  if(await sha(source)!==inputSha256){stop='source-changed';throw Error('AUDIO_HYPOTHESIS_STOPPED');}check();
  return report('complete',reason,result);
 }catch(e){if(!stop)throw e;return report('interrupted',stop);}
}
