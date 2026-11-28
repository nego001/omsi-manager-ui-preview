import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {bindFixtureNativeObservation} from './runtime-native-evidence.mjs';
import {bindFixtureResourceObservation} from './runtime-resource-evidence.mjs';
import {consolidateVersionedFixtureSecurityEvidence as consolidate,bindFixtureRecoveryObservation as bindRecovery,consolidateBoundFixtureSecurityEvidence as consolidateBound} from './runtime-security-version.mjs';
// Static contract samples, NOT attestation. Resource samples derived from run 46194419771.
// Windows network sample is intentionally synthetic: that native test has NOT passed.
const reports=()=>({
 "windowsAggregate": {
  "scope": "disposable-windows-aggregate-memory",
  "jobLimitBytes": 201326592,
  "individualRequestBytes": 117440512,
  "twoOwnedChildrenAssigned": true,
  "allChildrenSuspended": true,
  "individualProcessLimitConfigured": false,
  "positiveBefore": true,
  "firstAllocationHeld": true,
  "combinedAllocationRefused": true,
  "refusalWin32Code": 1455,
  "positiveAfterRelease": true,
  "limitReadbackVerified": true,
  "aggregateCommitLimitObserved": true,
  "hardRssLimitVerified": false,
  "readerLimitIntegrated": false,
  "osIsolationVerified": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsAppContainerFilesystem": {
  "scope": "disposable-windows-appcontainer-filesystem",
  "mechanism": "AppContainerFixtureAcl",
  "positiveBefore": true,
  "positiveAfter": true,
  "appContainerTokenVerified": true,
  "zeroCapabilitiesVerified": true,
  "profileSidVerified": true,
  "allowedRead": true,
  "outsideReadRefused": true,
  "writeRefused": true,
  "truncateRefused": true,
  "createRefused": true,
  "deleteRefused": true,
  "explicitFixtureAcl": true,
  "fixturesUnchanged": true,
  "profileDeleteSucceeded": true,
  "temporaryFilesRemoved": true,
  "inheritedHandlesVerified": false,
  "universalFilesystemIsolationVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsCpuRateLoad": {
  "scope": "disposable-windows-cpu-rate-load",
  "mechanism": "JobObjectCpuRateControlInformation",
  "controlRate": 10000,
  "limitedRate": 250,
  "logicalProcessors": 4,
  "sampleMilliseconds": 4000,
  "beforeCpuTicks": 36875000,
  "beforeWallTicks": 40015281,
  "limitedCpuTicks": 4218750,
  "limitedWallTicks": 40011608,
  "afterCpuTicks": 39843750,
  "afterWallTicks": 40020810,
  "sameOwnedChild": true,
  "readyObserved": true,
  "rateReadbackVerified": true,
  "differentialObserved": true,
  "exactCpuRateGuaranteeVerified": false,
  "processTreeLimitVerified": false,
  "readerLimitIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsCpuRateConfig": {
  "scope": "disposable-windows-cpu-rate-config",
  "mechanism": "JobObjectCpuRateControlInformation",
  "controlFlags": 5,
  "initialRate": 2000,
  "reducedRate": 500,
  "invalidZeroRejected": true,
  "previousRatePreserved": true,
  "restoredRate": 10000,
  "configurationReadbackVerified": true,
  "childProcessesAssigned": 0,
  "cpuRateThrottleVerified": false,
  "processTreeLimitVerified": false,
  "readerLimitIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsCpuTime": {
  "scope": "disposable-windows-cpu-fixture",
  "mechanism": "JobObjectJobUserTime",
  "controlSeconds": 20,
  "limitSeconds": 2,
  "naturalCompletionCpuSeconds": 10,
  "naturalExitCode": 77,
  "limitedExitCode": 3221225540,
  "documentedQuotaExitObserved": false,
  "ntStatusQuotaExitObserved": true,
  "beforeUserTicks": 100156250,
  "limitedUserTicks": 65781250,
  "afterUserTicks": 100156250,
  "jobSignaled": true,
  "controlJobsUnsignaled": true,
  "positiveBefore": true,
  "positiveAfter": true,
  "cpuTimeLimitObserved": true,
  "cpuRateThrottleVerified": false,
  "processTreeLimitVerified": false,
  "readerLimitIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsHandleAllowlist": {
  "scope": "disposable-windows-file-handle-allowlist",
  "mechanism": "PROC_THREAD_ATTRIBUTE_HANDLE_LIST",
  "positiveBefore": true,
  "positiveAfter": true,
  "bothSourceHandlesInheritable": true,
  "explicitHandleListApplied": true,
  "allowedHandleRead": true,
  "omittedHandleRefused": true,
  "refusalWin32Code": 6,
  "fixturesUnchanged": true,
  "temporaryFilesRemoved": true,
  "allHandlesEnumerated": false,
  "inheritedSocketsVerified": false,
  "automaticProductionHygieneVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsDescendant": {
  "scope": "disposable-windows-job-descendant",
  "activeProcessLimit": 1,
  "outsideJobPositiveControl": true,
  "descendantAttemptOutcome": "create-refused-1816",
  "insideJobRaisedLimitPositiveControl": true,
  "controlChildMembershipVerified": true,
  "restoredLimitVerified": true,
  "descendantLimitObserved": true,
  "allChildrenCreatedSuspended": true,
  "aggregateAllocationRefusalVerified": false,
  "readerLimitIntegrated": false,
  "osIsolationVerified": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsLifecycle": {
  "scope": "disposable-windows-job-lifecycle",
  "jobCommitLimitBytes": 536870912,
  "activeProcessLimit": 1,
  "limitsReadBack": true,
  "suspendedAssignmentObserved": true,
  "ownedChildReadyObserved": true,
  "ownedChildAliveBeforeClose": true,
  "ownedChildTerminatedAfterClose": true,
  "childExitCode": 0,
  "aggregateAllocationRefusalVerified": false,
  "descendantLimitVerified": false,
  "readerLimitIntegrated": false,
  "osIsolationVerified": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsJobTree": {
  "scope": "disposable-windows-job-tree",
  "mechanism": "JobObjectKillOnClose",
  "activeProcessLimit": 2,
  "positiveBefore": true,
  "positiveAfter": true,
  "parentAssignedSuspended": true,
  "descendantInheritedMembership": true,
  "bothReadyAndAlive": true,
  "lastJobHandleClosed": true,
  "bothTerminated": true,
  "descendantIdentityHandshake": true,
  "activeCountVerified": true,
  "parentExitCode": 0,
  "descendantExitCode": 0,
  "arbitraryTreeVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "windowsProcess": {
  "scope": "disposable-windows-memory-fixture",
  "mechanism": "JobObjectProcessMemory",
  "limitBytes": 536870912,
  "positiveBeforeBytes": 8388608,
  "refusedRequestBytes": 536870912,
  "refusalWin32Code": 1455,
  "positiveAfterBytes": 8388608,
  "processCommitLimitObserved": true,
  "hardRssLimitVerified": false,
  "processTreeLimitVerified": false,
  "killOnJobCloseVerified": false,
  "readerLimitIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxCgroup": {
  "scope": "disposable-linux-cgroup-discovery",
  "status": "not-writable",
  "cgroupV2Observed": true,
  "membershipResolved": true,
  "mountReadOnly": false,
  "controllers": [
   "cpu",
   "memory",
   "pids"
  ],
  "interfaces": {
   "memoryMax": true,
   "memoryCurrent": true,
   "pidsMax": true,
   "cpuMax": true,
   "cgroupKill": true
  },
  "directoryWriteAccessHint": false,
  "delegationVerified": false,
  "limitsApplied": false,
  "memoryEnforcementVerified": false,
  "descendantLimitVerified": false,
  "cgroupKillVerified": false,
  "realReadsPerformed": false,
  "operationsEnabled": false
 },
 "linuxCpuTime": {
  "scope": "disposable-linux-cpu-fixture",
  "mechanism": "RLIMIT_CPU",
  "softSeconds": 1,
  "hardSeconds": 2,
  "positiveBefore": true,
  "softSignal": "SIGXCPU",
  "softHandlerExit": 77,
  "hardSignal": "SIGKILL",
  "positiveAfter": true,
  "cpuTimeLimitObserved": true,
  "cpuRateThrottleVerified": false,
  "processTreeLimitVerified": false,
  "readerLimitIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxDescriptorHygiene": {
  "scope": "disposable-linux-descriptor-hygiene",
  "mechanism": "close_range+seccomp+Landlock",
  "abi": 4,
  "positiveFileControl": true,
  "positiveSocketControl": true,
  "preexistingDescriptorsObserved": true,
  "closeRangeSucceeded": true,
  "exactPipeAllowlistVerified": true,
  "preopenedFileClosed": true,
  "preconnectedSocketClosed": true,
  "receiverEofObserved": true,
  "outsideReopenRefused": true,
  "newSocketRefused": true,
  "allowedRead": true,
  "fixtureUnchanged": true,
  "automaticProductionHygieneVerified": false,
  "allNetworkDeniedVerified": false,
  "universalFilesystemIsolationVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxInheritedResources": {
  "scope": "disposable-linux-inherited-resources",
  "mechanism": "seccomp+Landlock",
  "abi": 4,
  "preopenedFileReadObserved": true,
  "preconnectedSocketSendObserved": true,
  "parentMarkerObserved": true,
  "closedFileRefused": true,
  "closedSocketRefused": true,
  "outsideReopenRefused": true,
  "newSocketRefused": true,
  "fixtureUnchanged": true,
  "descriptorBoundaryDemonstrated": true,
  "automaticDescriptorHygieneVerified": false,
  "allNetworkDeniedVerified": false,
  "universalFilesystemIsolationVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxLandlockFilesystem": {
  "scope": "disposable-linux-landlock-filesystem",
  "mechanism": "Landlock",
  "abi": 4,
  "positiveBefore": true,
  "positiveAfter": true,
  "allowedRead": true,
  "allowedList": true,
  "outsideReadRefused": true,
  "outsideListRefused": true,
  "writeRefused": true,
  "truncateRefused": true,
  "createRefused": true,
  "deleteRefused": true,
  "refusal": "EACCES",
  "fixturesUnchanged": true,
  "inheritedDescriptorsVerified": false,
  "universalFilesystemIsolationVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxAddress": {
  "scope": "disposable-linux-memory-fixture",
  "mechanism": "RLIMIT_AS",
  "limitBytes": 134217728,
  "positiveBeforeBytes": 8388608,
  "refusedRequestBytes": 134217728,
  "refusal": "ENOMEM",
  "positiveAfterBytes": 8388608,
  "addressSpaceLimitObserved": true,
  "hardRssLimitVerified": false,
  "processTreeLimitVerified": false,
  "readerLimitIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxParentDeath": {
  "scope": "disposable-linux-parent-death",
  "mechanism": "PR_SET_PDEATHSIG",
  "positiveBefore": true,
  "childReadyBeforeParentExit": true,
  "parentNaturalExit": true,
  "adoptedDescendantReaped": true,
  "descendantSignal": "SIGKILL",
  "positiveAfter": true,
  "pidfdIdentityUsed": true,
  "directDescendantOnly": true,
  "arbitraryTreeVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxSocketRestriction": {
  "scope": "disposable-linux-socket-restriction",
  "mechanism": "seccomp",
  "positiveBefore": true,
  "positiveAfter": true,
  "noNewPrivilegesReadback": true,
  "inetSocketRefused": true,
  "inet6SocketRefused": true,
  "unixSocketRefused": true,
  "socketpairRefused": true,
  "preexistingSocketConnectRefused": true,
  "refusal": "EPERM",
  "loopbackListenerUnreached": true,
  "inheritedConnectedSocketsVerified": false,
  "allNetworkDeniedVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 },
 "linuxNativeRead": {
  "scope": "disposable-linux-fixture",
  "cases": [
   "nested-regular-same-handle",
   "leaf-symlink",
   "parent-symlink",
   "traversal",
   "absolute",
   "hardlink",
   "fifo",
   "directory",
   "size-cap",
   "in-place-mutation",
   "file-replacement",
   "parent-substitution",
   "sibling-unchanged"
  ],
  "nativeOpenat2Observed": true,
  "atomicContainmentProven": false,
  "abaRuledOut": false,
  "realReadsPerformed": false,
  "operationsEnabled": false,
  "releaseAuthorized": false
 },
 "windowsNativeRead": {
  "scope": "disposable-windows-fixture",
  "cases": [
   "nested-regular-same-handle",
   "parent-junction",
   "leaf-junction",
   "traversal",
   "absolute",
   "alternate-stream",
   "hardlink",
   "directory",
   "size-cap",
   "in-place-mutation",
   "file-replacement",
   "parent-substitution-os-blocked-5",
   "sibling-unchanged"
  ],
  "nativeRelativeHandleObserved": true,
  "atomicContainmentProven": false,
  "abaRuledOut": false,
  "realReadsPerformed": false,
  "operationsEnabled": false,
  "releaseAuthorized": false
 },
 "windowsAppContainerNetwork": {
  "scope": "disposable-windows-appcontainer-network",
  "mechanism": "AppContainer",
  "positiveBefore": true,
  "positiveAfter": true,
  "appContainerTokenVerified": true,
  "zeroCapabilitiesVerified": true,
  "profileSidVerified": true,
  "loopbackConnectRefused": true,
  "refusalWin32Code": 10013,
  "loopbackListenerUnreached": true,
  "profileDeleteSucceeded": true,
  "temporaryFilesRemoved": true,
  "firewallChanged": false,
  "allNetworkDeniedVerified": false,
  "readerIntegrated": false,
  "operationsEnabled": false,
  "realReadsPerformed": false
 }
});

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const refuse=/CORE_SECURITY_VERSION_REFUSED/;
const sha='a'.repeat(40);
function recovery(){
 const body={schemaVersion:1,scope:'synthetic-fixture',acceptedJobs:2,active:false,closed:true,
 consecutiveFailures:0,circuitOpen:false,quarantined:false,cleanupPending:false,
 history:[
 {sequence:1,outcome:'fixture-worker-failed',reason:'invalid-report',closeObservedAtOutcome:true,cleanupPendingAtOutcome:false,consecutiveFailures:1,circuitOpen:false,quarantined:false},
 {sequence:2,outcome:'fixture-worker-report',reason:null,closeObservedAtOutcome:true,cleanupPendingAtOutcome:false,consecutiveFailures:0,circuitOpen:false,quarantined:false}],
 lateClosureSequences:[],persistentAuditVerified:false,independentAttestationVerified:false,osIsolationVerified:false,operationsEnabled:false,realReadsPerformed:false,releaseAuthorized:false};
 return {...body,diagnosticDigest:hash(body)};
}
function envelope(kind,report,checkoutSha,scriptSha256){
 const args={scope:'synthetic-fixture',platform:kind.startsWith('linux')?'linux':'win32',checkoutSha,scriptSha256,report};
 const b=kind.endsWith('NativeRead')?bindFixtureNativeObservation(args):bindFixtureResourceObservation({...args,kind});
 return {checkoutSha,scriptSha256,report,bindingDigest:b.bindingDigest};
}
function fixture(){
 const all=reports(),scriptManifest={},observations={};
 for(const [kind,report] of Object.entries(all)){
  scriptManifest[kind]=createHash('sha256').update('synthetic-script:'+kind).digest('hex');
  observations[kind]=envelope(kind,report,sha,scriptManifest[kind]);
 }
 return {scope:'synthetic-fixture',checkoutSha:sha,scriptManifest,observations,recovery:recovery()};
}
test('all 21 native contracts can be consolidated at a declared version without granting real authority',()=>{
 const x=fixture(),r=consolidate(x);
 assert.equal(r.bindings.length,21);assert.deepEqual(r.missingBindings,[]);
 assert.equal(r.nativeBindingContractsComplete,true);
 assert.equal(r.centralEvidence.fixtureContractsComplete,true);
 assert.equal(r.declaredVersionConsistencyVerified,true);
 for(const k of ['recoveryVersionBound','allEvidenceVersionBound','checkoutAttested','scriptManifestAttested','nativeAttestationVerified','independentCiVerification','osIsolationVerified','readerIntegrated','operationsEnabled','realReadsPerformed','releaseAuthorized'])assert.equal(r[k],false);
 assert.equal(r.decision,'deny-real-access');assert.equal(r.centralEvidence.decision,'deny-real-access');
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.bindings)&&r.bindings.every(Object.isFrozen)&&Object.isFrozen(r.missingBindings));
 const {evidenceDigest,...body}=r;assert.equal(evidenceDigest,hash(body));assert.deepEqual(consolidate(x),r);
});
test('missing Windows network and partial native pair remain incomplete',()=>{
 const x=fixture();x.observations.windowsAppContainerNetwork=null;x.observations.windowsNativeRead=null;
 const r=consolidate(x);
 assert.deepEqual(r.missingBindings,['windowsNativeRead','windowsAppContainerNetwork']);
 assert.equal(r.nativeBindingContractsComplete,false);assert.equal(r.centralEvidence.fixtureContractsComplete,false);
 assert.ok(r.centralEvidence.missingDomains.includes('nativeReads'));
 assert.ok(r.centralEvidence.incompleteDomains.includes('permissions'));
 assert.equal(r.operationsEnabled,false);
});
test('mixed revisions or script identities refuse even with a recomputed binding',()=>{
 for(const field of ['checkoutSha','scriptSha256']){
  const x=fixture(),kind='linuxDescriptorHygiene',e=x.observations[kind];
  x.observations[kind]=envelope(kind,e.report,field==='checkoutSha'?'c'.repeat(40):e.checkoutSha,field==='scriptSha256'?'d'.repeat(64):e.scriptSha256);
  assert.throws(()=>consolidate(x),refuse);
 }
 const x=fixture();x.observations.linuxNativeRead.bindingDigest='0'.repeat(64);
 assert.throws(()=>consolidate(x),refuse);
});
test('tampered reports, omitted slots, foreign fields and accessors refuse',()=>{
 const x=fixture();x.observations.linuxLandlockFilesystem.report.abi=5;assert.throws(()=>consolidate(x),refuse);
 const y=fixture();delete y.observations.windowsHandleAllowlist;assert.throws(()=>consolidate(y),refuse);
 const z=fixture();z.scriptManifest.extra='0'.repeat(64);assert.throws(()=>consolidate(z),refuse);
 const a=fixture();let invoked=false;Object.defineProperty(a.observations,'linuxAddress',{enumerable:true,get(){invoked=true;return null;}});
 assert.throws(()=>consolidate(a),refuse);assert.equal(invoked,false);
});

function boundFixture(){
 const x=fixture();
 const sourceManifest={supervisor:'1'.repeat(64),worker:'2'.repeat(64),validator:'3'.repeat(64)};
 const diagnostics=x.recovery;
 const b=bindRecovery({scope:x.scope,platform:'linux',checkoutSha:x.checkoutSha,sourceManifest,diagnostics});
 return {...x,recoveryManifest:sourceManifest,recovery:{platform:'linux',checkoutSha:x.checkoutSha,sourceManifest:{...sourceManifest},diagnostics,bindingDigest:b.bindingDigest}};
}
test('bound central evidence checks all 21 native observations and recovery source identities without authority',()=>{
 const x=boundFixture(),r=consolidateBound(x);
 assert.equal(r.schemaVersion,2);assert.equal(r.recoveryVersionBound,true);
 assert.equal(r.allDeclaredEvidenceVersionBound,true);assert.equal(r.fixtureContractsComplete,true);
 assert.equal(r.recoveryBinding.evidence.snapshot.history.length,2);
 assert.equal(r.recoveryBinding.contractValidated,true);
 assert.ok(Object.isFrozen(r.recoveryBinding.sourceManifest)&&Object.isFrozen(r.recoveryBinding.evidence.snapshot.history));
 for(const k of ['checkoutAttested','sourceManifestAttested','transitiveDependenciesVerified','independentCiVerification','nativeAttestationVerified','readerIntegrated','operationsEnabled','releaseAuthorized'])assert.equal(r[k],false);
 assert.equal(r.decision,'deny-real-access');assert.deepEqual(consolidateBound(x),r);
 const {evidenceDigest,...body}=r;assert.equal(evidenceDigest,hash(body));
});
test('bound central evidence rejects mixed recovery checkout and source hashes even with valid recomputed bindings',()=>{
 for(const field of ['checkoutSha','supervisor','worker','validator']){
  const x=boundFixture(),e=x.recovery;
  if(field==='checkoutSha')e.checkoutSha='c'.repeat(40);else e.sourceManifest[field]='d'.repeat(64);
  e.bindingDigest=bindRecovery({scope:x.scope,platform:e.platform,checkoutSha:e.checkoutSha,sourceManifest:e.sourceManifest,diagnostics:e.diagnostics}).bindingDigest;
  assert.throws(()=>consolidateBound(x),refuse);
 }
 const x=boundFixture();x.recovery.bindingDigest='0'.repeat(64);assert.throws(()=>consolidateBound(x),refuse);
});
test('missing recovery binding or native network evidence remains incomplete',()=>{
 const x=boundFixture();x.recovery=null;
 const r=consolidateBound(x);assert.equal(r.recoveryVersionBound,false);assert.equal(r.allDeclaredEvidenceVersionBound,false);assert.equal(r.fixtureContractsComplete,false);
 assert.ok(r.nativeEvidence.centralEvidence.missingDomains.includes('recovery'));
 const y=boundFixture();y.observations.windowsAppContainerNetwork=null;
 const b=consolidateBound(y);assert.equal(b.recoveryVersionBound,true);assert.equal(b.allDeclaredEvidenceVersionBound,false);assert.equal(b.fixtureContractsComplete,false);
});
