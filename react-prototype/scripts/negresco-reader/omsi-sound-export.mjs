// SS08.6: in-memory staging and rollback evidence. Never writes files or authorizes export.
import {createHash} from 'node:crypto';
import {inspectFixtureSoundGraph} from './sound-graph.mjs';
import {auditFixtureOmsiSound} from './omsi-sound-audit.mjs';
const fail=()=>{throw Error('FIXTURE_OMSI_EXPORT_PLAN_REFUSED');};
const freeze=Object.freeze;
const hash=b=>createHash('sha256').update(b).digest('hex');
export function prepareFixtureOmsiExport(input,candidate,manifest){
 try{
  if(!Buffer.isBuffer(candidate)||candidate.length===0||candidate.length>1048576)fail();
  const original=inspectFixtureSoundGraph(input);
  if(!/\.cfg$/i.test(original.root))fail();
  const root=input.files.find(f=>f.path===original.root);
  const before=Buffer.from(root.bytes),after=Buffer.from(candidate);
  const proposed={...input,files:input.files.map(f=>f.path===original.root?{path:f.path,bytes:after}:f)};
  const audit=auditFixtureOmsiSound(proposed,manifest);
  const beforeHash=hash(before),afterHash=hash(after);
  const identity=original.sources.find(f=>f.path===original.root);
  const proposedIdentity=audit.sourceEvidence.find(f=>f.path===original.root);
  if(identity?.sha256!==beforeHash||proposedIdentity?.sha256!==afterHash)fail();
  const unchanged=original.sources.filter(f=>f.path!==original.root);
  const next=audit.sourceEvidence.filter(f=>f.path!==original.root);
  if(JSON.stringify(unchanged)!==JSON.stringify(next))fail();
  const ready=audit.verdict==='no-findings-in-subset';
  const changed=beforeHash!==afterHash;
  const plan=freeze({schemaVersion:1,scope:original.scope,target:original.root,
   status:!ready?'blocked-by-audit':changed?'synthetic-plan-ready':'no-change',
   originalInventoryDigest:original.digest,candidateInventoryDigest:audit.inventoryDigest,
   originalSha256:beforeHash,candidateSha256:afterHash,originalBytes:before.length,candidateBytes:after.length,
   unchangedDependencies:freeze(unchanged),auditVerdict:audit.verdict,issues:audit.issues,
   steps:freeze(ready&&changed?[
    'verify-original-inventory-and-target-hash','prepare-independent-backup','verify-backup-hash',
    'stage-candidate-outside-game','verify-staged-hash','request-separate-authorization',
    'revalidate-preconditions-before-any-future-commit'
   ]:[]),
   rollback:ready&&changed?freeze({requiredCurrentSha256:afterHash,restoreSha256:beforeHash,backupMustBeIndependent:true}):null,
   backupCreated:false,stagedFileCreated:false,rollbackExecuted:false,realWritesPerformed:false,
   simulatorCompatibilityVerified:false,exportAuthorized:false,operationsEnabled:false});
  const report=freeze({...plan,planDigest:hash(JSON.stringify(plan))});
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>input.limits.maxReportBytes)fail();
  return report;
 }catch{fail();}
}
// Re-evaluates evidence using current synthetic bytes, rather than trusting a stored digest alone.
export function revalidateFixtureOmsiExport(input,candidate,manifest,expectedDigest){
 if(typeof expectedDigest!=='string'||!/^[a-f0-9]{64}$/.test(expectedDigest))fail();
 const p=prepareFixtureOmsiExport(input,candidate,manifest);
 return freeze({matches:p.planDigest===expectedDigest,status:p.status,planDigest:p.planDigest,operationsEnabled:false,exportAuthorized:false});
}
