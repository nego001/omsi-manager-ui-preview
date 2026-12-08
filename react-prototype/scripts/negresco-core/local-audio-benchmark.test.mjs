import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
test('R05.2 isolated benchmark produces measured metrics and unchanged inputs for all four workloads',()=>{
 const file=fileURLToPath(new URL('../local-audio-benchmark.mjs',import.meta.url)),p=spawnSync(process.execPath,[file,'--quick'],{encoding:'utf8',timeout:60000});
 assert.equal(p.status,0,p.stderr);const r=JSON.parse(p.stdout);assert.equal(r.scope,'generated-stress-fixtures');assert.deepEqual(r.results.map(x=>x.case),['rack','mix','spectrum','waveform']);
 for(const x of r.results){assert.ok(Number.isFinite(x.elapsedMs)&&x.elapsedMs>=0);assert.ok(x.maxRssKiB>0);assert.ok(x.memoryAfter.rss>0);assert.equal(x.sourceUnchanged,true);assert.match(x.digest,/^[a-f0-9]{64}$/);}
 assert.equal(r.uiResponsivenessMeasured,false);
});
