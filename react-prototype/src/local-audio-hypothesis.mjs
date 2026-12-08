// AI07.06C: bounded two-round deterministic investigation, no approval authority.
import {engineeringAlternatives,engineeringSettings} from './local-audio-engineering.mjs';
import {defineAudioExperiment,runAudioExperiment,parseAudioExperimentReport,EXPERIMENT_MAX_MS,EXPERIMENT_MAX_RACK_VISITS} from './local-audio-experiments.mjs';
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


// AI07.06D — re-run the complete adaptive algorithm, not just supplied trials.
// Reports are untrusted. Elapsed timing is not a reproducible scientific metric.
export const HYPOTHESIS_REPORT_MAX_BYTES=128*1024;
const isHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function parseAudioHypothesisReport(raw,source){
 if(typeof raw!=='string'||raw.length>HYPOTHESIS_REPORT_MAX_BYTES||new TextEncoder().encode(raw).byteLength>HYPOTHESIS_REPORT_MAX_BYTES)fail();
 let r;try{r=JSON.parse(raw);}catch{fail();}
 exact(r,['schemaVersion','state','stopReason','spec','inputSha256','investigationSha256','rounds','results','leaders','estimatedRackVisitsUsed','elapsedMs','approvalGranted','automaticSelection','perceptualQualityVerified','hardResourceLimitsEnforced']);
 if(r.schemaVersion!==1||r.state!=='complete'||!isHash(r.inputSha256)||!isHash(r.investigationSha256)||!Number.isFinite(r.elapsedMs)||r.elapsedMs<0||r.approvalGranted!==false||r.automaticSelection!==false||r.perceptualQualityVerified!==false||r.hardResourceLimitsEnforced!==false)fail();
 exact(r.spec,['schemaVersion','algorithm','goal','parameters','criterion','maxRackVisits','maxElapsedMs','frames','channels','rate','initialTrials','initialRackVisits']);
 const s=r.spec,spec=defineAudioHypothesis(source,{goal:s.goal,parameters:s.parameters,criterion:s.criterion,maxRackVisits:s.maxRackVisits,maxElapsedMs:s.maxElapsedMs});
 // Canonical engine-generated specification; reject altered initial grids.
 if(!eq(s,spec)||!Array.isArray(r.rounds)||r.rounds.length<1||r.rounds.length>HYPOTHESIS_MAX_ROUNDS)fail();
 const rounds=[],results=[];let used=0;
 for(let i=0;i<r.rounds.length;i++){
  const row=r.rounds[i];exact(row,['round','reason','report']);
  const report=parseAudioExperimentReport(JSON.stringify(row.report),source);
  const expected=i===0?{reason:'initial-grid',trials:spec.initialTrials}:nextTrials(spec,results);
  if(row.round!==i+1||row.reason!==expected.reason||!expected.trials.length||!eq(report.spec.trials,expected.trials)||report.inputSha256!==r.inputSha256||report.spec.maxRackVisits!==report.spec.estimatedRackVisits||report.spec.maxElapsedMs>spec.maxElapsedMs)fail();
  used+=report.spec.estimatedRackVisits;if(used>spec.maxRackVisits)fail();
  rounds.push(Object.freeze({round:i+1,reason:row.reason,report}));
  results.push(...report.results.map(x=>Object.freeze({...x,round:i+1})));
 }
 if(results.length>HYPOTHESIS_MAX_TRIALS||used!==r.estimatedRackVisitsUsed||!eq(results,r.results))fail();
 const first=results.filter(x=>x.round===1),next=nextTrials(spec,first);
 let reason=next.reason;
 if(rounds.length===2){
  const second=results.filter(x=>x.round===2);
  reason=Math.min(...second.map(x=>metric(x,spec.criterion)))<Math.min(...first.map(x=>metric(x,spec.criterion)))?'round-limit-improved':'round-limit-no-improvement';
 }else if(next.trials.length){
  if(used+spec.frames*spec.channels*2*next.trials.length<=spec.maxRackVisits)fail();
  reason='rack-budget';
 }
 const best=Math.min(...results.map(x=>metric(x,spec.criterion))),leaders=results.filter(x=>metric(x,spec.criterion)===best).map(x=>Object.freeze({round:x.round,trial:x.trial}));
 if(reason!==r.stopReason||!eq(leaders,r.leaders))fail();
 return Object.freeze({...r,spec,rounds:Object.freeze(rounds),results:Object.freeze(results),leaders:Object.freeze(leaders)});
}
export async function auditAudioHypothesis(source,raw,{signal,isCurrent=()=>true}={}){
 if(typeof isCurrent!=='function'||signal?.aborted||!isCurrent())throw Error('AUDIO_HYPOTHESIS_CANCELLED');
 const reference=parseAudioHypothesisReport(raw,source);
 const input=await sha(source),identity=await sha(new TextEncoder().encode(JSON.stringify({inputSha256:reference.inputSha256,spec:reference.spec})));
 if(signal?.aborted||!isCurrent())throw Error('AUDIO_HYPOTHESIS_CANCELLED');
 if(input!==reference.inputSha256||identity!==reference.investigationSha256)fail();
 for(const round of reference.rounds){
  const digest=await sha(new TextEncoder().encode(JSON.stringify({inputSha256:reference.inputSha256,spec:round.report.spec})));
  if(digest!==round.report.specSha256)fail();
 }
 if(signal?.aborted||!isCurrent())throw Error('AUDIO_HYPOTHESIS_CANCELLED');
 const s=reference.spec,actual=await runAudioHypothesis(source,{goal:s.goal,parameters:s.parameters,criterion:s.criterion,maxRackVisits:s.maxRackVisits,maxElapsedMs:s.maxElapsedMs},{signal,isCurrent});
 const flags={approvalGranted:false,sourceModified:false,referenceOriginAuthenticated:false,independentImplementationVerified:false,physicalListeningVerified:false,perceptualQualityVerified:false,persistentMemoryWritten:false};
 if(actual.state!=='complete')return Object.freeze({state:'interrupted',reason:actual.stopReason,investigationSha256:identity,rows:Object.freeze([]),matchedCount:0,decisionPathMatches:false,evidence:null,...flags});
 if(actual.inputSha256!==input||actual.investigationSha256!==identity)fail();
 const path=report=>report.rounds.map(r=>({round:r.round,reason:r.reason,trials:r.report.spec.trials}));
 const decisionPathMatches=eq(path(reference),path(actual))&&reference.stopReason===actual.stopReason&&eq(reference.leaders,actual.leaders)&&reference.estimatedRackVisitsUsed===actual.estimatedRackVisitsUsed;
 const rows=Object.freeze(reference.results.map(expected=>{
  const observed=actual.results.find(x=>x.round===expected.round&&x.trial===expected.trial);
  const settingsMatch=!!observed&&expected.goal===observed.goal&&eq(expected.parameters,observed.parameters),hashMatch=settingsMatch&&expected.outputSha256===observed.outputSha256,metricsMatch=settingsMatch&&eq(expected.before,observed.before)&&eq(expected.after,observed.after)&&eq(expected.delta,observed.delta)&&expected.ceilingDb===observed.ceilingDb;
  return Object.freeze({round:expected.round,trial:expected.trial,settingsMatch,hashMatch,metricsMatch,matched:settingsMatch&&hashMatch&&metricsMatch});
 }));
 const matchedCount=rows.filter(x=>x.matched).length,passed=decisionPathMatches&&matchedCount===rows.length&&rows.length===actual.results.length;
 // Use fresh measured data only. Promotion is explicit and session-local.
 const evidence=passed?Object.freeze({schemaVersion:1,kind:'same-engine-reproduced-investigation',inputSha256:input,investigationSha256:identity,criterion:s.criterion,stopReason:actual.stopReason,results:actual.results,leaders:actual.leaders,automaticAction:false,perceptualQualityVerified:false}):null;
 return Object.freeze({state:passed?'reproduced':'diverged',reason:passed?'exact-path-and-results':'path-or-results-differ',investigationSha256:identity,rows,matchedCount,decisionPathMatches,evidence,...flags});
}
export function promoteHypothesisEvidence(audit,{approved=false}={}){
 if(approved!==true||audit?.state!=='reproduced'||audit.decisionPathMatches!==true||!audit.evidence||audit.evidence.kind!=='same-engine-reproduced-investigation'||audit.evidence.investigationSha256!==audit.investigationSha256||audit.matchedCount!==audit.rows.length||!audit.rows.length||!audit.rows.every(r=>r.matched===true)||audit.approvalGranted!==false)fail();
 // This is an evidence view, not a durable authenticated record or approval.
 return Object.freeze({origin:'explicit-review-of-reproduced-evidence',evidence:audit.evidence,automaticAction:false,persistentMemoryWritten:false,approvalGranted:false});
}
