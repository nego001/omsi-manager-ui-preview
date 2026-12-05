import {compareFixtureStrategies} from './omsi-strategy.mjs';
const r=compareFixtureStrategies({scope:'synthetic-fixture',sizes:['small','medium','large'],patterns:['repeat','script-edit','asset-edit'],iterations:3,maxRetainedBytes:16777216,minGainBps:1000,revision:process.env.GITHUB_SHA??null});
process.stdout.write(JSON.stringify(r,null,2)+'\n');
