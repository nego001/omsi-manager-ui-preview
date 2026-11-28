// F4.02f.5: validate settled in-memory recovery diagnostics, not attestation.
import {createHash} from 'node:crypto';
const refuse=()=>{throw Error('CORE_RECOVERY_EVIDENCE_REFUSED');};
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const bool=v=>typeof v==='boolean';
const count=v=>Number.isInteger(v)&&v>=0&&v<=8;
const streak=v=>Number.isInteger(v)&&v>=0&&v<=3;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const reasons=Object.freeze(['spawn-failed','termination-unconfirmed','cancelled','timeout','process-error','input-error','output-limit','worker-stderr','worker-exit','invalid-report']);
const authority={persistentAuditVerified:false,independentAttestationVerified:false,osIsolationVerified:false,operationsEnabled:false,realReadsPerformed:false,releaseAuthorized:false};
function exact(input,shape){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).length!==Object.keys(shape).length)refuse();
 const result={};
 for(const [key,expected] of Object.entries(shape)){
  const d=Object.getOwnPropertyDescriptor(input,key);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  const v=d.value;
  if(typeof expected==='function'?!expected(v):v!==expected)refuse();
  result[key]=v;
 }
 return result;
}
function dense(input,maximum,map){
 if(!Array.isArray(input)||Object.getPrototypeOf(input)!==Array.prototype||input.length>maximum||Reflect.ownKeys(input).length!==input.length+1)refuse();
 const output=[];
 for(let i=0;i<input.length;i++){
  const d=Object.getOwnPropertyDescriptor(input,String(i));
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  output.push(map(d.value,i));
 }
 return Object.freeze(output);
}
export function validateFixtureRecoveryEvidence(input){
 // Active snapshots are useful for display but not accepted as terminal evidence.
 const x=exact(input,{schemaVersion:1,scope:'synthetic-fixture',acceptedJobs:count,active:false,closed:bool,
  consecutiveFailures:streak,circuitOpen:bool,quarantined:bool,cleanupPending:bool,
  history:Array.isArray,lateClosureSequences:Array.isArray,...authority,diagnosticDigest:hex});
 let failures=0,circuit=false,quarantine=false;
 x.history=dense(x.history,8,(entry,i)=>{
  if(circuit||quarantine)refuse();
  const e=exact(entry,{sequence:i+1,outcome:v=>v==='fixture-worker-report'||v==='fixture-worker-failed',
   reason:v=>v===null||reasons.includes(v),closeObservedAtOutcome:bool,cleanupPendingAtOutcome:bool,
   consecutiveFailures:streak,circuitOpen:bool,quarantined:bool});
  if(e.outcome==='fixture-worker-report'){
   if(e.reason!==null||!e.closeObservedAtOutcome||e.cleanupPendingAtOutcome)refuse();
   failures=0;
  }else{
   if(e.reason===null)refuse();
   if(e.reason!=='cancelled')failures++;
   if(e.reason==='termination-unconfirmed'){
    quarantine=true;
    if(e.closeObservedAtOutcome===e.cleanupPendingAtOutcome)refuse();
   }else if(e.reason==='spawn-failed'){
    if(e.closeObservedAtOutcome||e.cleanupPendingAtOutcome)refuse();
   }else if(!e.closeObservedAtOutcome||e.cleanupPendingAtOutcome)refuse();
  }
  circuit=failures===3;
  if(e.consecutiveFailures!==failures||e.circuitOpen!==circuit||e.quarantined!==quarantine)refuse();
  return Object.freeze(e);
 });
 if(x.history.length!==x.acceptedJobs||x.consecutiveFailures!==failures||x.circuitOpen!==circuit||x.quarantined!==quarantine)refuse();
 const last=x.history.at(-1);
 x.lateClosureSequences=dense(x.lateClosureSequences,1,v=>{
  if(!quarantine||!last.cleanupPendingAtOutcome||last.closeObservedAtOutcome||v!==last.sequence)return refuse();
  return v;
 });
 const late=x.lateClosureSequences.length===1;
 const pending=quarantine&&last.cleanupPendingAtOutcome&&!late;
 if(x.cleanupPending!==pending||(x.closed&&pending))refuse();
 const {diagnosticDigest,...body}=x;
 if(hash(body)!==diagnosticDigest)refuse();
 const snapshot=Object.freeze(x);
 const evidence={schemaVersion:1,scope:'synthetic-fixture',snapshot,origin:'caller-supplied-fixture-diagnostics',
  contractValidated:true,settledSnapshot:true,noPendingCleanup:!pending,
  nativeAttestationVerified:false,independentCiVerification:false,readerIntegrated:false,
  persistentAuditVerified:false,osIsolationVerified:false,operationsEnabled:false,realReadsPerformed:false,
  releaseAuthorized:false,decision:'deny-real-access'};
 return Object.freeze({...evidence,evidenceDigest:hash(evidence)});
}
