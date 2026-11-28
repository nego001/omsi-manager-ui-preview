// F4.02g.2: bind a collection to one declared checkout and script manifest.
// All inputs remain caller supplied; consistency is not source attestation.
import {createHash} from 'node:crypto';
import {bindFixtureNativeObservation} from './runtime-native-evidence.mjs';
import {bindFixtureResourceObservation} from './runtime-resource-evidence.mjs';
import {validateFixtureRecoveryEvidence} from './runtime-recovery-evidence.mjs';
import {consolidateFixtureSecurityEvidence} from './runtime-security-evidence.mjs';
const refuse=()=>{throw Error('CORE_SECURITY_VERSION_REFUSED');};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const groups=Object.freeze({
 nativeReads:Object.freeze(['linuxNativeRead','windowsNativeRead']),
 memory:Object.freeze(['linuxAddress','linuxCgroup','windowsProcess','windowsLifecycle','windowsDescendant','windowsAggregate']),
 cpu:Object.freeze(['linuxCpuTime','windowsCpuTime','windowsCpuRateConfig','windowsCpuRateLoad']),
 lifecycle:Object.freeze(['linuxParentDeath','windowsJobTree']),
 permissions:Object.freeze(['linuxSocketRestriction','windowsAppContainerNetwork','linuxLandlockFilesystem','windowsAppContainerFilesystem','linuxInheritedResources','linuxDescriptorHygiene','windowsHandleAllowlist'])
});
const kinds=Object.freeze(Object.values(groups).flat());
function record(input,keys){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).length!==keys.length)refuse();
 const result={};
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(input,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  result[k]=d.value;
 }
 return result;
}
export function consolidateVersionedFixtureSecurityEvidence(input){
 try{
  const x=record(input,['scope','checkoutSha','scriptManifest','observations','recovery']);
  if(x.scope!=='synthetic-fixture'||!sha(x.checkoutSha))refuse();
  const manifest=record(x.scriptManifest,kinds),slots=record(x.observations,kinds);
  if(!kinds.every(k=>digest(manifest[k])))refuse();
  const raw={scope:x.scope,nativeReads:null,memory:null,cpu:null,lifecycle:null,permissions:null,recovery:x.recovery};
  const bindings=[],missing=[];
  for(const [domain,keys] of Object.entries(groups)){
   const reports={scope:x.scope};
   for(const kind of keys){
    const v=slots[kind];
    const native=domain==='nativeReads';
    const key=native?(kind==='linuxNativeRead'?'linux':'windows'):kind;
    if(v===null){missing.push(kind);reports[key]=null;continue;}
    const e=record(v,['checkoutSha','scriptSha256','report','bindingDigest']);
    if(e.checkoutSha!==x.checkoutSha||e.scriptSha256!==manifest[kind]||!digest(e.bindingDigest))refuse();
    const platform=kind.startsWith('linux')?'linux':'win32';
    const args={scope:x.scope,platform,checkoutSha:e.checkoutSha,scriptSha256:e.scriptSha256,report:e.report};
    const b=native?bindFixtureNativeObservation(args):bindFixtureResourceObservation({...args,kind});
    if(b.bindingDigest!==e.bindingDigest)refuse();
    bindings.push(Object.freeze({kind,platform,scriptSha256:e.scriptSha256,bindingDigest:b.bindingDigest}));
    reports[key]=e.report;
   }
   // Native reads require a paired report. Individual observations are still validated above.
   raw[domain]=domain==='nativeReads'&&(!reports.linux||!reports.windows)?null:reports;
  }
  const evidence=consolidateFixtureSecurityEvidence(raw);
  const body={schemaVersion:1,scope:x.scope,checkoutSha:x.checkoutSha,
   manifestDigest:hash(manifest),bindings:Object.freeze(bindings),missingBindings:Object.freeze(missing),
   centralEvidence:evidence,declaredVersionConsistencyVerified:true,
   nativeBindingContractsComplete:missing.length===0,
   // Recovery has no executed-source binding yet.
   recoveryVersionBound:false,allEvidenceVersionBound:false,
   checkoutAttested:false,scriptManifestAttested:false,nativeAttestationVerified:false,
   independentCiVerification:false,osIsolationVerified:false,readerIntegrated:false,
   operationsEnabled:false,realReadsPerformed:false,releaseAuthorized:false,decision:'deny-real-access'};
  return Object.freeze({...body,evidenceDigest:hash(body)});
 }catch{refuse();}
}

// Fixed source roles, not a complete transitive dependency manifest.
const recoverySources=Object.freeze(['supervisor','worker','validator']);
export function bindFixtureRecoveryObservation(input){
 try{
  const x=record(input,['scope','platform','checkoutSha','sourceManifest','diagnostics']);
  if(x.scope!=='synthetic-fixture'||!['linux','win32'].includes(x.platform)||!sha(x.checkoutSha))refuse();
  const manifest=Object.freeze(record(x.sourceManifest,recoverySources));
  if(!recoverySources.every(k=>digest(manifest[k])))refuse();
  const evidence=validateFixtureRecoveryEvidence(x.diagnostics);
  const body={schemaVersion:1,scope:x.scope,platform:x.platform,checkoutSha:x.checkoutSha,
   sourceManifest:manifest,evidence,contractValidated:true,checkoutAttested:false,
   sourceManifestAttested:false,transitiveDependenciesVerified:false,independentCiVerification:false,
   nativeAttestationVerified:false,readerIntegrated:false,operationsEnabled:false,realReadsPerformed:false,
   releaseAuthorized:false,decision:'deny-real-access'};
  return Object.freeze({...body,bindingDigest:hash(body)});
 }catch{refuse();}
}
export function consolidateBoundFixtureSecurityEvidence(input){
 try{
  const x=record(input,['scope','checkoutSha','scriptManifest','observations','recoveryManifest','recovery']);
  if(x.scope!=='synthetic-fixture'||!sha(x.checkoutSha))refuse();
  const manifest=record(x.recoveryManifest,recoverySources);
  if(!recoverySources.every(k=>digest(manifest[k])))refuse();
  let binding=null;
  if(x.recovery!==null){
   const e=record(x.recovery,['platform','checkoutSha','sourceManifest','diagnostics','bindingDigest']);
   const supplied=record(e.sourceManifest,recoverySources);
   if(e.checkoutSha!==x.checkoutSha||!recoverySources.every(k=>supplied[k]===manifest[k])||!digest(e.bindingDigest))refuse();
   binding=bindFixtureRecoveryObservation({scope:x.scope,platform:e.platform,checkoutSha:e.checkoutSha,sourceManifest:supplied,diagnostics:e.diagnostics});
   if(binding.bindingDigest!==e.bindingDigest)refuse();
  }
  const central=consolidateVersionedFixtureSecurityEvidence({scope:x.scope,checkoutSha:x.checkoutSha,
   scriptManifest:x.scriptManifest,observations:x.observations,recovery:binding===null?null:binding.evidence.snapshot});
  const body={schemaVersion:2,scope:x.scope,checkoutSha:x.checkoutSha,nativeEvidence:central,
   recoveryManifestDigest:hash(manifest),recoveryBinding:binding,
   recoveryVersionBound:binding!==null,allDeclaredEvidenceVersionBound:binding!==null&&central.nativeBindingContractsComplete,
   fixtureContractsComplete:binding!==null&&central.centralEvidence.fixtureContractsComplete,
   checkoutAttested:false,sourceManifestAttested:false,transitiveDependenciesVerified:false,
   independentCiVerification:false,nativeAttestationVerified:false,osIsolationVerified:false,
   readerIntegrated:false,operationsEnabled:false,realReadsPerformed:false,releaseAuthorized:false,
   decision:'deny-real-access'};
  return Object.freeze({...body,evidenceDigest:hash(body)});
 }catch{refuse();}
}
