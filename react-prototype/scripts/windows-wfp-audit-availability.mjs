// F4.09A.3: availability context for a read-only fixture, never qualification.
import {validateWfpObservation} from './windows-wfp-observation.mjs';
const refuse=()=>{throw Error('NEGRESCO_WFP_AUDIT_AVAILABILITY_REFUSED');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
export function validateAuditAvailabilitySample(v){
 const d=v&&Object.getOwnPropertyDescriptor(v,'schema');
 if(!d||!Object.hasOwn(d,'value')||!['NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V1','NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V2'].includes(d.value))refuse();
 const v2=d.value==='NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V2';
 const q=exact(v,['schema','systemConnectionAudit','securityChannel','queryOnly','privilegesChanged','auditPolicyChanged','firewallChanged','rawPolicyDataExposed',...(v2?['engineNetEventCollection','engineQueryOnly','engineOptionsChanged','rawNetEventsExposed']:[])]);
 if(v2&&(!['enabled','disabled','access-denied','unavailable','unexpected-type','unexpected-value'].includes(q.engineNetEventCollection)||
 q.engineQueryOnly!==true||q.engineOptionsChanged!==false||q.rawNetEventsExposed!==false))refuse();
 if(!['success-only','failure-only','success-and-failure','disabled','unchanged','unknown-flags','access-denied','unavailable'].includes(q.systemConnectionAudit)||
 !['enabled','disabled','unavailable'].includes(q.securityChannel)||q.queryOnly!==true||
 ['privilegesChanged','auditPolicyChanged','firewallChanged','rawPolicyDataExposed'].some(k=>q[k]!==false))refuse();
 return Object.freeze(q);
}
export function reviewAuditAvailability(input){
 try{
  const q=exact(input,['before','after','fixture']);
  const before=validateAuditAvailabilitySample(q.before),after=validateAuditAvailabilitySample(q.after),fixture=validateWfpObservation(q.fixture);
  if(before.schema!==after.schema)refuse();
  const v2=before.schema==='NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V2';
  const stable=before.systemConnectionAudit===after.systemConnectionAudit&&before.securityChannel===after.securityChannel;
  const known=['success-only','failure-only','success-and-failure','disabled'].includes(before.systemConnectionAudit)&&before.securityChannel!=='unavailable';
  const policy=stable&&known?before.systemConnectionAudit:null;
  const successConfigured=policy===null?null:['success-only','success-and-failure'].includes(policy);
  const failureConfigured=policy===null?null:['failure-only','success-and-failure'].includes(policy);
  const category=!stable?'sampled-audit-configuration-changed':
   !known?'audit-configuration-unavailable':
   before.securityChannel==='disabled'?'security-channel-disabled':
   fixture.category==='mixed-or-conflicting-filtering-records'?'conflicting-filtering-records-require-review':
   fixture.category==='bounded-query-incomplete'?'bounded-audit-query-incomplete':
   fixture.category==='audit-unavailable'?'fixture-audit-query-unavailable':
   fixture.matchedBlockRecordReported?'matched-block-record-requires-review':
   !failureConfigured?'system-failure-audit-not-configured':
   !successConfigured?'system-success-audit-not-configured':
   'system-audit-configured-no-correlated-block-record';
  const collection= v2?(before.engineNetEventCollection!==after.engineNetEventCollection?'sampled-collection-changed':
   before.engineNetEventCollection==='enabled'?'collection-enabled-samples':
   before.engineNetEventCollection==='disabled'?'collection-disabled-samples':'collection-availability-unresolved'):null;
  return Object.freeze({schema:v2?'NEGRESCO_WFP_AUDIT_AVAILABILITY_REVIEW_V2':'NEGRESCO_WFP_AUDIT_AVAILABILITY_REVIEW_V1',before,after,fixture,category,
   ...(v2?{engineCollectionCategory:collection,engineEventEnumerationPerformed:false,engineEventDeliveryVerified:false}:{}),
   sampledConfigurationMatched:stable,systemSuccessAuditConfigured:successConfigured,systemFailureAuditConfigured:failureConfigured,
   perUserEffectivePolicyVerified:false,continuousPolicyStabilityVerified:false,eventDeliveryGuaranteed:false,
   originalGatePassed:false,nativeIsolationVerified:false,productionAdmissionAvailable:false,operationsEnabled:false});
 }catch{refuse();}
}
