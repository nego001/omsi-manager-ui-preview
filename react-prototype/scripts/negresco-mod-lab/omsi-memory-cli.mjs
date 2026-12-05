import {runFixtureMemoryLab} from './omsi-memory.mjs';
const [size,mode]=process.argv.slice(2);
if(process.argv.length!==4)throw Error('expected size and mode');
const r=runFixtureMemoryLab({scope:'synthetic-fixture',size,mode,iterations:5,maxRetainedBytes:16777216,revision:process.env.GITHUB_SHA??null});
process.stdout.write(JSON.stringify(r,null,2)+'\n');
