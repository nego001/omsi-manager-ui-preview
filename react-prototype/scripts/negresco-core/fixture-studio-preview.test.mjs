import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildFixtureStudioPreview} from '../fixture-studio-preview.mjs';
test('studio resource corpus projects actual static metrics and preserves unknown and duplicate states',()=>{
 const r=buildFixtureStudioPreview(),asset=path=>r.assets.find(a=>a.path===path);
 assert.equal(r.summary.assets,5);assert.equal(r.summary.parsed,4);assert.equal(r.summary.unreadable,1);
 assert.equal(asset('Model/body.o3d').metrics.geometryBufferEstimateBytes,38);
 assert.equal(asset('Texture/body.dds').metrics.rgba8EstimateBytes,64);assert.equal(asset('Texture/body.dds').metrics.width,4);
 assert.equal(asset('Sound/engine.wav').metrics.channels,2);assert.equal(asset('Sound/engine.wav').metrics.sampleRate,44100);
 assert.equal(asset('Sound/broken.wav').metrics,null);assert.equal(asset('Texture/copy.dds').reachability,'not-reached');
 assert.equal(r.duplicates.length,1);assert.equal(r.duplicates[0].repeatedContentBytes,136);assert.equal(r.duplicates[0].safeToDeleteVerified,false);
 for(const k of ['runtimeMemoryVerified','compatibilityVerified','realReadsPerformed','operationsEnabled','sourceAuthenticityVerified'])assert.equal(r[k],false);
 const {projectionDigest,...body}=r;assert.equal(projectionDigest,createHash('sha256').update(JSON.stringify(body),'utf8').digest('hex'));
 assert.deepEqual(buildFixtureStudioPreview(),r);assert.ok(Object.isFrozen(r.assets[0]));
});
