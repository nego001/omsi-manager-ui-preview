import {compareFixtureParallelPerformance} from './omsi-parallel-benchmark.mjs';
const r=await compareFixtureParallelPerformance(3,process.env.GITHUB_SHA??null);
process.stdout.write(JSON.stringify(r,null,2)+'\n');
