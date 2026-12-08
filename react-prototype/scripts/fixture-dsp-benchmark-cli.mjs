import {benchmarkFixtureDsp} from './negresco-reader/fixture-dsp-benchmark.mjs';
const frames=process.argv.length===2?16384:Number(process.argv[2]);
const iterations=process.argv.length<4?5:Number(process.argv[3]);
if(process.argv.length>4)throw Error('USAGE: node scripts/fixture-dsp-benchmark-cli.mjs [4096|16384|32768] [3..9]');
console.log(JSON.stringify(benchmarkFixtureDsp({scope:'synthetic-fixture',frames,iterations}),null,2));
