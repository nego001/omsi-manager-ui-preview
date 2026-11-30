// F4.09A.3: availability context for a read-only fixture, never qualification.
import {validateWfpObservation} from './windows-wfp-observation.mjs';
const refuse=()=>{throw Error('NEGRESCO_WFP_AUDIT_AVAILABILITY_REFUSED');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
export function validateAuditAvailabilitySample(v){
 const q=exact(v,['schema','systemConnectionAudit','securityChannel','queryOnly','privilegesChanged','auditPolicyChanged','firewallChanged','rawPolicyDataExposed']);
 if(q.schema!=='NEGRESCO_WFP_AUDIT_AVAILABILITY_SAMPLE_V1'||!['success-only','failure-only','success-and-failure','disabled','unchanged','unknown-flags','access-denied','unavailable'].includes(q.systemConnectionAudit)||
 !['enabled','disabled','unavailable'].includes(q.securityChannel)||q.queryOnly!==true||
 ['privilegesChanged','auditPolicyChanged','firewallChanged','rawPolicyDataExposed'].some(k=>q[k]!==false))refuse();
 return Object.freeze(q);
}
export function reviewAuditAvailability(input){
 try{
  const q=exact(input,['before','after','fixture']);
  const before=validateAuditAvailabilitySample(q.before),after=validateAuditAvailabilitySample(q.after),fixture=validateWfpObservation(q.fixture);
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
  return Object.freeze({schema:'NEGRESCO_WFP_AUDIT_AVAILABILITY_REVIEW_V1',before,after,fixture,category,
   sampledConfigurationMatched:stable,systemSuccessAuditConfigured:successConfigured,systemFailureAuditConfigured:failureConfigured,
   perUserEffectivePolicyVerified:false,continuousPolicyStabilityVerified:false,eventDeliveryGuaranteed:false,
   originalGatePassed:false,nativeIsolationVerified:false,productionAdmissionAvailable:false,operationsEnabled:false});
 }catch{refuse();}
}
