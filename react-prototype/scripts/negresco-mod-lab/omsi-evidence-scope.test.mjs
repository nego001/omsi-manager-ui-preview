import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {withFixtureEvidenceScope,scopedInventory,scopedDependencies,scopedCrossScripts} from './omsi-evidence-scope.mjs';
import {profileFixtureOmsiUnified,analyzeFixtureOmsiUnified} from './omsi-unified.mjs';
import {profileFixtureOmsiRevisions} from './omsi-revision.mjs';
import {createFixtureBenchmarkWorkload as workload} from './omsi-benchmark.mjs';
import {runFixtureModAnalysis} from './omsi-admission.mjs';
const baseline={
 'small:unified-analysis':'1ee25e332906a51068b13505b509108e6f8fbc870ea80043a4a18f3945cd9a82',
 'small:revision-comparison':'bcc5c47a21158fcecc3a042e536e4611e071d903e25e68043b9a6f1cb3d1b861',
 'medium:unified-analysis':'5b08d2cbda653d5e150b9a945399fc6d0a77253887f46bf17038e8bf5224155c',
 'medium:revision-comparison':'60ade48185c58c4da733f0ed76f6b36da1d746719d8ff9f8d6db18e0aac544a8',
 'large:unified-analysis':'8eed209def0a26d755d176a5bfe6adc4aef6362c7025cabebbae72c6b61942d5',
 'large:revision-comparison':'0b5c09fe986a4f511641f6e59d7d2fc4d020c61768406cc9c164c21eb55b11bd'};
const uni=()=>workload('small','unified-analysis').request.input;
const rev=()=>workload('small','revision-comparison').request.input;
const inv=(bytes='x',maxReportBytes=262144)=>({scope:'synthetic-fixture',entries:[{path:'a.txt',kind:'file',bytes:Buffer.from(bytes)}],maxReportBytes});
const dep=()=>{const x=uni();return {scope:x.scope,packagePath:x.packagePath,files:x.files,encoding:x.encoding,textureRoots:x.textureRoots,limits:{maxReferences:4096,maxReportBytes:2097152}};};
for(const [key,expected] of Object.entries(baseline))test('baseline exact output '+key,()=>{const [size,op]=key.split(':');assert.equal(runFixtureModAnalysis(workload(size,op).request).wireSha256,expected);});
test('unified graph computed once despite repeated consumption',()=>{const r=profileFixtureOmsiUnified(uni());assert.equal(r.stats.dependencies.computations,1);assert.equal(r.stats.dependencies.hits,4);});
test('unified inventory and scripts each computed once',()=>{const r=profileFixtureOmsiUnified(uni());assert.equal(r.stats.inventory.computations,1);assert.equal(r.stats.inventory.hits,2);assert.equal(r.stats.scripts.computations,1);assert.equal(r.stats.scripts.hits,1);assert.equal(r.retainedEntries,3);});
test('revision computes independently for changed snapshots',()=>{const r=profileFixtureOmsiRevisions(rev());for(const k of ['inventory','dependencies','scripts'])assert.equal(r.stats[k].computations,2);assert.equal(r.retainedEntries,6);});
test('identical revisions reuse evidence across the same transaction',()=>{const x=rev();x.after=x.before.map(f=>({...f,bytes:Buffer.from(f.bytes)}));const r=profileFixtureOmsiRevisions(x);for(const k of ['inventory','dependencies','scripts'])assert.equal(r.stats[k].computations,1);assert.equal(r.value.summary.changes,0);});
test('no cache survives separate public analysis calls',()=>{const a=profileFixtureOmsiUnified(uni()),b=profileFixtureOmsiUnified(uni());assert.deepEqual(a.stats,b.stats);assert.notEqual(a.value.sections.inventory,b.value.sections.inventory);assert.deepEqual(a.value,b.value);});
test('ordinary public analyzer returns original report shape',()=>{const x=uni();assert.deepEqual(analyzeFixtureOmsiUnified(x),profileFixtureOmsiUnified(x).value);assert.equal(analyzeFixtureOmsiUnified(x).stats,undefined);});
test('identical independent buffers hit within one scope',()=>{const r=withFixtureEvidenceScope(()=>[scopedInventory(inv()),scopedInventory(inv())]);assert.equal(r.value[0],r.value[1]);assert.equal(r.stats.inventory.hits,1);});
test('changed bytes and changed report policy cannot hit stale entry',()=>{const r=withFixtureEvidenceScope(()=>[scopedInventory(inv('x')),scopedInventory(inv('y')),scopedInventory(inv('x',524288))]);assert.equal(r.stats.inventory.computations,3);assert.notEqual(r.value[0].inventoryDigest,r.value[1].inventoryDigest);});
test('different cfg classification cannot reuse prior graph',()=>{const a=dep(),b=dep();b.files.find(f=>f.path.endsWith('/a.cfg')).cfgKind='model';const r=withFixtureEvidenceScope(()=>[scopedDependencies(a),scopedDependencies(b)]);assert.equal(r.stats.dependencies.computations,2);assert.notEqual(r.value[0].analysisDigest,r.value[1].analysisDigest);});
test('failed derivations never enter cache',()=>{const r=withFixtureEvidenceScope(()=>{for(let i=0;i<2;i++)assert.throws(()=>scopedInventory(inv('x',1)));return scopedInventory(inv());});assert.equal(r.stats.inventory.computations,3);assert.equal(r.retainedEntries,1);});
test('scope capacity bounded even with many distinct successful calls',()=>{const r=withFixtureEvidenceScope(()=>{for(let i=0;i<20;i++)scopedInventory(inv(String(i)));return true;});assert.equal(r.retainedEntries,16);assert.equal(r.stats.inventory.computations,20);});
test('nested scope is independent and restores outer scope',()=>{const r=withFixtureEvidenceScope(()=>{const a=scopedInventory(inv());const inner=withFixtureEvidenceScope(()=>scopedInventory(inv()));assert.notEqual(a,inner.value);assert.equal(a,scopedInventory(inv()));return inner.stats;});assert.equal(r.stats.inventory.hits,1);assert.equal(r.value.inventory.computations,1);});
test('exception restores scope and clears retained state',()=>{assert.throws(()=>withFixtureEvidenceScope(()=>{scopedInventory(inv());throw Error('stop');}));const r=withFixtureEvidenceScope(()=>scopedInventory(inv()));assert.equal(r.stats.inventory.computations,1);assert.equal(r.stats.inventory.hits,0);});
test('getter and extra field cannot bypass validation via cache',()=>{let called=false;const r=withFixtureEvidenceScope(()=>{scopedInventory(inv());const bad=inv();Object.defineProperty(bad,'entries',{enumerable:true,get(){called=true;return [];}});assert.throws(()=>scopedInventory(bad));assert.throws(()=>scopedInventory({...inv(),operationsEnabled:true}));return true;});assert.equal(called,false);assert.equal(r.stats.inventory.bypasses,2);});
test('profile stats immutable and no authority added',()=>{const r=profileFixtureOmsiUnified(uni());assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.stats.inventory));assert.equal(r.value.operationsEnabled,false);assert.equal(r.value.realReadsPerformed,false);assert.equal(r.value.analysisDigest,createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(r.value).filter(([k])=>k!=='analysisDigest')))).digest('hex'));});
