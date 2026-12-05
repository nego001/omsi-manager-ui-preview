import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {startFixtureParallelBatch as start} from './omsi-parallel.mjs';
import {createFixtureBenchmarkWorkload as workload} from './omsi-benchmark.mjs';
import {runFixtureModAnalysis as run} from './omsi-admission.mjs';
const refuse=/NEGRESCO_OMSI_PARALLEL_REFUSED/;
const job=(size='small',operation='unified-analysis')=>({size,operation});
const cfg=(patch={})=>({scope:'synthetic-fixture',jobs:[job()],maxWorkers:2,timeoutMs:15000,maxResultBytes:8388608,...patch});
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const baseline={
 'small:unified-analysis':'1ee25e332906a51068b13505b509108e6f8fbc870ea80043a4a18f3945cd9a82',
 'small:revision-comparison':'bcc5c47a21158fcecc3a042e536e4611e071d903e25e68043b9a6f1cb3d1b861',
 'medium:unified-analysis':'5b08d2cbda653d5e150b9a945399fc6d0a77253887f46bf17038e8bf5224155c',
 'medium:revision-comparison':'60ade48185c58c4da733f0ed76f6b36da1d746719d8ff9f8d6db18e0aac544a8',
 'large:unified-analysis':'8eed209def0a26d755d176a5bfe6adc4aef6362c7025cabebbae72c6b61942d5',
 'large:revision-comparison':'0b5c09fe986a4f511641f6e59d7d2fc4d020c61768406cc9c164c21eb55b11bd'};
for(const [key,digest] of Object.entries(baseline))test('worker preserves prior exact wire '+key,async()=>{
 const [size,op]=key.split(':'),r=await start(cfg({jobs:[job(size,op)]})).promise;
 assert.equal(r.results[0].wireSha256,digest);assert.equal(r.results[0].reportWire,run(workload(size,op).request).reportWire);
});
test('parallel batch returns original submission order',async()=>{const jobs=[job('large'),job('small'),job('medium','revision-comparison'),job('small')],h=start(cfg({jobs,maxWorkers:2})),r=await h.promise;assert.deepEqual(r.results.map(({size,operation})=>({size,operation})),jobs);assert.deepEqual(r.results.map(x=>x.id),[1,2,3,4]);assert.equal(r.summary.peakActive,2);assert.equal(h.status().active,0);});
test('one worker processes queued jobs without overlapping',async()=>{const h=start(cfg({jobs:[job(),job(),job()],maxWorkers:1}));assert.equal(h.status().started,1);assert.equal(h.status().queued,2);const r=await h.promise;assert.equal(r.summary.peakActive,1);assert.equal(h.status().completed,3);});
test('four-worker capacity respected',async()=>{const h=start(cfg({jobs:Array.from({length:5},()=>job()),maxWorkers:4}));assert.equal(h.status().active,4);const r=await h.promise;assert.equal(r.summary.peakActive,4);assert.equal(h.status().active,0);});
test('worker count does not change individual result bytes',async()=>{const jobs=[job(),job('medium')],a=await start(cfg({jobs,maxWorkers:1})).promise,b=await start(cfg({jobs,maxWorkers:2})).promise;assert.deepEqual(a.results,b.results);});
test('cancellation terminates active jobs and never starts remaining jobs',async()=>{const h=start(cfg({jobs:Array.from({length:6},()=>job('large')),maxWorkers:2}));assert.equal(h.cancel(),true);assert.equal(h.cancel(),false);await assert.rejects(h.promise,refuse);assert.equal(h.status().state,'cancelled');assert.equal(h.status().active,0);assert.equal(h.status().started,2);assert.equal(h.status().retainedBytes,0);});
test('completed batch cannot be cancelled',async()=>{const h=start(cfg());await h.promise;assert.equal(h.cancel(),false);assert.equal(h.status().state,'completed');});
test('aggregate result budget refuses whole batch without partial results',async()=>{const h=start(cfg({jobs:[job(),job()],maxResultBytes:1}));await assert.rejects(h.promise,refuse);assert.equal(h.status().state,'refused');assert.equal(h.status().active,0);assert.equal(h.status().retainedBytes,0);});
test('exact output-byte budget admits one report and rejects two',async()=>{const n=Buffer.byteLength(run(workload('small','unified-analysis').request).reportWire);const a=await start(cfg({maxResultBytes:n})).promise;assert.equal(a.summary.reportBytes,n);const h=start(cfg({jobs:[job(),job()],maxResultBytes:n,maxWorkers:1}));await assert.rejects(h.promise,refuse);assert.equal(h.status().completed,1);assert.equal(h.status().retainedBytes,0);});
test('independent batches preserve results after cancellation of another',async()=>{const a=start(cfg({jobs:[job('large')]})),b=start(cfg());a.cancel();await assert.rejects(a.promise,refuse);assert.equal((await b.promise).results[0].wireSha256,baseline['small:unified-analysis']);});
test('worker batch digest binds exact output order and content',async()=>{const {batchDigest,...body}=await start(cfg()).promise;assert.equal(batchDigest,sha(JSON.stringify(body)));assert.equal(body.results[0].reportBytes,Buffer.byteLength(body.results[0].reportWire));});
test('mutation of submitted job after start does not change queued job',async()=>{const jobs=[job(),job('medium')],h=start(cfg({jobs,maxWorkers:1}));jobs[1].size='large';const r=await h.promise;assert.equal(r.results[1].size,'medium');});
test('invalid scope and resource policy refused synchronously',()=>{for(const patch of [{scope:'real-mod'},{maxWorkers:0},{maxWorkers:5},{timeoutMs:0},{timeoutMs:30001},{maxResultBytes:0},{maxResultBytes:8388609},{jobs:[]},{jobs:Array(17).fill(job())}])assert.throws(()=>start(cfg(patch)),refuse);});
test('arbitrary paths, worker source and nonallowlisted operations rejected',()=>{for(const j of [job('huge'),job('small','file.read'),{...job(),path:'/tmp/x'},{...job(),source:'x'}])assert.throws(()=>start(cfg({jobs:[j]})),refuse);assert.throws(()=>start(cfg({workerPath:'x'})),refuse);});
test('accessor and sparse jobs refused without invocation',()=>{let called=false;const j=job();Object.defineProperty(j,'size',{enumerable:true,get(){called=true;return 'small';}});assert.throws(()=>start(cfg({jobs:[j]})),refuse);assert.throws(()=>start(cfg({jobs:Array(1)})),refuse);assert.equal(called,false);});
test('immutable batch and status never certify native isolation or speedup',async()=>{const h=start(cfg()),r=await h.promise;for(const k of ['workerIsolationVerified','actualHeapBoundVerified','sourceAuthenticityVerified','performanceImprovementVerified','realReadsPerformed','operationsEnabled'])assert.equal(r[k],false);for(const v of [h,h.status(),r,r.results,r.results[0],r.summary])assert.ok(Object.isFrozen(v));});
