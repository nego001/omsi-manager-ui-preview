// F4.02g.1: aggregate raw experimental reports, never grant authority.
import {createHash} from 'node:crypto';
import {consolidateFixtureNativeEvidence} from './runtime-native-evidence.mjs';
import {consolidateFixtureResourceEvidence,consolidateFixtureCpuEvidence,consolidateFixtureLifecycleEvidence,consolidateFixturePermissionEvidence} from './runtime-resource-evidence.mjs';
import {validateFixtureRecoveryEvidence} from './runtime-recovery-evidence.mjs';
const refuse=()=>{throw Error('CORE_SECURITY_EVIDENCE_REFUSED');};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const validators=Object.freeze({
 nativeReads:consolidateFixtureNativeEvidence,
 memory:consolidateFixtureResourceEvidence,
 cpu:consolidateFixtureCpuEvidence,
 lifecycle:consolidateFixtureLifecycleEvidence,
 permissions:consolidateFixturePermissionEvidence,
 recovery:validateFixtureRecoveryEvidence
});
const domains=Object.freeze(Object.keys(validators));
export function consolidateFixtureSecurityEvidence(input){
 try{
  if(!input||Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).length!==domains.length+1)refuse();
  const raw={};
  for(const key of ['scope',...domains]){
   const d=Object.getOwnPropertyDescriptor(input,key);
   if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
   raw[key]=d.value;
  }
  if(raw.scope!=='synthetic-fixture')refuse();
  const summaries=[],missing=[],incomplete=[];
  for(const domain of domains){
   const value=raw[domain];
   if(value===null){missing.push(domain);continue;}
   // Revalidate raw reports. Do not trust caller-provided digests or pass flags.
   const evidence=validators[domain](value);
   const gaps=domain==='nativeReads'?[]:domain==='recovery'?
    [...(evidence.snapshot.history.length===0?['no-terminal-jobs']:[]),
     ...(!evidence.snapshot.history.some((e,i,h)=>e.outcome==='fixture-worker-report'&&h.slice(0,i).some(p=>p.outcome==='fixture-worker-failed'&&p.reason!=='cancelled'))?['no-recovery-after-technical-failure']:[]),
     ...(evidence.snapshot.cleanupPending?['cleanup-pending']:[]),
     ...(evidence.snapshot.quarantined?['quarantined']:[]),
     ...(evidence.snapshot.circuitOpen?['circuit-open']:[])]:
    [...evidence.missing];
   if(gaps.length)incomplete.push(domain);
   summaries.push(Object.freeze({domain,evidenceDigest:evidence.evidenceDigest,
    contractValidated:true,missingOrBlocked:Object.freeze(gaps),fixtureDomainComplete:gaps.length===0}));
  }
  const body={schemaVersion:1,scope:raw.scope,origin:'caller-supplied-fixture-reports',
   summaries:Object.freeze(summaries),missingDomains:Object.freeze(missing),incompleteDomains:Object.freeze(incomplete),
   fixtureContractsComplete:missing.length===0&&incomplete.length===0,
   supervisorIntegrationVerified:false,checkoutAttested:false,nativeAttestationVerified:false,
   independentCiVerification:false,windowsNetworkEnforcementVerified:false,
   stableCpuEnforcementVerified:false,osIsolationVerified:false,readerIntegrated:false,
   realReadsPerformed:false,operationsEnabled:false,releaseAuthorized:false,decision:'deny-real-access'};
  return Object.freeze({...body,evidenceDigest:hash(body)});
 }catch{refuse();}
}
