import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFixtureOmsiCorpus} from '../fixture-omsi-corpus.mjs';
import {createHash} from 'node:crypto';
test('corpus preview distinguishes shared missing mesh, variant-specific missing sound and matched unreadable sound',()=>{
 const r=buildFixtureOmsiCorpus();
 assert.equal(r.files,8);assert.equal(r.categoryCandidate,'vehicle');assert.equal(r.variants.length,2);
 assert.deepEqual(r.references.find(e=>e.reference==='body.o3d').variants,['a.bus','b.bus']);
 assert.deepEqual(r.references.find(e=>e.reference==='other.wav').variants,['b.bus']);
 assert.deepEqual(r.unreadable,[{path:'Sound/engine.wav',variants:['a.bus']}]);
 assert.equal(r.references.some(e=>e.reference==='engine.wav'),false);
 assert.equal(r.unreachedFiles,1);assert.equal(r.sharedFiles,2);
 for(const key of ['realReadsPerformed','compatibilityVerified','scriptsExecuted','operationsEnabled'])assert.equal(r[key],false);
 const {projectionDigest,...body}=r;assert.equal(projectionDigest,createHash('sha256').update(JSON.stringify(body),'utf8').digest('hex'));
 assert.deepEqual(buildFixtureOmsiCorpus(),r);
});
