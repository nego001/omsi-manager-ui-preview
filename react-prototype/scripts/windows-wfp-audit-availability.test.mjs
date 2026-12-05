import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewAuditAvailability as review,validateAuditAvailabilitySample as sample} from './windows-wfp-audit-availability.mjs';
const s=(policy='disabled',channel='enabled')=>({schema:'NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V1',systemConnectionAudit:policy,securityChannel:channel,queryOnly:true,privilegesChanged:false,auditPolicyChanged:false,firewallChanged:false,rawPolicyDataExposed:false});
const none=()=>({state:'no-events',allowed:0,blocked:0});
const fixture=()=>({schema:'NEGRESCO_WINDOWS_WFP_OBSERVATION_V1',scope:'disposable-windows-appcontainer-network',outcome:'watchdog-timeout',progress:'before-connect',directWinsockWorker:true,positiveBefore:true,positiveAfter:true,appContainerTokenVerified:true,zeroCapabilitiesVerified:true,profileSidVerified:true,restrictedListenerUnreached:true,profileDeleteSucceeded:true,temporaryFilesRemoved:true,explicitWriteHandleListConfigured:true,readHandleNotInheritable:true,pipeWriterClosedBeforeResume:true,firewallChanged:false,auditPolicyChanged:false,originalGateWaived:false,allNetworkDeniedVerified:false,operationsEnabled:false,realReadsPerformed:false,auditBefore:none(),auditRestricted:none(),auditAfter:none(),existingSecurityLogOnly:true,eventIdentityMatchIncludesPathSuffix:true,rawEventDataExposed:false});
const good=(p='disabled',c='enabled')=>({before:s(p,c),after:s(p,c),fixture:fixture()});
test('disabled system audit is availability context only',()=>{const r=review(good());assert.equal(r.category,'system-failure-audit-not-configured');assert.equal(r.systemSuccessAuditConfigured,false);assert.equal(r.systemFailureAuditConfigured,false);assert.equal(r.originalGatePassed,false);});
test('failure-only and success-only distinguished',()=>{assert.equal(review(good('failure-only')).category,'system-success-audit-not-configured');assert.equal(review(good('success-only')).category,'system-failure-audit-not-configured');});
test('fully configured policy still does not prove delivery or denial',()=>{const r=review(good('success-and-failure'));assert.equal(r.category,'system-audit-configured-no-correlated-block-record');assert.equal(r.eventDeliveryGuaranteed,false);});
test('disabled channel distinguished',()=>assert.equal(review(good('success-and-failure','disabled')).category,'security-channel-disabled'));
test('unavailable access and unknown flags never interpreted as disabled',()=>{for(const p of ['unavailable','access-denied','unknown-flags']){const r=review(good(p));assert.equal(r.category,'audit-configuration-unavailable');assert.equal(r.systemFailureAuditConfigured,null);}});
test('changed samples remain inconclusive',()=>{const q=good();q.after=s('success-only');assert.equal(review(q).category,'sampled-audit-configuration-changed');assert.equal(review(q).systemSuccessAuditConfigured,null);});
test('matched block record remains review-only',()=>{const q=good('success-and-failure');q.fixture.auditRestricted={state:'matched',allowed:0,blocked:1};assert.equal(review(q).category,'matched-block-record-requires-review');});
test('reject mutations and unexpected output fields',()=>{for(const p of [{queryOnly:false},{privilegesChanged:true},{auditPolicyChanged:true},{firewallChanged:true},{rawPolicyDataExposed:true},{rawFlags:4},{systemConnectionAudit:'other'}])assert.throws(()=>sample({...s(),...p}));});
test('native fixture controls cannot be bypassed',()=>{const q=good();q.fixture.positiveAfter=false;assert.throws(()=>review(q));});
test('result frozen with no qualification authority',()=>{const r=review(good());assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.before));for(const k of ['perUserEffectivePolicyVerified','continuousPolicyStabilityVerified','nativeIsolationVerified','productionAdmissionAvailable','operationsEnabled'])assert.equal(r[k],false);});

test('configured audit policy does not mask incomplete or unavailable fixture queries',()=>{
 for(const [state,category] of [['query-limit','bounded-audit-query-incomplete'],['unavailable','fixture-audit-query-unavailable']]){
  for(const phase of ['auditBefore','auditRestricted','auditAfter']){
   const q=good('success-and-failure');q.fixture[phase]={...none(),state};
   const r=review(q);assert.equal(r.category,category);
   assert.equal(r.systemFailureAuditConfigured,true);assert.equal(r.originalGatePassed,false);
  }
 }
});
test('matched block does not hide mixed filtering records or incomplete control evidence',()=>{
 for(const [before,category] of [[{state:'matched',allowed:0,blocked:1},'conflicting-filtering-records-require-review'],[{...none(),state:'query-limit'},'bounded-audit-query-incomplete'],[{...none(),state:'unavailable'},'fixture-audit-query-unavailable']]){
  const q=good('success-and-failure');q.fixture.auditRestricted={state:'matched',allowed:0,blocked:1};q.fixture.auditBefore=before;
  const r=review(q);assert.equal(r.category,category);assert.equal(r.fixture.matchedBlockRecordReported,true);
  assert.equal(r.productionAdmissionAvailable,false);
 }
});

test('documented unchanged audit mask is distinct from explicit disabled and unknown bits',()=>{
 const q=good('unchanged');assert.equal(sample(q.before).systemConnectionAudit,'unchanged');
 const r=review(q);assert.equal(r.category,'audit-configuration-unavailable');
 assert.equal(r.systemSuccessAuditConfigured,null);assert.equal(r.systemFailureAuditConfigured,null);
 assert.equal(r.eventDeliveryGuaranteed,false);assert.equal(r.originalGatePassed,false);
 q.after=s('disabled');assert.equal(review(q).category,'sampled-audit-configuration-changed');
});

const s2=(collection='enabled')=>({...s('unchanged'),schema:'NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V2',engineNetEventCollection:collection,engineQueryOnly:true,engineOptionsChanged:false,rawNetEventsExposed:false});
const q2=(collection='enabled')=>({before:s2(collection),after:s2(collection),fixture:fixture()});
test('WFP engine collection status is separate from Security audit policy and network denial',()=>{
 for(const [status,category] of [['enabled','collection-enabled-samples'],['disabled','collection-disabled-samples'],...['access-denied','unavailable','unexpected-type','unexpected-value'].map(x=>[x,'collection-availability-unresolved'])]){
  const r=review(q2(status));assert.equal(r.schema,'NEGRESCO_WFP_AUDIT_AVAILABILITY_REVIEW_V2');assert.equal(r.engineCollectionCategory,category);
  assert.equal(r.category,'audit-configuration-unavailable');assert.equal(r.engineEventEnumerationPerformed,false);
  assert.equal(r.engineEventDeliveryVerified,false);assert.equal(r.originalGatePassed,false);
 }
});
test('engine collection drift is reported without changing host policy',()=>{
 const q=q2();q.after=s2('disabled');const r=review(q);assert.equal(r.engineCollectionCategory,'sampled-collection-changed');
 assert.equal(r.operationsEnabled,false);
});
test('engine V2 refuses mixed schemas, missing fields, mutation and raw event output',()=>{
 const q=q2();q.after=s();assert.throws(()=>review(q));
 for(const patch of [{engineNetEventCollection:'raw-42'},{engineQueryOnly:false},{engineOptionsChanged:true},{rawNetEventsExposed:true},{rawEvents:[]}])assert.throws(()=>sample({...s2(),...patch}));
 const missing=s2();delete missing.engineNetEventCollection;assert.throws(()=>sample(missing));
});
