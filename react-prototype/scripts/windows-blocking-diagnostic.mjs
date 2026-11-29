// Diagnostic outcome validator; not an admission or authenticity boundary.
const refuse=()=>{throw Error('NEGRESCO_BLOCKING_DIAGNOSTIC_REFUSED');};
const yes=['positiveBefore','positiveAfter','appContainerTokenVerified','zeroCapabilitiesVerified','profileSidVerified','loopbackListenerUnreached','profileDeleteSucceeded','temporaryFilesRemoved'];
const no=['firewallChanged','auditPolicyChanged','originalGateWaived','allNetworkDeniedVerified','readerIntegrated','operationsEnabled','realReadsPerformed'];
export function validateBlockingDiagnostic(v){
 const keys=['schema','scope','mode','outcome','explicitDenialObserved',...yes,...no];
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const r={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();r[k]=d.value;}
 if(r.schema!=='NEGRESCO_WINDOWS_BLOCKING_CONNECT_DIAGNOSTIC_V1'||r.scope!=='disposable-windows-appcontainer-network'||r.mode!=='blocking-connect'||
 !['explicit-wsaeacces','socket-timeout','watchdog-timeout'].includes(r.outcome)||r.explicitDenialObserved!==(r.outcome==='explicit-wsaeacces')||
 yes.some(k=>r[k]!==true)||no.some(k=>r[k]!==false))refuse();
 return Object.freeze({...r,diagnosticOnly:true,originalGatePassed:false,sourceAuthenticityVerified:false});
}
