// AI07.07B — bounded advisory task graph; no model transport or execution permission.
import {AUDIO_SPECIALISTS,inspectSpecialistTeam,createSpecialistBriefSession} from './local-audio-specialists.mjs';
const fail=()=>{throw Error('AUDIO_ORCHESTRATION_REFUSED');};
export const MAX_SPECIALIST_TASKS=9;
const graph=rows=>Object.freeze(rows.map(([id,dependsOn])=>Object.freeze({id,dependsOn:Object.freeze(dependsOn)})));
const workflows=Object.freeze({
 'audio-review':graph([['security',[]],['dsp',['security']],['mix',['dsp']],['sound-design',['dsp']],['performance',['security']]]),
 'comparison-review':graph([['security',[]],['telemetry',['security']],['acoustics',['telemetry']],['game-adapter',['telemetry','acoustics']]]),
 'integration-review':graph([['security',[]],['software',['security']],['performance',['software']],['game-adapter',['software','performance']]])
});
export const SPECIALIST_WORKFLOWS=Object.freeze(Object.keys(workflows));
const getGraph=id=>{if(!SPECIALIST_WORKFLOWS.includes(id))fail();return workflows[id];};
function projection(context){
 const team=inspectSpecialistTeam(context);
 return Object.freeze({route:context.route,desktop:context.desktop,wavLoaded:context.wavLoaded,team});
}
export function defineSpecialistWorkflow(id,context,{maxTasks=MAX_SPECIALIST_TASKS}={}){
 const nodes=getGraph(id),scope=projection(context);
 if(!Number.isSafeInteger(maxTasks)||maxTasks<1||maxTasks>MAX_SPECIALIST_TASKS||nodes.length>maxTasks)fail();
 const seen=new Set();
 for(const n of nodes){if(seen.has(n.id)||!AUDIO_SPECIALISTS.some(r=>r.id===n.id)||!n.dependsOn.every(d=>seen.has(d)))fail();seen.add(n.id);}
 return Object.freeze({schemaVersion:1,workflow:id,nodes,scope,maxTasks,automaticAction:false,canExecute:false});
}
export function createSpecialistOrchestration(id,context,{approved=false,maxTasks=MAX_SPECIALIST_TASKS}={}){
 if(approved!==true)fail();
 const spec=defineSpecialistWorkflow(id,context,{maxTasks}),fingerprint=JSON.stringify(spec.scope),session=createSpecialistBriefSession();
 const rows=[];let pending=null,closed=false;
 const cancel=()=>{closed=true;pending=null;session.clear();rows.length=0;};
 function check(c){
  if(closed)fail();
  if(JSON.stringify(projection(c))!==fingerprint){cancel();throw Error('AUDIO_ORCHESTRATION_CONTEXT_CHANGED');}
 }
 function next(c){
  check(c);if(pending)fail();
  while(rows.length<spec.nodes.length){
   const node=spec.nodes[rows.length],state=spec.scope.team.find(r=>r.id===node.id);
   const blocked=node.dependsOn.filter(d=>!rows.some(r=>r.id===d&&r.status==='reviewed'&&r.review.code==='review-required'));
   if(blocked.length){rows.push(Object.freeze({id:node.id,status:'blocked-dependency',dependsOn:node.dependsOn,blockedBy:Object.freeze(blocked),review:null}));continue;}
   if(!['guidance-ready','evidence-ready'].includes(state.readiness)){rows.push(Object.freeze({id:node.id,status:'missing-evidence',dependsOn:node.dependsOn,blockedBy:Object.freeze([]),review:null}));continue;}
   pending={node,brief:session.prepare(node.id,c,{approved:true})};
   return pending.brief;
  }
  return null;
 }
 function submit(raw,c){
  check(c);if(!pending)fail();
  const {node}=pending;pending=null;
  try{
   const review=session.review(raw,c);
   rows.push(Object.freeze({id:node.id,status:'reviewed',dependsOn:node.dependsOn,blockedBy:Object.freeze([]),review}));
   return review;
  }catch(e){cancel();throw e;}
 }
 function finish(c){
  check(c);if(pending||rows.length!==spec.nodes.length)fail();
  const references=new Map();
  for(const r of rows){if(!r.review)continue;for(const ref of r.review.evidenceRefs){
   const k=JSON.stringify([r.review.revisionId,ref.id,ref.kind]);
   if(!references.has(k))references.set(k,Object.freeze({revisionId:r.review.revisionId,...ref}));
  }}
  const report=Object.freeze({schemaVersion:1,workflow:id,rows:Object.freeze([...rows]),sharedEvidenceRefs:Object.freeze([...references.values()]),reviewedCount:rows.filter(r=>r.status==='reviewed').length,blockedCount:rows.filter(r=>r.status!=='reviewed').length,origin:'advisory-workflow',claimsVerified:false,modelExecuted:false,automaticAction:false,canExecute:false});
  closed=true;session.clear();return report;
 }
 return Object.freeze({spec,next,submit,finish,cancel});
}
// Local rule runner is deliberately distinguishable from external or generative review.
export function runLocalSpecialistWorkflow(id,context,options){
 const orchestration=createSpecialistOrchestration(id,context,options);
 try{
  for(let i=0;i<=MAX_SPECIALIST_TASKS;i++){
   const brief=orchestration.next(context);
   if(!brief)return Object.freeze({...orchestration.finish(context),origin:'deterministic-readiness-review'});
   // "review-required" asks for human review, not a successful expert conclusion.
   orchestration.submit(JSON.stringify({schemaVersion:1,requestId:brief.requestId,specialistId:brief.specialistId,task:brief.task,code:'review-required',evidenceIds:brief.scope.evidenceRefs.map(r=>r.id)}),context);
  }
  fail();
 }finally{orchestration.cancel();}
}
