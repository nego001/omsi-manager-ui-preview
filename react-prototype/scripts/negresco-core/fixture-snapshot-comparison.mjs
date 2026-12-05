// Fixture-only directional comparison. Recompute both identities; never grant authority.
import {createHash} from 'node:crypto';
import {createFixtureSnapshot,MODULES} from './snapshot.mjs';
const fail=()=>{throw Error('NEGRESCO_FIXTURE_SNAPSHOT_COMPARISON_REFUSED');};
const sha=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
const evidenceKey=e=>e.game+':'+e.signal;
export function compareFixtureSnapshots(before,after){
 try{
  const a=createFixtureSnapshot(before),b=createFixtureSnapshot(after);
  if(a.sourceDigest!==b.sourceDigest)fail();
  const modules=MODULES.map(moduleId=>{
   const old=a.observations.find(o=>o.moduleId===moduleId),next=b.observations.find(o=>o.moduleId===moduleId);
   const oldEvidence=old?.evidence??[],nextEvidence=next?.evidence??[];
   const added=nextEvidence.filter(e=>!oldEvidence.some(v=>evidenceKey(v)===evidenceKey(e)));
   const removed=oldEvidence.filter(e=>!nextEvidence.some(v=>evidenceKey(v)===evidenceKey(e)));
   const ruleChanged=!!old&&!!next&&old.ruleVersion!==next.ruleVersion;
   const stateChanged=!!old&&!!next&&old.state!==next.state;
   const change=!old&&!next?'absent':!old?'added':!next?'removed':ruleChanged||stateChanged||added.length||removed.length?'changed':'unchanged';
   return {moduleId,change,beforeRule:old?.ruleVersion??null,afterRule:next?.ruleVersion??null,beforeState:old?.state??null,afterState:next?.state??null,ruleChanged,stateChanged,evidenceAdded:added,evidenceRemoved:removed};
  });
  const body={schema:'negresco.fixture-snapshot-comparison.v1',scope:'synthetic-fixture',sourceDigest:a.sourceDigest,
   beforeSnapshotId:a.snapshotId,afterSnapshotId:b.snapshotId,identical:a.snapshotId===b.snapshotId,
   beforeGate:a.gate,afterGate:b.gate,gateChanged:a.gate!==b.gate,beforeStatus:a.status,afterStatus:b.status,statusChanged:a.status!==b.status,
   beforeCandidate:a.gameCandidate,afterCandidate:b.gameCandidate,candidateChanged:a.gameCandidate!==b.gameCandidate,
   changedModuleCount:modules.filter(m=>['added','removed','changed'].includes(m.change)).length,modules,
   compatibility:'unknown',sourceAuthenticityVerified:false,realReadsPerformed:false,filesystemOpened:false,
   productionAdmissionAvailable:false,nativeIsolationVerified:false,releaseAuthorized:false,operationsEnabled:false};
  return freeze({...body,comparisonDigest:sha(body)});
 }catch{fail();}
}
