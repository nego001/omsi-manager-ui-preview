import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prepareFixtureOmsiExport as plan,revalidateFixtureOmsiExport as verify} from '../negresco-reader/omsi-sound-export.mjs';
const root='vehicle/sound/sound.cfg',config='[loopsound]\nengine.wav\n44100\nrpm\n1200\n0.8\n',candidate=()=>Buffer.from(config.replace('0.8','0.6')),manifest={variables:['rpm'],triggers:[]};
function wav(){const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(44100,24);b.writeUInt32LE(88200,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);return b;}
const input=()=>({scope:'synthetic-fixture',root,files:[{path:root,bytes:Buffer.from(config)},{path:'vehicle/sound/engine.wav',bytes:wav()}],encoding:'utf-8',limits:{maxBytes:8192,maxEntries:16,maxReferences:16,maxReportBytes:32768}});
const hash=b=>createHash('sha256').update(b).digest('hex');
test('SS08.6 clean changed candidate binds original, candidate and unchanged dependencies',()=>{
 const x=input(),c=candidate(),r=plan(x,c,manifest);
 assert.equal(r.status,'synthetic-plan-ready');assert.equal(r.originalSha256,hash(x.files[0].bytes));assert.equal(r.candidateSha256,hash(c));
 assert.equal(r.unchangedDependencies[0].sha256,hash(x.files[1].bytes));assert.equal(r.rollback.restoreSha256,r.originalSha256);assert.equal(r.rollback.requiredCurrentSha256,r.candidateSha256);
 assert.equal(r.steps.length,7);assert.equal(x.files[0].bytes.toString(),config);assert.equal(c.toString(),config.replace('0.8','0.6'));
});
test('SS08.6 missing references and review findings block staging plans',()=>{
 for(const c of [Buffer.from(config.replace('engine.wav','missing.wav')),Buffer.from(config.replace('rpm','unknown')),Buffer.from(config.replace('0.8','NaN'))]){
  const r=plan(input(),c,manifest);assert.equal(r.status,'blocked-by-audit');assert.equal(r.rollback,null);assert.deepEqual(r.steps,[]);
 }
});
test('SS08.6 identical candidate produces no-change instead of a backup or commit',()=>{
 const r=plan(input(),Buffer.from(config),manifest);assert.equal(r.status,'no-change');assert.equal(r.rollback,null);assert.deepEqual(r.steps,[]);
});
test('SS08.6 detects original, dependency, candidate and manifest drift by reevaluation',()=>{
 const x=input(),c=candidate(),r=plan(x,c,manifest);
 assert.equal(verify(x,c,manifest,r.planDigest).matches,true);
 const changed=input();changed.files[0].bytes=Buffer.from(config.replace('0.8','0.9'));
 assert.equal(verify(changed,c,manifest,r.planDigest).matches,false);
 const asset=input();asset.files[1].bytes[44]=1;
 assert.equal(verify(asset,c,manifest,r.planDigest).matches,false);
 assert.equal(verify(x,Buffer.from(config.replace('0.8','0.5')),manifest,r.planDigest).matches,false);
 assert.equal(verify(x,c,{variables:[],triggers:[]},r.planDigest).matches,false);
});
test('SS08.6 deterministic immutable report refuses real scope and oversized or invalid candidates',()=>{
 const x=input(),c=candidate(),r=plan(x,c,manifest);
 assert.deepEqual(plan({...x,files:[...x.files].reverse()},c,manifest),r);
 for(const o of [r,r.steps,r.rollback,r.unchangedDependencies,r.issues])assert.ok(Object.isFrozen(o));
 for(const k of ['backupCreated','stagedFileCreated','rollbackExecuted','realWritesPerformed','simulatorCompatibilityVerified','exportAuthorized','operationsEnabled'])assert.equal(r[k],false);
 for(const b of ['',Buffer.alloc(0),Buffer.alloc(1048577)])assert.throws(()=>plan(x,b,manifest),/FIXTURE_OMSI_EXPORT_PLAN_REFUSED/);
 assert.throws(()=>plan({...x,scope:'real-mod'},c,manifest),/FIXTURE_OMSI_EXPORT_PLAN_REFUSED/);
 assert.throws(()=>verify(x,c,manifest,'invalid'),/FIXTURE_OMSI_EXPORT_PLAN_REFUSED/);
});
