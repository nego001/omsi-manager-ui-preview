// AI07.07C — bounded review of structured claims against the current comparison.
// Human-entered or externally supplied positions are not model outputs or authenticated facts.
import {inspectComparisonEvidence} from './local-audio-epistemic.mjs';
import {runLocalSpecialistWorkflow} from './local-audio-orchestration.mjs';
const fail=()=>{throw Error('AUDIO_COLLECTIVE_REVIEW_REFUSED');};
export const MAX_COLLECTIVE_CLAIMS=5;
export const COLLECTIVE_STANCES=Object.freeze(['affirm','deny','abstain']);
export const COLLECTIVE_PROPOSITIONS=Object.freeze([
 Object.freeze({id:'declared-bus-complete',label:'Todas as janelas correspondem ao BUS declarado',evidenceId:'coverage',roles:Object.freeze(['telemetry','acoustics'])}),
 Object.freeze({id:'arrival-coverage-complete',label:'Todas as janelas possuem associação temporal de chegada',evidenceId:'coverage',roles:Object.freeze(['telemetry','acoustics'])}),
 Object.freeze({id:'wav-hash-match',label:'O hash do WAV coincide com a declaração da sessão',evidenceId:'wav-integrity',roles:Object.freeze(['acoustics'])})
]);
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();}
}
function snapshot(context){
 const e=inspectComparisonEvidence(context);
 if(e.state!=='current')return Object.freeze({state:'missing-evidence',revisionId:null,observations:Object.freeze([])});
 const coverage=e.records.find(r=>r.id==='coverage')?.data,integrity=e.records.find(r=>r.id==='wav-integrity')?.data;
 if(!coverage||!integrity||!Number.isInteger(coverage.total)||coverage.total<1)fail();
 const observations=Object.freeze([
  Object.freeze({id:'declared-bus-complete',value:coverage.matched===coverage.total,numerator:coverage.matched,denominator:coverage.total,evidenceId:'coverage'}),
  Object.freeze({id:'arrival-coverage-complete',value:coverage.arrivalMatched===coverage.total,numerator:coverage.arrivalMatched,denominator:coverage.total,evidenceId:'coverage'}),
  Object.freeze({id:'wav-hash-match',value:true,numerator:null,denominator:null,evidenceId:'wav-integrity'})
 ]);
 return Object.freeze({state:'available',revisionId:e.revisionId,observations});
}
export function inspectCollectiveReview(context){return snapshot(context);}
export function createCollectiveReview(context,{approved=false}={}){
 if(approved!==true||typeof globalThis.crypto?.randomUUID!=='function')fail();
 const evidence=snapshot(context);
 if(evidence.state!=='available')fail();
 const workflow=runLocalSpecialistWorkflow('comparison-review',context,{approved:true});
 const slots=Object.freeze(COLLECTIVE_PROPOSITIONS.flatMap(p=>p.roles.filter(role=>workflow.rows.some(r=>r.id===role&&r.status==='reviewed'&&r.review.evidenceRefs.some(ref=>ref.id===p.evidenceId)&&r.review.revisionId===evidence.revisionId)).map(specialistId=>Object.freeze({specialistId,propositionId:p.id,evidenceId:p.evidenceId}))));
 if(slots.length!==MAX_COLLECTIVE_CLAIMS)fail();
 const brief=Object.freeze({schemaVersion:1,reviewId:globalThis.crypto.randomUUID(),revisionId:evidence.revisionId,slots,origin:'manual-claim-review',automaticAction:false});
 let consumed=false;
 function review(raw,currentContext){
  if(consumed)fail();consumed=true;
  if(JSON.stringify(snapshot(currentContext))!==JSON.stringify(evidence)||currentContext.route!==context.route||currentContext.desktop!==context.desktop||currentContext.wavLoaded!==context.wavLoaded)throw Error('AUDIO_COLLECTIVE_CONTEXT_CHANGED');
  if(typeof raw!=='string'||raw.length>4096||new TextEncoder().encode(raw).byteLength>4096)fail();
  let data;try{data=JSON.parse(raw);}catch{fail();}
  exact(data,['schemaVersion','reviewId','revisionId','claims']);
  if(data.schemaVersion!==1||data.reviewId!==brief.reviewId||data.revisionId!==brief.revisionId||!Array.isArray(data.claims)||data.claims.length>slots.length)fail();
  const submitted=new Map();
  for(const c of data.claims){
   exact(c,['specialistId','propositionId','evidenceId','stance']);
   const k=JSON.stringify([c.specialistId,c.propositionId]),slot=slots.find(s=>s.specialistId===c.specialistId&&s.propositionId===c.propositionId&&s.evidenceId===c.evidenceId);
   if(!slot||submitted.has(k)||!COLLECTIVE_STANCES.includes(c.stance))fail();
   submitted.set(k,c.stance);
  }
  const groups=Object.freeze(COLLECTIVE_PROPOSITIONS.map(p=>{
   const observation=evidence.observations.find(o=>o.id===p.id);
   const positions=Object.freeze(slots.filter(s=>s.propositionId===p.id).map(s=>{
    const stance=submitted.get(JSON.stringify([s.specialistId,s.propositionId]))??null;
    const verdict=stance===null?'missing':stance==='abstain'?'abstained':(stance==='affirm')===observation.value?'consistent':'contradicted';
    return Object.freeze({...s,stance,verdict});
   }));
   const disagreement=positions.some(p=>p.stance==='affirm')&&positions.some(p=>p.stance==='deny');
   const contradiction=positions.some(p=>p.verdict==='contradicted');
   const unresolved=positions.some(p=>p.verdict==='missing'||p.verdict==='abstained');
   const status=disagreement?'disagreement':contradiction?'contradicted':unresolved?'incomplete':'consistent';
   return Object.freeze({propositionId:p.id,observation,positions,status,disagreement,contradiction,unresolved});
  }));
  return Object.freeze({schemaVersion:1,reviewId:brief.reviewId,revisionId:brief.revisionId,groups,disagreementCount:groups.filter(g=>g.disagreement).length,contradictionCount:groups.filter(g=>g.contradiction).length,unresolvedCount:groups.filter(g=>g.unresolved).length,origin:'manual-positions-vs-local-comparison',providerAuthenticated:false,modelExecuted:false,physicalOriginVerified:false,causalityVerified:false,automaticAction:false,canExecute:false});
 }
 return Object.freeze({brief,review,cancel(){consumed=true;}});
}
