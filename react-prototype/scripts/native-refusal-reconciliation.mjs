// F4.07A.3: reconcile historical diagnostic observations, not native admission.
import {createHash} from 'node:crypto';
import {validateBlockingDiagnostic} from './windows-blocking-diagnostic.mjs';
const refuse=()=>{throw Error('NEGRESCO_NATIVE_RECONCILIATION_REFUSED');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
const choice=(v,a)=>{if(!a.includes(v))refuse();return v;};
function evidence(v,key){
 const x=exact(v,['runId','jobId',key]);
 for(const k of ['runId','jobId'])if(!Number.isSafeInteger(x[k])||x[k]<1)refuse();
 return x;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function blocking(v){
 const {diagnosticOnly,originalGatePassed,sourceAuthenticityVerified,...raw}=v;
 if(diagnosticOnly!==true||originalGatePassed!==false||sourceAuthenticityVerified!==false)refuse();
 return validateBlockingDiagnostic(raw);
}
function original(v){
 if(typeof v!=='string'||v.length>120)refuse();
 const m=/^native:restricted-exit-83:0:audit-(unavailable|no-matching-fixture|matching-5157|appcontainer-loopback|no-events):controls-passed$/.exec(v);
 if(!m)refuse();
 return {outcome:'nonblocking-timeout',auditCategory:m[1],controlsPassed:true,explicitDenialObserved:false,originalGatePassed:false};
}
function renderer(v){
 const x=exact(v,['scenario','reason','commandLineShape','rendererRefusalDiagnostic','fullElectronSandboxCertified','hostPolicyChanged','rawProcessDataExposed']);
 if(x.scenario!=='linux-packaged-main'||x.reason!=='invalid-proc-command-line'||x.commandLineShape!=='single-argument'||
 ['fullElectronSandboxCertified','hostPolicyChanged','rawProcessDataExposed'].some(k=>x[k]!==false))refuse();
 const d=exact(x.rendererRefusalDiagnostic,['schema','continuity','exeCategory','retryShape','seccomp','noNewPrivs','originalRefusalPreserved','rendererIdentityCertified','fullElectronSandboxCertified','rawProcessDataExposed','hostPolicyChanged','operationsEnabled']);
 if(d.schema!=='NEGRESCO_RENDERER_REFUSAL_DIAGNOSTIC_V1'||d.originalRefusalPreserved!==true||
 ['rendererIdentityCertified','fullElectronSandboxCertified','rawProcessDataExposed','hostPolicyChanged','operationsEnabled'].some(k=>d[k]!==false))refuse();
 choice(d.continuity,['matched-samples','changed','unavailable']);
 choice(d.exeCategory,['expected-basename','expected-basename-deleted','other-basename','unavailable']);
 choice(d.retryShape,['unavailable','empty','oversized','missing-terminal-nul','empty-executable','single-argument','empty-argument-present','multiple-nonempty-arguments']);
 choice(d.seccomp,['filter','strict','off','unavailable','unknown']);
 choice(d.noNewPrivs,['enabled','disabled','unavailable','unknown']);
 return {continuity:d.continuity,exeCategory:d.exeCategory,retryShape:d.retryShape,seccomp:d.seccomp,noNewPrivs:d.noNewPrivs,
  kernelFlagsObserved:d.seccomp==='filter'&&d.noNewPrivs==='enabled',
  consistentSampledIdentity:d.continuity==='matched-samples'&&d.exeCategory==='expected-basename',
  originalRefusalPreserved:true,rendererIdentityCertified:false,fullElectronSandboxCertified:false};
}
export function reconcileNativeRefusalSnapshot(input){
 try{
  const x=exact(input,['schema','revision','windowsBlocking','windowsOriginal','linuxRenderer']);
  if(x.schema!=='NEGRESCO_NATIVE_REFUSAL_SNAPSHOT_V1'||typeof x.revision!=='string'||!/^[a-f0-9]{40}$/.test(x.revision))refuse();
  const wb=evidence(x.windowsBlocking,'observation'),wo=evidence(x.windowsOriginal,'refusal'),lr=evidence(x.linuxRenderer,'observation');
  if(new Set([wb.runId,wo.runId,lr.runId]).size!==3||new Set([wb.jobId,wo.jobId,lr.jobId]).size!==3)refuse();
  const b=blocking(wb.observation),o=original(wo.refusal),l=renderer(lr.observation);
  const body={schema:'NEGRESCO_NATIVE_REFUSAL_RECONCILIATION_V1',revision:x.revision,
   windows:{original:{runId:wo.runId,jobId:wo.jobId,...o},blocking:{runId:wb.runId,jobId:wb.jobId,outcome:b.outcome,explicitDenialObserved:b.explicitDenialObserved,positiveControlsPassed:true,cleanupReported:true},
    status:b.explicitDenialObserved?'alternative-explicit-denial-original-gate-unresolved':'both-attempts-inconclusive'},
   linux:{runId:lr.runId,jobId:lr.jobId,...l,status:l.kernelFlagsObserved&&l.consistentSampledIdentity?'restrictions-observed-identity-gate-unresolved':'supplemental-evidence-incomplete'},
   nextChecks:['windows-independent-explicit-denial-evidence','linux-independent-renderer-identity-and-sandbox-evidence'],
   sourceAuthenticityVerified:false,ciProvenanceIndependentlyVerified:false,nativeIsolationVerified:false,originalGatesWaived:false,
   hostPolicyChanged:false,productionAdmissionAvailable:false,transportConnected:false,realReadsPerformed:false,releaseAuthorized:false,operationsEnabled:false};
  return freeze({...body,reconciliationDigest:createHash('sha256').update(JSON.stringify(body)).digest('hex')});
 }catch{refuse();}
}
