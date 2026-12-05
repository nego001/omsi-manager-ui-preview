// F4.08A.10: historical review, not operational admission or independent attestation.
import {createHash} from 'node:crypto';
import {reconcileNativeRefusalSnapshot} from './native-refusal-reconciliation.mjs';
import {validateStagedNetworkObservation} from './windows-staged-network.mjs';
import {validateNetworkProgress} from './windows-network-progress.mjs';
import {validatePipeProgress} from './windows-pipe-progress.mjs';
import {reviewRendererIdentity} from './electron-renderer-identity-review.mjs';
const refuse=()=>{throw Error('NEGRESCO_F408_NATIVE_REVIEW_REFUSED');};
const revision='093e4bbd87f20eb7040900d6a600488bc4e0608a';
const ids={linuxDiagnostic:[46323719916,141537556024],windowsDiagnostic:[46323719916,141537556346],linuxNative:[46323725196,141537574646],windowsOriginal:[46323725150,141537573717]};
const check=(condition)=>{if(!condition)refuse();};
const hash=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
function exact(v,keys){
 check(v&&Object.getPrototypeOf(v)===Object.prototype&&Reflect.ownKeys(v).length===keys.length);
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);check(d&&d.enumerable&&Object.hasOwn(d,'value'));out[k]=d.value;}return out;
}
function id(v,pair){check(v.runId===pair[0]&&v.jobId===pair[1]);}
function counts(v,tests,pass,fail){
 const q=exact(v,['tests','pass','fail','cancelled','skipped']);
 check(q.tests===tests&&q.pass===pass&&q.fail===fail&&q.cancelled===0&&q.skipped===0);
}
function rederive(v,extra,validator){
 const raw={...v};for(const k of extra)delete raw[k];
 const expected=validator(raw);check(JSON.stringify(expected)===JSON.stringify(v));return expected;
}
function logged(v,keys){
 const r=exact(v,['scenario',...keys,'originalGateWaived','operationsEnabled']);
 check(r.scenario==='linux-packaged-main'&&r.originalGateWaived===false&&r.operationsEnabled===false);return r;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
export function reconcileF408NativeReview(input){
 try{
  const q=exact(input,['schema','revision','diagnostics','windows','linux','windowsOriginal']);
  check(q.schema==='NEGRESCO_F408_NATIVE_REVIEW_SNAPSHOT_V1'&&q.revision===revision);
  const d=exact(q.diagnostics,['linux','windows']);
  for(const [k,pair] of [['linux',ids.linuxDiagnostic],['windows',ids.windowsDiagnostic]]){
   const row=exact(d[k],['runId','jobId','counts']);id(row,pair);counts(row.counts,287,287,0);
  }
  const w=exact(q.windows,['runId','jobId','blocking','staged','fileProgress','pipeProgress']);
  const l=exact(q.linux,['runId','jobId','linkage','threadObservation','threadGroup','workloads','activity','review','originalRefusal']);
  const o=exact(q.windowsOriginal,['runId','jobId','counts','refusal']);
  id(w,ids.windowsDiagnostic);id(l,ids.linuxNative);id(o,ids.windowsOriginal);counts(o.counts,385,384,1);
  const old=reconcileNativeRefusalSnapshot({schema:'NEGRESCO_NATIVE_REFUSAL_SNAPSHOT_V1',revision:q.revision,
   windowsBlocking:{runId:w.runId,jobId:w.jobId,observation:w.blocking},windowsOriginal:{runId:o.runId,jobId:o.jobId,refusal:o.refusal},
   linuxRenderer:{runId:l.runId,jobId:l.jobId,observation:l.originalRefusal}});
  check(old.windows.status==='both-attempts-inconclusive'&&old.windows.original.auditCategory==='no-events'&&old.linux.kernelFlagsObserved===true&&old.linux.consistentSampledIdentity===true);
  const staged=rederive(w.staged,['category','explicitConnectDenialObserved','separateProcesses','connectPhaseReachedVerified','originalGatePassed','sourceAuthenticityVerified','nativeIsolationVerified','productionAdmissionAvailable'],validateStagedNetworkObservation);
  const fields=['category','explicitConnectDenialObserved','sameProcessSocketCreationReported','preconnectMarkerReported','connectReturnCorroboratedByExit','markerAuthenticityIndependentlyVerified','originalGatePassed','nativeIsolationVerified','productionAdmissionAvailable'];
  const file=rederive(w.fileProgress,fields,validateNetworkProgress);
  const pipe=rederive(w.pipeProgress,[...fields,'operationalTransportConnected'],validatePipeProgress);
  check(staged.startup==='completed'&&staged.socket==='completed'&&staged.connect==='watchdog-timeout'&&
   file.outcome==='marker-write-incomplete'&&file.progress==='none'&&pipe.outcome==='watchdog-timeout'&&pipe.progress==='before-connect'&&
   pipe.sameProcessSocketCreationReported===true&&pipe.preconnectMarkerReported===true&&pipe.connectReturnCorroboratedByExit===false&&pipe.explicitConnectDenialObserved===false);
  const link=logged(l.linkage,['observation','electronMetricSampleMatched']),thread=logged(l.threadObservation,['observation','electronMetricSampleMatched']),
   group=logged(l.threadGroup,['observation','windowSecurity','electronMetricSampleMatched']),activity=logged(l.activity,['observation']);
  check([link,thread,group].every(x=>x.electronMetricSampleMatched===true));
  check(link.observation?.chainLength===4&&group.observation?.sampledThreads===12&&group.observation.restrictedThreads===12);
  // A sparse array skips callbacks in every(); require both own data entries.
  check(Array.isArray(l.workloads)&&Object.getPrototypeOf(l.workloads)===Array.prototype&&
   l.workloads.length===2&&Reflect.ownKeys(l.workloads).length===3);
  for(let i=0;i<2;i++){
   const d=Object.getOwnPropertyDescriptor(l.workloads,String(i));
   check(d&&d.enumerable&&Object.hasOwn(d,'value'));
   const x=exact(d.value,['trial','category','operationsEnabled']);
   check(x.trial===i+1&&x.category==='duration-completed'&&x.operationsEnabled===false);
  }
  // Recompute five observation-derived checks. Three checks are reported only in
  // the review log, since raw metrics, continuity tokens and renderer surface
  // inputs were deliberately not retained. Do not fabricate those inputs.
  const replay=reviewRendererIdentity({metricPairMatched:false,continuity:null,linkage:link.observation,
   threadObservation:thread.observation,threadGroup:group.observation,windowSecurity:group.windowSecurity,
   activity:activity.observation,rendererSurface:null});
  const retained=['executableAndAncestry','rendererTitleMarker','sampledThreadRestrictions','windowSecurityConfiguration','targetedActivityCorrelation'];
  const reported=['tabMetricPair','wholeObservationContinuity','restrictedRendererSurface'];
  const review=exact(l.review,['schema','checks','missing','category','identityQualificationPolicyChanged','rendererIdentityCertified','fullElectronSandboxCertified','originalGateWaived','productionAdmissionAvailable','rawProcessDataExposed','operationsEnabled']);
  const c=exact(review.checks,[...retained,...reported]);
  check(review.schema==='NEGRESCO_RENDERER_IDENTITY_REVIEW_V1'&&review.category==='candidate-ready-for-independent-review'&&
   Array.isArray(review.missing)&&review.missing.length===0&&Object.values(c).every(v=>v===true)&&retained.every(k=>replay.checks[k]===true));
  for(const k of ['identityQualificationPolicyChanged','rendererIdentityCertified','fullElectronSandboxCertified','originalGateWaived','productionAdmissionAvailable','rawProcessDataExposed','operationsEnabled'])check(review[k]===false);
  // Preserve false authority assertions throughout the historical snapshot.
  const prohibited=new Set(['operationsEnabled','originalGateWaived','originalGatePassed','fullElectronSandboxCertified','rendererIdentityCertified','nativeIsolationVerified','productionAdmissionAvailable','sourceAuthenticityVerified','hostPolicyChanged','firewallChanged','auditPolicyChanged','operationalTransportConnected','realReadsPerformed','allNetworkDeniedVerified']);
  function inspect(v,depth=0){check(depth<=12);if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(prohibited.has(k))check(x===false);inspect(x,depth+1);}}
  inspect(q);
  const body={schema:'NEGRESCO_F408_NATIVE_REVIEW_V1',historicalRevision:q.revision,diagnosticTests:{linux:287,windows:287,total:574},
   linux:{runId:l.runId,jobId:l.jobId,reportedChecks:8,recomputedObservationChecks:retained,reportedOnlyChecks:reported,
    sampledThreads:12,activityTrials:2,status:'candidate-ready-for-independent-review',originalGate:'refused-single-argument'},
   windows:{runId:w.runId,jobId:w.jobId,originalRunId:o.runId,originalJobId:o.jobId,
    separateStartupAndSocketCompleted:true,fileMarkerFailed:true,pipePreconnectMarkerReported:true,connectReturnObserved:false,
    explicitConnectDenialObserved:false,status:'watchdog-after-preconnect-marker-original-gate-unresolved'},
   remaining:['independent-linux-renderer-identity-review-and-native-sandbox-qualification','windows-explicit-connection-denial-or-independently-correlated-kernel-evidence'],
   reviewComplete:true,nativeQualificationComplete:false,originalGatesWaived:false,sourceAuthenticityVerified:false,ciProvenanceIndependentlyVerified:false,
   nativeIsolationVerified:false,productionAdmissionAvailable:false,transportConnected:false,realReadsPerformed:false,releaseAuthorized:false,operationsEnabled:false,
   snapshotDigest:hash(q)};
  return freeze({...body,reviewDigest:hash(body)});
 }catch{refuse();}
}
