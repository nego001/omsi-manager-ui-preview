// F4.09A.1: direct Winsock diagnostic with inherited pipe; not independent attestation.
const refuse=()=>{throw Error('NEGRESCO_WINDOWS_WINSOCK_PROGRESS_REFUSED');};
const yes=['directWinsockWorker','positiveBefore','positiveAfter','appContainerTokenVerified','zeroCapabilitiesVerified','profileSidVerified','restrictedListenerUnreached','profileDeleteSucceeded','temporaryFilesRemoved','explicitWriteHandleListConfigured','readHandleNotInheritable','pipeWriterClosedBeforeResume'];
const no=['firewallChanged','auditPolicyChanged','originalGateWaived','allNetworkDeniedVerified','operationsEnabled','realReadsPerformed'];
const progress=['none','startup','socket-created','before-connect','socket-denial-returned','connect-denial-returned','connect-timeout-returned'];
export function validateWinsockProgress(v){
 const keys=['schema','scope','outcome','progress',...yes,...no];
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const r={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();r[k]=d.value;}
 if(r.schema!=='NEGRESCO_WINDOWS_WINSOCK_PROGRESS_V1'||r.scope!=='disposable-windows-appcontainer-network'||
 !progress.includes(r.progress)||!['explicit-connect-wsaeacces','socket-timeout','watchdog-timeout','explicit-socket-wsaeacces','pipe-write-incomplete'].includes(r.outcome)||
 yes.some(k=>r[k]!==true)||no.some(k=>r[k]!==false))refuse();
 const required={'explicit-connect-wsaeacces':'connect-denial-returned','socket-timeout':'connect-timeout-returned','explicit-socket-wsaeacces':'socket-denial-returned'}[r.outcome];
 if(required&&r.progress!==required)refuse();
 const denial=r.outcome==='explicit-connect-wsaeacces';
 const returned=denial||r.outcome==='socket-timeout';
 const category=denial?'connect-access-denial-observed':r.outcome==='socket-timeout'?'connect-timeout-returned':
 r.outcome==='explicit-socket-wsaeacces'?'socket-access-denial-observed':
 r.outcome==='pipe-write-incomplete'?'instrumentation-incomplete':
 r.progress==='before-connect'?'watchdog-after-preconnect-marker': 'watchdog-progress-inconclusive';
 return Object.freeze({...r,category,explicitConnectDenialObserved:denial,
  sameProcessSocketCreationReported:['socket-created','before-connect','connect-denial-returned','connect-timeout-returned'].includes(r.progress),
  preconnectMarkerReported:['before-connect','connect-denial-returned','connect-timeout-returned'].includes(r.progress),
  connectReturnCorroboratedByExit:returned,markerAuthenticityIndependentlyVerified:false,operationalTransportConnected:false,
  originalGatePassed:false,nativeIsolationVerified:false,productionAdmissionAvailable:false});
}
