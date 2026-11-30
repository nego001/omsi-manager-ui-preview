// F4.09A.2: read-only WFP event correlation, not native qualification.
import {validateWinsockProgress} from './windows-winsock-progress.mjs';
const refuse=()=>{throw Error('NEGRESCO_WINDOWS_WFP_OBSERVATION_REFUSED');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function audit(v){
 const x=exact(v,['state','allowed','blocked']);
 if(!['unavailable','no-events','no-matching-fixture','query-limit','matched'].includes(x.state)||
 ![x.allowed,x.blocked].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=32)||
 x.allowed+x.blocked>32||(x.state==='matched')!==(x.allowed+x.blocked>0))refuse();
 return Object.freeze(x);
}
const baseKeys=['schema','scope','outcome','progress','directWinsockWorker','positiveBefore','positiveAfter','appContainerTokenVerified','zeroCapabilitiesVerified','profileSidVerified','restrictedListenerUnreached','profileDeleteSucceeded','temporaryFilesRemoved','explicitWriteHandleListConfigured','readHandleNotInheritable','pipeWriterClosedBeforeResume','firewallChanged','auditPolicyChanged','originalGateWaived','allNetworkDeniedVerified','operationsEnabled','realReadsPerformed'];
const auditKeys=['auditBefore','auditRestricted','auditAfter','existingSecurityLogOnly','eventIdentityMatchIncludesPathSuffix','rawEventDataExposed'];
function effectiveTokenAudit(input){
 const v=exact(input,['before','restricted','after','queryOnly','sampledVerifiedTrialTokens','rawTokenDataExposed','privilegesChanged']);
 const allowed=['zero-mask','success-mask','failure-mask','success-and-failure-mask','none-mask','unknown-mask','no-per-user-policy','access-denied','unavailable'];
 if(![v.before,v.restricted,v.after].every(x=>allowed.includes(x))||
 v.queryOnly!==true||v.sampledVerifiedTrialTokens!==true||v.rawTokenDataExposed!==false||v.privilegesChanged!==false)refuse();
 return Object.freeze(v);
}
function engineEventEnumeration(input){
 const v=exact(input,['before','restricted','after','queryOnly','appIdFilterRequested','trialTimeBoundsRequested','rawEventsExposed','engineOptionsChanged']);
 if(v.queryOnly!==true||v.appIdFilterRequested!==true||v.trialTimeBoundsRequested!==true||v.rawEventsExposed!==false||v.engineOptionsChanged!==false)refuse();
 function sample(input){
  const s=exact(input,['state','count']);
  if(!['events-present','no-events','query-limit','access-denied','collection-disabled','unavailable'].includes(s.state))refuse();
  if(s.state==='events-present'?!(Number.isSafeInteger(s.count)&&s.count>=1&&s.count<=32):s.state==='no-events'?s.count!==0:s.count!==null)refuse();
  return Object.freeze(s);
 }
 return Object.freeze({...v,before:sample(v.before),restricted:sample(v.restricted),after:sample(v.after)});
}
export function validateWfpObservation(input){
 try{
  // Read the schema as an own data property; retain V1 historical compatibility.
  const d=Object.getOwnPropertyDescriptor(input,'schema');
  if(!d||!Object.hasOwn(d,'value')||!['NEGRESCO_WINDOWS_WFP_OBSERVATION_V1','NEGRESCO_WINDOWS_WFP_OBSERVATION_V2','NEGRESCO_WINDOWS_WFP_OBSERVATION_V3'].includes(d.value))refuse();
  const v3=d.value==='NEGRESCO_WINDOWS_WFP_OBSERVATION_V3';
  const v2=v3||d.value==='NEGRESCO_WINDOWS_WFP_OBSERVATION_V2';
  const v=exact(input,[...baseKeys,...auditKeys,...(v2?['effectiveTokenAudit']:[]),...(v3?['engineEventEnumeration']:[])]);
  const tokenAudit=v2?effectiveTokenAudit(v.effectiveTokenAudit):null;
  const engineEvents=v3?engineEventEnumeration(v.engineEventEnumeration):null;
  if(v.existingSecurityLogOnly!==true||
   v.eventIdentityMatchIncludesPathSuffix!==true||v.rawEventDataExposed!==false)refuse();
  const raw=Object.fromEntries(baseKeys.map(k=>[k,v[k]]));
  raw.schema='NEGRESCO_WINDOWS_WINSOCK_PROGRESS_V1';
  const worker=validateWinsockProgress(raw);
  const before=audit(v.auditBefore),restricted=audit(v.auditRestricted),after=audit(v.auditAfter);
  const controls=before.allowed>0&&before.blocked===0&&after.allowed>0&&after.blocked===0;
  const contradictory=before.blocked>0||after.blocked>0||restricted.allowed>0;
  const category=contradictory?'mixed-or-conflicting-filtering-records':
   [before,restricted,after].some(x=>x.state==='query-limit')?'bounded-query-incomplete':
   [before,restricted,after].some(x=>x.state==='unavailable')?'audit-unavailable':
   restricted.blocked>0&&controls?'matched-block-record-with-positive-audit-controls':
   restricted.blocked>0?'matched-block-record-without-complete-audit-controls':
   controls?'positive-audit-controls-without-restricted-block-record':'no-correlated-block-record';
  return Object.freeze({schema:v.schema,scope:v.scope,worker,
   auditBefore:before,auditRestricted:restricted,auditAfter:after,category,
   ...(v2?{effectiveTokenAudit:tokenAudit,effectivePolicyIndependentlyVerified:false}:{}),
   // V3 engine counts are separate from the Security-log correlation above.
   ...(v3?{engineEventEnumeration:engineEvents,engineRecordIdentityVerified:false,engineRecordTypeVerified:false,engineNetworkDenialVerified:false}:{}),
   matchedBlockRecordReported:restricted.blocked>0,positiveAuditControlsMatched:controls,
   existingSecurityLogOnly:true,eventIdentityMatchIncludesPathSuffix:true,
   rawEventDataExposed:false,fullExecutablePathIndependentlyVerified:false,
   auditProvenanceIndependentlyVerified:false,originalGatePassed:false,
   nativeIsolationVerified:false,productionAdmissionAvailable:false,operationsEnabled:false});
 }catch{refuse();}
}
