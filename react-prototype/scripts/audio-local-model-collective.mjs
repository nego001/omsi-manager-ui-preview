// AI07.07D — operator-only local generative collective laboratory; no renderer access.
import {MODEL,MODEL_OPTIONS,createLoopbackModelTransport,validateInstalledModel} from './audio-local-model-adapter.mjs';
import {createCollectiveReview,inspectCollectiveReview,COLLECTIVE_STANCES} from '../src/local-audio-collective-review.mjs';
import {performance} from 'node:perf_hooks';
const refuse=()=>{throw Error('COLLECTIVE_MODEL_REFUSED');};
const exact=(v,keys)=>v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const roles=Object.freeze(['telemetry','acoustics']);
const options=Object.freeze({...MODEL_OPTIONS,num_predict:128});
export async function reviewWithLocalModel(getContext,{digest,operatorApproved=false,signal,transport=createLoopbackModelTransport(),timeoutMs=120000}={}){
 if(operatorApproved!==true||typeof getContext!=='function'||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest)||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000||signal?.aborted)refuse();
 const deadline=AbortSignal.timeout(timeoutMs),combined=signal?AbortSignal.any([signal,deadline]):deadline;
 const initial=getContext(),session=createCollectiveReview(initial,{approved:true}),brief=session.brief;
 const snapshot=c=>JSON.stringify([c.route,c.desktop,c.wavLoaded,inspectCollectiveReview(c)]);
 const key=snapshot(initial),observations=inspectCollectiveReview(initial).observations;
 const check=()=>{if(combined.aborted)throw Error('COLLECTIVE_MODEL_CANCELLED');const c=getContext();if(snapshot(c)!==key)throw Error('COLLECTIVE_MODEL_CONTEXT_CHANGED');return c;};
 const started=performance.now(),claims=[],calls=[];
 try{
  check();const identity=validateInstalledModel(await transport('/api/tags',null,{signal:combined}),digest);check();
  for(const role of roles){
   const slots=brief.slots.filter(s=>s.specialistId===role);
   const ids=slots.map(s=>s.propositionId);
   // Only projected counts and booleans; no filenames, raw audio, chat or tools.
   const data=slots.map(s=>observations.find(o=>o.id===s.propositionId&&o.evidenceId===s.evidenceId));
   if(data.some(o=>!o))refuse();
   const system='Você é um especialista consultivo em '+role+'. Avalie apenas as proposições pelos dados fornecidos. affirm significa verdadeira, deny falsa, abstain insuficiente. Retorne as posições na ordem apresentada, sem outras chaves ou ações.';
   check();const begin=performance.now();
   const response=await transport('/api/generate',{model:MODEL,system,prompt:JSON.stringify({observations:data}),stream:false,keep_alive:0,options:{...options},format:{type:'object',properties:{stances:{type:'array',items:{type:'string',enum:[...COLLECTIVE_STANCES]},minItems:ids.length,maxItems:ids.length}},required:['stances'],additionalProperties:false}},{signal:combined});
   check();
   if(!response||response.model!==MODEL||response.done!==true||response.done_reason!=='stop'||typeof response.response!=='string'||Buffer.byteLength(response.response)>1024)refuse();
   let parsed;try{parsed=JSON.parse(response.response);}catch{refuse();}
   if(!exact(parsed,['stances'])||!Array.isArray(parsed.stances)||parsed.stances.length!==slots.length||parsed.stances.some(s=>!COLLECTIVE_STANCES.includes(s)))refuse();
   for(let i=0;i<slots.length;i++)claims.push({...slots[i],stance:parsed.stances[i]});
   calls.push({role,positions:slots.length,elapsedMs:performance.now()-begin});
  }
  const report=session.review(JSON.stringify({schemaVersion:1,reviewId:brief.reviewId,revisionId:brief.revisionId,claims}),check());
  // The underlying verifier is deterministic; the endpoint's execution claims are untrusted.
  return {schemaVersion:1,origin:'local-provider-positions-vs-local-comparison',model:identity,options,calls,elapsedMs:performance.now()-started,providerResponseReceived:true,modelInferenceVerified:false,daemonAuthenticityVerified:false,daemonEgressVerified:false,resourceLimitsEnforced:false,automaticAction:false,canExecute:false,review:report};
 }finally{session.cancel();}
}
