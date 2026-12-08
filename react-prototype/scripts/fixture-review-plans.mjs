// Build-only planning projection for locally computed fixed corpus reports.
// No paths for writing, commands, proposed bytes, native handles or consent.
import {createHash} from 'node:crypto';
import {projectFixtureSnapshot} from './negresco-core/snapshot.mjs';
const sha=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const freeze=v=>{if(v&&typeof v==='object'){for(const item of Object.values(v))freeze(item);Object.freeze(v);}return v;};
const refuse=()=>{throw Error('FIXTURE_REVIEW_PLAN_REFUSED');};
const rules=Object.freeze({
 missing:['error','Conferir referência ausente','Conferir a distribuição e a documentação da versão correta; não presumir ausência no jogo real.'],
 'case-mismatch':['warning','Conferir grafia da referência','Comparar maiúsculas e minúsculas com a distribuição original; não renomear automaticamente.'],
 'kind-mismatch':['error','Conferir tipo da configuração','Revisar o papel declarado e o tipo de configuração esperado.'],
 ambiguous:['warning','Conferir candidatos','Revisar a política de busca antes de selecionar qualquer recurso.'],
 'search-policy-unresolved':['unknown','Conferir política de busca','Obter evidência autorizada sobre as raízes de busca; não inventar destino.'],
 unreadable:['unknown','Conferir formato suportado','Verificar formato e versão; conteúdo não interpretado não comprova corrupção.']
});
const scsCodes=Object.freeze({MISSING_REFERENCE:'missing',CASE_MISMATCH:'case-mismatch',MATCHED_UNREADABLE_TARGET:'unreadable',UNREADABLE_SUBSET:'unreadable'});
const rank={error:0,warning:1,unknown:2};
function build(c,kind){
 const {projectionDigest,...body}=c;
 if(c.scope!=='synthetic-fixture'||c.operationsEnabled!==false||c.realReadsPerformed!==false||c.compatibilityVerified!==false||projectionDigest!==sha(body))refuse();
 const d=c.diagnostic;
 const input={scope:d.scope??'synthetic-fixture',sourceDigest:d.sourceDigest,gate:d.gate,observations:d.observations.map(o=>({...o,sourceDigest:d.sourceDigest}))};
 const p=projectFixtureSnapshot(input,'planner');
 if(p.snapshotId!==d.snapshotId||p.status!==d.status||p.gameCandidate!==d.gameCandidate||p.planAvailable!==false||p.operationsEnabled!==false)refuse();
 const reportDigest=kind==='omsi'?c.analysisDigest:c.evidenceDigest;
 const groups=new Map();
 function add(code,subject,affected,evidenceId){
  if(!Object.hasOwn(rules,code)||typeof subject!=='string'||!Array.isArray(affected)||!affected.length)refuse();
  const key=code+'\0'+subject;
  const old=groups.get(key)??{code,subject,affected:new Set(),evidenceIds:new Set()};
  for(const id of affected)old.affected.add(id);
  old.evidenceIds.add(evidenceId);groups.set(key,old);
 }
 if(kind==='omsi'){
  for(const e of c.references)add(e.status,e.reference,e.variants,'edge:'+e.id);
  for(const n of c.unreadable)add('unreadable',n.path,n.variants,'node:'+n.path);
 }else{
  for(const f of c.findings){
   const code=scsCodes[f.code];if(!code)refuse();
   // Keep each finding linked to its exact evidence; no invented repair target.
   add(code,f.reference??f.origins.join(', '),f.affectedRoots,f.id);
  }
 }
 const steps=[...groups.values()].map(g=>{
  const [severity,title,description]=rules[g.code];
  const detail={code:g.code,subject:g.subject,affected:[...g.affected].sort(),evidenceIds:[...g.evidenceIds].sort()};
  return {id:sha(detail),...detail,severity,title,description,manualReviewOnly:true,executable:false};
 }).sort((a,b)=>rank[a.severity]-rank[b.severity]||b.affected.length-a.affected.length||(a.id<b.id?-1:a.id>b.id?1:0));
 if(!steps.length||steps.length>64)refuse();
 const result={schema:'negresco.fixture-review-plan.v1',scope:c.scope,kind,snapshotId:p.snapshotId,sourceDigest:d.sourceDigest,reportDigest,
  sourceProjectionDigest:projectionDigest,steps,requirements:['source-review','backup-review','rollback-review'],
  targetSelected:false,workspaceCreated:false,backupVerified:false,rollbackVerified:false,consentGranted:false,planAvailable:false,
  realWritesPerformed:false,operationsEnabled:false};
 return freeze({...result,planDigest:sha(result)});
}
export function buildFixtureReviewPlans(omsi,scs){
 const a=build(omsi,'omsi'),b=build(scs,'scs');
 if(a.snapshotId===b.snapshotId)refuse();
 return freeze({[a.snapshotId]:a,[b.snapshotId]:b});
}
