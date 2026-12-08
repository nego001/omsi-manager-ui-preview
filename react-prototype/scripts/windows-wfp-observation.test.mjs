import test from 'node:test';
import assert from 'node:assert/strict';
import {validateWfpObservation as validate} from './windows-wfp-observation.mjs';
const none=()=>({state:'no-events',allowed:0,blocked:0});
const allowed=()=>({state:'matched',allowed:1,blocked:0});
const blocked=()=>({state:'matched',allowed:0,blocked:1});
const good=()=>({schema:'NEGRESCO_WINDOWS_WFP_OBSERVATION_V1',scope:'disposable-windows-appcontainer-network',outcome:'watchdog-timeout',progress:'before-connect',directWinsockWorker:true,positiveBefore:true,positiveAfter:true,appContainerTokenVerified:true,zeroCapabilitiesVerified:true,profileSidVerified:true,restrictedListenerUnreached:true,profileDeleteSucceeded:true,temporaryFilesRemoved:true,explicitWriteHandleListConfigured:true,readHandleNotInheritable:true,pipeWriterClosedBeforeResume:true,firewallChanged:false,auditPolicyChanged:false,originalGateWaived:false,allNetworkDeniedVerified:false,operationsEnabled:false,realReadsPerformed:false,auditBefore:none(),auditRestricted:none(),auditAfter:none(),existingSecurityLogOnly:true,eventIdentityMatchIncludesPathSuffix:true,rawEventDataExposed:false});
const bad=/NEGRESCO_WINDOWS_WFP_OBSERVATION_REFUSED/;
test('missing events are not evidence of denial',()=>{const r=validate(good());assert.equal(r.category,'no-correlated-block-record');assert.equal(r.matchedBlockRecordReported,false);assert.equal(r.worker.explicitConnectDenialObserved,false);});
test('matched allowed controls and restricted block stay diagnostic',()=>{const r=validate({...good(),auditBefore:allowed(),auditAfter:allowed(),auditRestricted:blocked()});assert.equal(r.category,'matched-block-record-with-positive-audit-controls');assert.equal(r.matchedBlockRecordReported,true);assert.equal(r.originalGatePassed,false);assert.equal(r.worker.explicitConnectDenialObserved,false);});
test('missing positive audit controls explicitly distinguished',()=>assert.equal(validate({...good(),auditRestricted:blocked()}).category,'matched-block-record-without-complete-audit-controls'));
test('mixed records not promoted',()=>{for(const p of [{auditRestricted:allowed()},{auditBefore:blocked()},{auditAfter:blocked()},{auditRestricted:{state:'matched',allowed:1,blocked:1}}])assert.equal(validate({...good(),...p}).category,'mixed-or-conflicting-filtering-records');});
test('successful connection controls without blocked record remain insufficient',()=>assert.equal(validate({...good(),auditBefore:allowed(),auditAfter:allowed()}).category,'positive-audit-controls-without-restricted-block-record'));
test('unavailable and query limit distinguished',()=>{assert.equal(validate({...good(),auditRestricted:{...none(),state:'unavailable'}}).category,'audit-unavailable');assert.equal(validate({...good(),auditRestricted:{...none(),state:'query-limit'}}).category,'bounded-query-incomplete');});
test('inconsistent counts and malformed nested records refused',()=>{for(const a of [{state:'matched',allowed:0,blocked:0},{state:'no-events',allowed:1,blocked:0},{state:'matched',allowed:32,blocked:1},{state:'matched',allowed:-1,blocked:1},{...none(),pid:42}])assert.throws(()=>validate({...good(),auditRestricted:a}),bad);});
test('actual native worker controls remain mandatory',()=>{for(const p of [{positiveBefore:false},{directWinsockWorker:false},{outcome:'completed'},{originalGateWaived:true},{auditPolicyChanged:true}])assert.throws(()=>validate({...good(),...p}),bad);});
test('no raw event export or authorization fields',()=>{for(const p of [{rawEventDataExposed:true},{existingSecurityLogOnly:false},{eventIdentityMatchIncludesPathSuffix:false},{rawXml:'private'}])assert.throws(()=>validate({...good(),...p}),bad);});
test('frozen derived report does not certify provenance or isolation',()=>{const r=validate(good());assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.auditRestricted)&&Object.isFrozen(r.worker));for(const k of ['auditProvenanceIndependentlyVerified','fullExecutablePathIndependentlyVerified','nativeIsolationVerified','productionAdmissionAvailable','operationsEnabled'])assert.equal(r[k],false);});

test('matched block does not hide a truncated or unavailable control query',()=>{
 for(const phase of ['auditBefore','auditAfter'])for(const [state,category] of [['query-limit','bounded-query-incomplete'],['unavailable','audit-unavailable']]){
  const q={...good(),auditBefore:allowed(),auditAfter:allowed(),auditRestricted:blocked(),[phase]:{...none(),state}};
  const r=validate(q);assert.equal(r.category,category);
  assert.equal(r.matchedBlockRecordReported,true);assert.equal(r.positiveAuditControlsMatched,false);
  assert.equal(r.originalGatePassed,false);
 }
});
test('conflicting records remain visible even with another incomplete query',()=>{
 const r=validate({...good(),auditBefore:blocked(),auditAfter:{...none(),state:'query-limit'}});
 assert.equal(r.category,'mixed-or-conflicting-filtering-records');
 assert.equal(r.productionAdmissionAvailable,false);
});

const tokenAudit=()=>({before:'success-mask',restricted:'no-per-user-policy',after:'success-mask',queryOnly:true,sampledVerifiedTrialTokens:true,rawTokenDataExposed:false,privilegesChanged:false});
const v2=()=>({...good(),schema:'NEGRESCO_WINDOWS_WFP_OBSERVATION_V2',effectiveTokenAudit:tokenAudit()});
test('V2 retains trial token audit mask categories without qualifying network denial',()=>{
 const r=validate(v2());assert.deepEqual(r.effectiveTokenAudit,tokenAudit());assert.ok(Object.isFrozen(r.effectiveTokenAudit));
 assert.equal(r.effectivePolicyIndependentlyVerified,false);assert.equal(r.originalGatePassed,false);
 assert.equal(r.matchedBlockRecordReported,false);assert.equal(r.productionAdmissionAvailable,false);
});
test('V2 effective policy observations are bounded, read only and mandatory',()=>{
 for(const patch of [{restricted:'raw-mask-42'},{before:null},{queryOnly:false},{sampledVerifiedTrialTokens:false},{rawTokenDataExposed:true},{privilegesChanged:true},{sid:'private'}]){
  const q=v2();Object.assign(q.effectiveTokenAudit,patch);assert.throws(()=>validate(q),bad);
 }
 const q=v2();delete q.effectiveTokenAudit;assert.throws(()=>validate(q),bad);
 assert.throws(()=>validate({...good(),effectiveTokenAudit:tokenAudit()}),bad);
});
test('V2 cannot upgrade incomplete query, watchdog or conflicting audit records',()=>{
 for(const restricted of ['zero-mask','success-mask','failure-mask','success-and-failure-mask','none-mask','unknown-mask','no-per-user-policy','access-denied','unavailable']){
  const q=v2();q.effectiveTokenAudit.restricted=restricted;q.auditBefore={state:'query-limit',allowed:0,blocked:0};
  const r=validate(q);assert.equal(r.category,'bounded-query-incomplete');assert.equal(r.worker.explicitConnectDenialObserved,false);
  assert.equal(r.nativeIsolationVerified,false);assert.equal(r.operationsEnabled,false);
 }
});

const engineCounts=()=>({before:{state:'no-events',count:0},restricted:{state:'events-present',count:1},after:{state:'no-events',count:0},queryOnly:true,appIdFilterRequested:true,trialTimeBoundsRequested:true,rawEventsExposed:false,engineOptionsChanged:false});
const v3=()=>({...v2(),schema:'NEGRESCO_WINDOWS_WFP_OBSERVATION_V3',engineEventEnumeration:engineCounts()});
test('V3 bounded engine counts are diagnostic, not correlated drop evidence',()=>{
 const r=validate(v3());assert.deepEqual(r.engineEventEnumeration,engineCounts());assert.ok(Object.isFrozen(r.engineEventEnumeration.restricted));
 for(const k of ['engineRecordIdentityVerified','engineRecordTypeVerified','engineNetworkDenialVerified','matchedBlockRecordReported','originalGatePassed','operationsEnabled'])assert.equal(r[k],false);
});
test('V3 enforces complete bounded count semantics for each trial',()=>{
 for(const [state,count] of [['events-present',0],['events-present',33],['no-events',1],['query-limit',32],['unavailable',0],['access-denied',0],['collection-disabled',0],['other',null]]){
  const q=v3();q.engineEventEnumeration.restricted={state,count};assert.throws(()=>validate(q),bad);
 }
 for(const state of ['query-limit','unavailable','access-denied','collection-disabled']){
  const q=v3();q.engineEventEnumeration.restricted={state,count:null};assert.equal(validate(q).engineEventEnumeration.restricted.state,state);
 }
});
test('V3 rejects raw records, missing trial counts and changes to host options',()=>{
 for(const p of [{rawEventsExposed:true},{queryOnly:false},{appIdFilterRequested:false},{trialTimeBoundsRequested:false},{engineOptionsChanged:true},{rawEvents:[]}]){
  const q=v3();Object.assign(q.engineEventEnumeration,p);assert.throws(()=>validate(q),bad);
 }
 const q=v3();delete q.engineEventEnumeration.after;assert.throws(()=>validate(q),bad);
 assert.throws(()=>validate({...v2(),engineEventEnumeration:engineCounts()}),bad);
});
