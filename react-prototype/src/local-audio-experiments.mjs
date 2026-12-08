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

// AI07.06B — replay same specification against exact selected bytes.
// Repeatability in this engine is not an independent implementation or physical validation.
export const EXPERIMENT_REPORT_MAX_BYTES=64*1024;
const hashString=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
function metricSnapshot(m,limit){
 exact(m,['peak','rms','railSamples','warnings']);
 if(!finite(m.peak,0,1)||!finite(m.rms,0,m.peak+1e-12)||!Number.isSafeInteger(m.railSamples)||m.railSamples<0||m.railSamples>limit||!Array.isArray(m.warnings)||m.warnings.length>32||!m.warnings.every(w=>typeof w==='string'&&w.length<=256))fail();
 return {peak:m.peak,rms:m.rms,railSamples:m.railSamples,warnings:[...m.warnings]};
}
export function parseAudioExperimentReport(raw,source){
 if(typeof raw!=='string'||raw.length>EXPERIMENT_REPORT_MAX_BYTES||new TextEncoder().encode(raw).byteLength>EXPERIMENT_REPORT_MAX_BYTES)fail();
 let report;try{report=JSON.parse(raw);}catch{fail();}
 exact(report,['schemaVersion','state','spec','inputSha256','specSha256','results','elapsedMs','approvalGranted','sourceModified','perceptualQualityVerified','hardResourceLimitsEnforced']);
 if(report.schemaVersion!==1||report.state!=='complete'||!hashString(report.inputSha256)||!hashString(report.specSha256)||!finite(report.elapsedMs,0,Number.MAX_SAFE_INTEGER)||report.approvalGranted!==false||report.sourceModified!==false||report.perceptualQualityVerified!==false||report.hardResourceLimitsEnforced!==false)fail();
 const s=exact(report.spec,['schemaVersion','algorithm','frames','channels','rate','trials','maxRackVisits','maxElapsedMs','estimatedRackVisits']);
 const spec=defineAudioExperiment(source,{trials:s.trials,maxRackVisits:s.maxRackVisits,maxElapsedMs:s.maxElapsedMs});
 for(const key of ['schemaVersion','algorithm','frames','channels','rate','estimatedRackVisits'])if(s[key]!==spec[key])fail();
 if(!Array.isArray(report.results)||report.results.length!==spec.trials.length)fail();
 const results=report.results.map((r,i)=>{
  exact(r,['trial','goal','parameters','outputSha256','before','after','delta','ceilingDb']);
  const trial=spec.trials[i],parameters=engineeringSettings(r.goal,spec.rate,r.parameters);
  if(r.trial!==i+1||r.goal!==trial.goal||JSON.stringify(parameters)!==JSON.stringify(trial.parameters)||!hashString(r.outputSha256)||r.ceilingDb!==(r.goal==='peak-headroom'?parameters.targetDb:-1))fail();
  const before=metricSnapshot(r.before,spec.frames*spec.channels),after=metricSnapshot(r.after,spec.frames*spec.channels);
  exact(r.delta,['peakDb','rmsDb','railSamples','perceptualImprovementVerified']);
  const delta=(a,b)=>a>0&&b>0?20*Math.log10(b/a):null;
  if(r.delta.peakDb!==delta(before.peak,after.peak)||r.delta.rmsDb!==delta(before.rms,after.rms)||r.delta.railSamples!==after.railSamples-before.railSamples||r.delta.perceptualImprovementVerified!==false)fail();
  return {trial:i+1,goal:r.goal,parameters,outputSha256:r.outputSha256,before,after,delta:{peakDb:r.delta.peakDb,rmsDb:r.delta.rmsDb,railSamples:r.delta.railSamples,perceptualImprovementVerified:false},ceilingDb:r.ceilingDb};
 });
 function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
 return freeze({schemaVersion:1,state:'complete',spec,inputSha256:report.inputSha256,specSha256:report.specSha256,results,elapsedMs:report.elapsedMs,approvalGranted:false,sourceModified:false,perceptualQualityVerified:false,hardResourceLimitsEnforced:false});
}
export async function replayAudioExperiment(source,raw,{signal,isCurrent=()=>true}={}){
 if(typeof isCurrent!=='function'||signal?.aborted||!isCurrent())throw Error('AUDIO_EXPERIMENT_CANCELLED');
 const reference=parseAudioExperimentReport(raw,source);
 const inputHash=await sha(source),specHash=await sha(new TextEncoder().encode(JSON.stringify({inputSha256:reference.inputSha256,spec:reference.spec})));
 if(signal?.aborted||!isCurrent())throw Error('AUDIO_EXPERIMENT_CANCELLED');
 if(inputHash!==reference.inputSha256||specHash!==reference.specSha256)fail();
 const replay=await runAudioExperiment(source,{trials:reference.spec.trials,maxRackVisits:reference.spec.maxRackVisits,maxElapsedMs:reference.spec.maxElapsedMs},{signal,isCurrent});
 if(replay.state!=='complete')return Object.freeze({state:replay.state,rows:Object.freeze([]),matchedCount:0,referenceOriginAuthenticated:false,independentImplementationVerified:false,physicalListeningVerified:false,approvalGranted:false});
 // Reject source mutation during the transition from reference validation to replay.
 if(replay.inputSha256!==reference.inputSha256||replay.specSha256!==reference.specSha256)fail();
 const rows=Object.freeze(reference.results.map((r,i)=>{
  const actual=replay.results[i],outputHashMatches=r.outputSha256===actual.outputSha256,measurementsMatch=JSON.stringify(r.before)===JSON.stringify(actual.before)&&JSON.stringify(r.after)===JSON.stringify(actual.after)&&JSON.stringify(r.delta)===JSON.stringify(actual.delta);
  return Object.freeze({trial:r.trial,goal:r.goal,expectedSha256:r.outputSha256,actualSha256:actual.outputSha256,outputHashMatches,measurementsMatch,matched:outputHashMatches&&measurementsMatch});
 }));
 const matchedCount=rows.filter(r=>r.matched).length;
 return Object.freeze({state:matchedCount===rows.length?'reproduced':'diverged',rows,matchedCount,referenceOriginAuthenticated:false,independentImplementationVerified:false,physicalListeningVerified:false,approvalGranted:false});
}
