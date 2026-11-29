// Compare sequential and worker execution of the same fixed batch, including startup.
import {createHash} from 'node:crypto';
import {createFixtureBenchmarkWorkload,summarizeFixtureBenchmarkSamples} from './omsi-benchmark.mjs';
import {runFixtureModAnalysis} from './omsi-admission.mjs';
import {startFixtureParallelBatch} from './omsi-parallel.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_PARALLEL_BENCHMARK_REFUSED');};
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const jobs=Object.freeze(['small','medium','large'].flatMap(size=>['unified-analysis','revision-comparison'].map(operation=>Object.freeze({size,operation}))));
export async function compareFixtureParallelPerformance(iterations,revision=null){
 if(!Number.isSafeInteger(iterations)||iterations<1||iterations>5||!(revision===null||(typeof revision==='string'&&/^[a-f0-9]{40}$/.test(revision))))refuse();
 const expected=jobs.map(j=>runFixtureModAnalysis(createFixtureBenchmarkWorkload(j.size,j.operation).request).wireSha256);
 const modes=[0,1,2,4],results=new Map(modes.map(n=>[n,[]]));
 async function sample(n){
  const start=process.hrtime.bigint();
  const hashes=n===0?jobs.map(j=>runFixtureModAnalysis(createFixtureBenchmarkWorkload(j.size,j.operation).request).wireSha256):
   (await startFixtureParallelBatch({scope:'synthetic-fixture',jobs:[...jobs],maxWorkers:n,timeoutMs:30000,maxResultBytes:8388608}).promise).results.map(r=>r.wireSha256);
  const elapsedNs=Number(process.hrtime.bigint()-start);
  if(!Number.isSafeInteger(elapsedNs)||elapsedNs<0||JSON.stringify(hashes)!==JSON.stringify(expected))refuse();
  return elapsedNs;
 }
 for(const n of modes)await sample(n);
 for(let i=0;i<iterations;i++)for(const n of (i%2?[...modes].reverse():modes))results.get(n).push(await sample(n));
 const body={schema:'negresco.omsi-parallel-benchmark-fixture.v1',scope:'synthetic-fixture',revision,
  environment:{platform:process.platform,arch:process.arch,node:process.version},iterations,jobs,expectedWireHashes:Object.freeze(expected),
  modes:Object.freeze(modes.map(n=>Object.freeze({workers:n,samplesNs:Object.freeze(results.get(n)),elapsedNs:summarizeFixtureBenchmarkSamples(results.get(n))}))),
  includesWorkerStartup:true,outputEquivalenceVerified:true,performanceImprovementVerified:false,nativeIsolationVerified:false,operationsEnabled:false};
 Object.freeze(body.environment);return Object.freeze({...body,benchmarkDigest:digest(body)});
}
