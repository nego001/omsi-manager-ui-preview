import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {consolidateFixtureSecurityEvidence as consolidate} from './runtime-security-evidence.mjs';
import {createFixtureProcessSupervisor as create} from './runtime-fixture-supervisor.mjs';
const refuse=/CORE_SECURITY_EVIDENCE_REFUSED/;
const empty=()=>({scope:'synthetic-fixture',nativeReads:null,memory:null,cpu:null,lifecycle:null,permissions:null,recovery:null});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const absent=(...kinds)=>({scope:'synthetic-fixture',...Object.fromEntries(kinds.map(k=>[k,null]))});
test('central evidence preserves all missing domains and never authorizes real operations',()=>{
 const r=consolidate(empty());
 assert.deepEqual(r.missingDomains,['nativeReads','memory','cpu','lifecycle','permissions','recovery']);
 assert.deepEqual(r.incompleteDomains,[]);assert.deepEqual(r.summaries,[]);
 assert.equal(r.fixtureContractsComplete,false);assert.equal(r.decision,'deny-real-access');
 for(const k of ['supervisorIntegrationVerified','checkoutAttested','nativeAttestationVerified','independentCiVerification','windowsNetworkEnforcementVerified','stableCpuEnforcementVerified','osIsolationVerified','readerIntegrated','realReadsPerformed','operationsEnabled','releaseAuthorized'])assert.equal(r[k],false);
 const {evidenceDigest,...body}=r;assert.equal(evidenceDigest,hash(body));
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.summaries)&&Object.isFrozen(r.missingDomains)&&Object.isFrozen(r.incompleteDomains));
});
test('central evidence propagates missing individual observations instead of approving incomplete controllers',()=>{
 const input={...empty(),
 memory:absent('linuxAddress','linuxCgroup','windowsProcess','windowsLifecycle','windowsDescendant','windowsAggregate'),
 cpu:absent('linuxCpuTime','windowsCpuTime','windowsCpuRateConfig','windowsCpuRateLoad'),
 lifecycle:absent('linuxParentDeath','windowsJobTree'),
 permissions:absent('linuxSocketRestriction','windowsAppContainerNetwork','linuxLandlockFilesystem','windowsAppContainerFilesystem','linuxInheritedResources','linuxDescriptorHygiene','windowsHandleAllowlist')};
 const r=consolidate(input);
 assert.deepEqual(r.missingDomains,['nativeReads','recovery']);
 assert.deepEqual(r.incompleteDomains,['memory','cpu','lifecycle','permissions']);
 assert.ok(r.summaries.every(s=>s.contractValidated&&!s.fixtureDomainComplete&&Object.isFrozen(s)&&Object.isFrozen(s.missingOrBlocked)));
 assert.ok(r.summaries.find(s=>s.domain==='permissions').missingOrBlocked.includes('windowsAppContainerNetwork'));
 assert.ok(r.summaries.find(s=>s.domain==='cpu').missingOrBlocked.includes('windowsCpuRateLoad'));
 assert.deepEqual(consolidate(input),r);
});
test('central evidence revalidates actual recovery snapshot and distinguishes missing recovery exercise',async()=>{
 const s=create(),input=empty();
 input.recovery=s.diagnostics();
 const initial=consolidate(input);
 assert.deepEqual(initial.summaries[0].missingOrBlocked,['no-terminal-jobs','no-recovery-after-technical-failure']);
 const p=s.analyze({scope:'synthetic-fixture',scenario:'clean-reference'});
 assert.throws(()=>consolidate({...input,recovery:s.diagnostics()}),refuse);
 assert.equal((await p).state,'fixture-worker-report');
 const r=consolidate({...input,recovery:s.diagnostics()});
 assert.deepEqual(r.summaries[0].missingOrBlocked,['no-recovery-after-technical-failure']);
 assert.notEqual(r.evidenceDigest,initial.evidenceDigest);
 s.dispose();
});
test('central evidence rejects forged aggregate flags, invalid reports, unknown fields and accessors',()=>{
 for(const x of [{...empty(),scope:'real-mod'},{...empty(),operationsEnabled:true},{...empty(),cpu:{fixtureContractsComplete:true}},{...empty(),recovery:{contractValidated:true}},{...empty(),nativeReads:{}},{...empty(),permissions:undefined}]){
  assert.throws(()=>consolidate(x),refuse);
 }
 const x=empty();delete x.memory;assert.throws(()=>consolidate(x),refuse);
 let invoked=false;const getter=empty();Object.defineProperty(getter,'cpu',{enumerable:true,get(){invoked=true;return null;}});
 assert.throws(()=>consolidate(getter),refuse);assert.equal(invoked,false);
});
