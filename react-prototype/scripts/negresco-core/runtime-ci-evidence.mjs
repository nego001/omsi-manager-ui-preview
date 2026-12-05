// F4.02g.4: bounded parsing of supplied CI logs. No remote trust or attestation.
import {createHash} from 'node:crypto';
import {bindFixtureNativeObservation} from './runtime-native-evidence.mjs';
import {bindFixtureResourceObservation} from './runtime-resource-evidence.mjs';
import {bindFixtureRecoveryObservation} from './runtime-security-version.mjs';
const refuse=()=>{throw Error('CORE_CI_EVIDENCE_REFUSED');};
const hash=v=>createHash('sha256').update(v).digest('hex');
const groups=Object.freeze({
 resource:['linuxAddress','linuxCgroup','windowsProcess','windowsLifecycle','windowsDescendant','windowsAggregate'],
 CPU:['linuxCpuTime','windowsCpuTime','windowsCpuRateConfig','windowsCpuRateLoad'],
 lifecycle:['linuxParentDeath','windowsJobTree'],
 permission:['linuxSocketRestriction','windowsAppContainerNetwork','linuxLandlockFilesystem','windowsAppContainerFilesystem','linuxInheritedResources','linuxDescriptorHygiene','windowsHandleAllowlist']
});
const matrices=Object.freeze({combinedLinux:'linux',combinedWindows:'win32',coreLinux:'linux',coreWindows:'win32'});
const counts=['tests','pass','fail','cancelled','skipped','todo'];
const expected=platform=>['nativeRead',...Object.values(groups).flat().filter(k=>k.startsWith(platform==='linux'?'linux':'windows')),'recovery'];
function record(x,keys){
 if(!x||Object.getPrototypeOf(x)!==Object.prototype||Reflect.ownKeys(x).length!==keys.length)refuse();
 const out={};
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(x,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  out[k]=d.value;
 }
 return out;
}
function parse(log,platform,checkoutSha){
 if(typeof log!=='string'||log.length>4*1024*1024||!log.length)refuse();
 const tally={},slots=new Map();
 for(const line of log.split(/\r?\n/)){
  const body=line.replace(/\r$/,'').replace(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z /,'');
  const count=body.match(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/);
  if(count){
   const n=Number(count[2]);
   if(Object.hasOwn(tally,count[1])||!Number.isSafeInteger(n)||n>100000)refuse();
   tally[count[1]]=n;continue;
  }
  if(!body.startsWith('# Native ')||!body.includes(' binding: '))continue;
  const m=body.match(/^# Native (fixture|resource|CPU|lifecycle|permission|recovery) binding: (.+)$/);
  if(!m||m[2].length>65536)refuse();
  const b=JSON.parse(m[2]);
  if(!b||b.checkoutSha!==checkoutSha)refuse();
  const args={scope:'synthetic-fixture',platform,checkoutSha,scriptSha256:b.scriptSha256};
  let key,rebuilt,identity;
  if(m[1]==='fixture'){
   key='nativeRead';
   const o=b.observation;
   if(o.platform!==platform)refuse();
   const report={scope:o.scope,cases:o.cases,[platform==='linux'?'nativeOpenat2Observed':'nativeRelativeHandleObserved']:true,
    atomicContainmentProven:false,abaRuledOut:false,realReadsPerformed:false,operationsEnabled:false,releaseAuthorized:false};
   rebuilt=bindFixtureNativeObservation({...args,report});identity=b.scriptSha256;
  }else if(m[1]==='recovery'){
   key='recovery';
   if(b.platform!==platform)refuse();
   rebuilt=bindFixtureRecoveryObservation({scope:'synthetic-fixture',platform,checkoutSha,sourceManifest:b.sourceManifest,diagnostics:b.evidence.snapshot});
   identity=rebuilt.sourceManifest;
  }else{
   key=b.observation.kind;
   if(b.platform!==platform||!groups[m[1]].includes(key))refuse();
   rebuilt=bindFixtureResourceObservation({...args,kind:key,report:b.observation.report});identity=b.scriptSha256;
  }
  // Exact canonical reconstruction also rejects extra flags or altered observations.
  if(JSON.stringify(rebuilt)!==m[2]||slots.has(key)||!expected(platform).includes(key))refuse();
  slots.set(key,Object.freeze({kind:key,identity,bindingDigest:rebuilt.bindingDigest}));
 }
 if(!counts.every(k=>Object.hasOwn(tally,k))||tally.tests===0||tally.tests!==counts.slice(1).reduce((n,k)=>n+tally[k],0))refuse();
 const keys=expected(platform),missing=keys.filter(k=>!slots.has(k));
 return Object.freeze({platform,logDigest:hash(log),counts:Object.freeze(Object.fromEntries(counts.map(k=>[k,tally[k]]))),
  bindings:Object.freeze(keys.filter(k=>slots.has(k)).map(k=>slots.get(k))),
  missing:Object.freeze(missing),reportedTestsPassed:tally.pass===tally.tests,allBindingsPresent:missing.length===0});
}
export function collectFixtureCiEvidence(input){
 try{
  const x=record(input,['scope','checkoutSha','logs']);
  if(x.scope!=='synthetic-fixture'||typeof x.checkoutSha!=='string'||!/^[a-f0-9]{40}$/.test(x.checkoutSha))refuse();
  const logs=record(x.logs,Object.keys(matrices)),results={};
  for(const [name,platform] of Object.entries(matrices))results[name]=parse(logs[name],platform,x.checkoutSha);
  const mismatches=[];
  for(const [a,b] of [['combinedLinux','coreLinux'],['combinedWindows','coreWindows']]){
   for(const first of results[a].bindings){
    const second=results[b].bindings.find(v=>v.kind===first.kind);
    if(second&&JSON.stringify(first.identity)!==JSON.stringify(second.identity))mismatches.push(a+':'+first.kind);
   }
  }
  const linux=results.combinedLinux.bindings.find(v=>v.kind==='recovery');
  const windows=results.combinedWindows.bindings.find(v=>v.kind==='recovery');
  const crossPlatformRecoveryIdentity=linux&&windows?(JSON.stringify(linux.identity)===JSON.stringify(windows.identity)?'same':'different'):'missing';
  const all=Object.values(results);
  const total=Object.freeze(Object.fromEntries(counts.map(k=>[k,all.reduce((n,r)=>n+r.counts[k],0)])));
  const body={schemaVersion:1,scope:x.scope,checkoutSha:x.checkoutSha,origin:'caller-supplied-ci-log-text',
   matrices:Object.freeze(results),total,samePlatformIdentityMismatches:Object.freeze(mismatches),crossPlatformRecoveryIdentity,
   suppliedLogContractsComplete:all.every(r=>r.allBindingsPresent&&r.reportedTestsPassed)&&mismatches.length===0&&crossPlatformRecoveryIdentity==='same',
   logOriginVerified:false,checkoutAttested:false,independentCiVerification:false,nativeAttestationVerified:false,
   readerIntegrated:false,osIsolationVerified:false,operationsEnabled:false,realReadsPerformed:false,releaseAuthorized:false,
   decision:'deny-real-access'};
  return Object.freeze({...body,evidenceDigest:hash(JSON.stringify(body))});
 }catch{refuse();}
}
