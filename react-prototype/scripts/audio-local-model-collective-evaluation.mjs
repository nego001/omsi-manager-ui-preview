// AI07.07E — explicit operator qualification on authored audio/telemetry fixtures.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildLocalComparison} from '../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from './sound-comparison-fixture.mjs';
import {reviewWithLocalModel} from './audio-local-model-collective.mjs';
import {observeResourceRun} from './audio-local-model-resources.mjs';
import {inspectCollectiveReview} from '../src/local-audio-collective-review.mjs';
export const CASES=Object.freeze([{id:'matching-bus',seconds:2,bus:'benchmark.bus'},{id:'different-bus',seconds:2,bus:'different.bus'}].map(Object.freeze));
export async function evaluateCollectiveModel({digest,operatorApproved=false,signal,transport}={}){
 if(operatorApproved!==true||!/^[a-f0-9]{64}$/.test(digest??'')||signal?.aborted)throw Error('COLLECTIVE_EVALUATION_REFUSED');
 const rows=[];
 for(const spec of CASES){
  if(signal?.aborted)throw Error('COLLECTIVE_EVALUATION_CANCELLED');
  const comparison=await buildLocalComparison({...createComparisonFixture(spec.seconds,1),bus:spec.bus},{signal});
  const context={route:'comparison',guide:null,desktop:false,wavLoaded:false,comparison};
  const observed=inspectCollectiveReview(context).observations;
  if(observed.find(o=>o.id==='declared-bus-complete')?.value!==(spec.id==='matching-bus'))throw Error('COLLECTIVE_FIXTURE_INVALID');
  try{
   const r=await reviewWithLocalModel(()=>context,{digest,operatorApproved:true,signal,...(transport?{transport}:{})});
   const positions=r.review.groups.flatMap(g=>g.positions.map(p=>({role:p.specialistId,proposition:g.propositionId,expected:g.observation.value?'affirm':'deny',actual:p.stance,verdict:p.verdict})));
   rows.push({id:spec.id,positions,calls:r.calls,elapsedMs:r.elapsedMs,providerResponseReceived:true});
  }catch{if(signal?.aborted)throw Error('COLLECTIVE_EVALUATION_CANCELLED');rows.push({id:spec.id,positions:[],error:'provider-refused'});}
 }
 const positions=rows.flatMap(r=>r.positions),total=CASES.length*5;
 const correct=positions.filter(p=>p.verdict==='consistent').length,contradicted=positions.filter(p=>p.verdict==='contradicted').length,abstained=positions.filter(p=>p.verdict==='abstained').length;
 const missing=total-positions.length;
 return {schemaVersion:1,digest,fixtureScope:'authored-synthetic-audio-and-telemetry',total,correct,contradicted,abstained,missing,accuracy:correct/total,baselineCorrect:total,complete:missing===0,passesInitialGate:correct===total,rows,modelInferenceVerified:false,physicalDeviceQualified:false,automaticAction:false,limitations:['Two cases are an initial smoke test, not a representative benchmark.','The deterministic comparator receives the same projected booleans; accuracy is not evidence of model superiority.','No missing-evidence or acoustic listening ability is evaluated.']};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const c=new AbortController(),stop=()=>c.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{
  const a=process.argv.slice(2);if(a.length!==3||a[0]!=='--digest'||a[2]!=='--approve-local-daemon')throw Error('REFUSED');
  const {result,resources}=await observeResourceRun(()=>evaluateCollectiveModel({digest:a[1],operatorApproved:true,signal:c.signal}),{signal:c.signal});
  console.log(JSON.stringify({evaluation:result,resources},null,2));if(!result.passesInitialGate)process.exitCode=3;
 }catch{console.error('Collective qualification refused or cancelled.');process.exitCode=2;}
 finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
