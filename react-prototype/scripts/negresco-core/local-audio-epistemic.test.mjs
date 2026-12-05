import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildLocalComparison} from '../../src/local-comparison-workspace.mjs';
import {inspectComparisonEvidence} from '../../src/local-audio-epistemic.mjs';
import {createComparisonFixture} from '../sound-comparison-fixture.mjs';
const sha=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
const context=(comparison,route='comparison')=>({route,guide:null,desktop:false,wavLoaded:false,comparison});
test('AI07.02 exact input identity independently hashes all three selected files and settings',async()=>{
 const input=createComparisonFixture(2,1),r=await buildLocalComparison(input),i=r.inputIdentity;
 assert.equal(i.wavSha256,sha(input.wav));assert.equal(i.sessionSha256,sha(input.session));assert.equal(i.cfgSha256,sha(input.cfg));assert.equal(i.bus,input.bus);assert.equal(i.encoding,input.encoding);
 assert.equal(r.revisionId,sha(new TextEncoder().encode(JSON.stringify(i))));assert.ok(Object.isFrozen(i));
});
test('AI07.02 identity changes with CFG bytes, session bytes, BUS or encoding; unchanged inputs reproducible',async()=>{
 const input=createComparisonFixture(2,1),original=await buildLocalComparison(input);
 const cfg=new TextEncoder().encode(new TextDecoder().decode(input.cfg)+'\n').buffer;
 const session=new TextEncoder().encode(new TextDecoder().decode(input.session)+' ').buffer;
 const revisions=await Promise.all([buildLocalComparison({...input,cfg}),buildLocalComparison({...input,session}),buildLocalComparison({...input,bus:'other.bus'}),buildLocalComparison({...input,encoding:'windows-1252'})]);
 assert.equal(new Set([original.revisionId,...revisions.map(x=>x.revisionId)]).size,5);
 assert.equal((await buildLocalComparison(input)).revisionId,original.revisionId);
});
test('AI07.02 epistemic projection separates measurements, declarations and unproved claims',async()=>{
 const r=await buildLocalComparison(createComparisonFixture(2,1)),s=inspectComparisonEvidence(context(r));
 assert.equal(s.state,'current');assert.equal(s.revisionId,r.revisionId);assert.equal(s.physicalOriginVerified,false);assert.equal(s.automaticAction,false);
 assert.deepEqual(s.records.map(x=>x.kind),['measurement','verification','declaration','measurement','hypothesis','observation']);
 assert.equal(s.records.find(x=>x.id==='causality').data,null);assert.equal(s.records.find(x=>x.id==='capture-declaration').data.sessionAuthenticated,false);
});
test('AI07.02 absent, off-route or inconsistent identity does not retain evidence',async()=>{
 const r=await buildLocalComparison(createComparisonFixture(2,1));
 for(const c of [context(null),context(r,'home'),context({...r,revisionId:'invalid'}),context({...r,inputIdentity:{...r.inputIdentity,bus:'other.bus'}}),context({...r,wavMatchesDeclaredHash:false})]){
  const s=inspectComparisonEvidence(c);assert.equal(s.state,'unavailable');assert.equal(s.revisionId,null);assert.deepEqual(s.records,[]);
 }
});
