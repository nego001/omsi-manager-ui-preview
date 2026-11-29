import {runFixtureBenchmarks} from './omsi-benchmark.mjs';
const report=runFixtureBenchmarks({scope:'synthetic-fixture',sizes:['small','medium','large'],operations:['unified-analysis','revision-comparison'],iterations:5,warmups:2,revision:process.env.GITHUB_SHA??null});
process.stdout.write(JSON.stringify(report,null,2)+'\n');
