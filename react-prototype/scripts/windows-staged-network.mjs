// F4.08A.6: separate native staged observations; never authorize real operations.
const refuse=()=>{throw Error('NEGRESCO_WINDOWS_STAGED_NETWORK_REFUSED');};
const yes=['appContainerTokenVerified','zeroCapabilitiesVerified','profileSidVerified','restrictedListenerUnreached','profileDeleteSucceeded','temporaryFilesRemoved'];
const no=['firewallChanged','auditPolicyChanged','originalGateWaived','allNetworkDeniedVerified','operationsEnabled','realReadsPerformed'];
export function validateStagedNetworkObservation(v){
 const keys=['schema','scope','startup','socket','connect','positiveControls','restrictedTrials',...yes,...no];
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const r={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();r[k]=d.value;}
 if(r.schema!=='NEGRESCO_WINDOWS_STAGED_NETWORK_V1'||r.scope!=='disposable-windows-appcontainer-network'||
 !['completed','watchdog-timeout'].includes(r.startup)||
 !['completed','explicit-socket-wsaeacces','watchdog-timeout'].includes(r.socket)||
 !['explicit-connect-wsaeacces','explicit-socket-wsaeacces','socket-timeout','watchdog-timeout'].includes(r.connect)||
 r.positiveControls!==6||r.restrictedTrials!==3||yes.some(k=>r[k]!==true)||no.some(k=>r[k]!==false))refuse();
 const category=r.connect==='explicit-connect-wsaeacces'?'connect-access-denial-observed':
 r.connect==='explicit-socket-wsaeacces'?'socket-access-denial-in-connect-trial':
 r.startup==='completed'&&r.socket==='completed'?'separate-startup-and-socket-controls-completed-connect-inconclusive':
 'stage-localization-incomplete';
 return Object.freeze({...r,category,explicitConnectDenialObserved:r.connect==='explicit-connect-wsaeacces',
  separateProcesses:true,connectPhaseReachedVerified:r.connect==='explicit-connect-wsaeacces'||r.connect==='socket-timeout',
  originalGatePassed:false,sourceAuthenticityVerified:false,nativeIsolationVerified:false,productionAdmissionAvailable:false});
}
