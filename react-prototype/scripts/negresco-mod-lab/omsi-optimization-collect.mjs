import {runFixtureBenchmarks} from './omsi-benchmark.mjs';
import {compareFixtureStrategies} from './omsi-strategy.mjs';
import {compareFixtureParallelPerformance} from './omsi-parallel-benchmark.mjs';
import {stressFixtureCaches,stressFixtureMembership,stressFixtureWorkers} from './omsi-stress.mjs';
import {readFileSync} from 'node:fs';
import {validateFixtureOptimizationEvidence} from './omsi-optimization-closure.mjs';
const revision=process.env.GITHUB_SHA;
const scope='synthetic-fixture',sizes=['small','medium','large'],patterns=['repeat','script-edit','asset-edit'];
const baseline=runFixtureBenchmarks({scope,sizes,operations:['unified-analysis','revision-comparison'],iterations:5,warmups:2,revision});
const strategy=compareFixtureStrategies({scope,sizes,patterns,iterations:3,maxRetainedBytes:16777216,minGainBps:1000,revision});
const parallel=await compareFixtureParallelPerformance(3,revision);
const memory=sizes.flatMap(size=>['uncached','receipt-cache','incremental-assets'].map(mode=>JSON.parse(readFileSync('memory-evidence/'+size+'-'+mode+'.json','utf8'))));
const stress={cache:stressFixtureCaches({scope,seed:20261129,steps:128,maxEntries:3,maxRetainedBytes:262144}),
 membership:stressFixtureMembership({scope,seed:20261129,roots:32,rows:24576}),
 workers:await stressFixtureWorkers({scope,cancellations:4,maxWorkers:4})};
const bundle={platform:process.platform,baseline,strategy,parallel,memory,stress};
validateFixtureOptimizationEvidence(bundle,revision);
process.stdout.write(JSON.stringify(bundle)+'\n');
