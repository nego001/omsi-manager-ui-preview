import test from 'node:test';
import assert from 'node:assert/strict';
import {auditFixtureOmsiSound as audit} from '../negresco-reader/omsi-sound-audit.mjs';
function wav(rate=44100,channels=1){const bytes=channels*2,b=Buffer.alloc(44+bytes);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*bytes,28);b.writeUInt16LE(bytes,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(bytes,40);return b;}
const root='vehicle/sound/sound.cfg',dir='vehicle/sound/';
const loop='[loopsound]\nengine.wav\n44100\nrpm\n1200\n0.8\n';
const file=(name,bytes)=>({path:dir+name,bytes});
const input=(config=loop,files=[file('engine.wav',wav())])=>({scope:'synthetic-fixture',root,files:[{path:root,bytes:Buffer.from(config)},...files],encoding:'utf-8',limits:{maxBytes:8192,maxEntries:16,maxReferences:16,maxReportBytes:32768}});
const manifest={variables:['rpm'],triggers:[]};
test('SS08.5 clean subset reports source evidence and WAV metadata but not compatibility',()=>{
 const r=audit(input(),manifest);assert.equal(r.verdict,'no-findings-in-subset');assert.equal(r.errors,0);assert.equal(r.warnings,0);
 assert.equal(r.layers[0].sampleRate,44100);assert.equal(r.layers[0].channels,1);assert.equal(r.sourceEvidence.length,2);
 assert.equal(r.simulatorCompatibilityVerified,false);assert.equal(r.manifestCompleteVerified,false);
});
test('SS08.5 missing, case mismatch and corrupt payload remain distinct blockers',()=>{
 for(const [files,code] of [[[],'MISSING_REFERENCE'],[[file('Engine.wav',wav())],'CASE_MISMATCH'],[[file('engine.wav',Buffer.alloc(12))],'UNREADABLE_SUBSET']]){
  const r=audit(input(loop,files),manifest);assert.equal(r.verdict,'blocked');assert.ok(r.issues.some(i=>i.code===code));assert.equal(r.layers[0].sampleRate,null);
 }
});
test('SS08.5 semantic refusal does not erase dependency evidence',()=>{
 const r=audit(input(loop.replace('0.8','NaN')),manifest);assert.equal(r.verdict,'blocked');assert.ok(r.issues.some(i=>i.code==='CONFIG_SEMANTIC_SUBSET_REFUSED'));assert.equal(r.sourceEvidence.length,2);
});
test('SS08.5 reviews rate mismatch, stereo spatial source and missing symbols',()=>{
 const config=loop+'[3d]\n0\n0\n0\n20\n[conditionBool]\nready\n1\n[trigger]\nstart\n';
 const r=audit(input(config,[file('engine.wav',wav(48000,2))]),manifest);
 assert.equal(r.verdict,'review');assert.equal(r.errors,0);
 for(const code of ['CONFIG_RATE_DIFFERS_FROM_WAV','SPATIAL_NON_MONO_REVIEW','VARIABLE_NOT_IN_MANIFEST','TRIGGER_NOT_IN_MANIFEST','TRIGGER_CONDITION_REVIEW'])assert.ok(r.issues.some(i=>i.code===code),code);
});
test('SS08.5 reports unsupported directives, zero gain and unused declarations without deleting files',()=>{
 const r=audit(input(loop.replace('0.8','0')+'[unknown]\n1\n',[file('engine.wav',wav()),file('spare.wav',wav())]),{variables:['rpm','unused'],triggers:['unused_event']});
 assert.deepEqual(r.unusedWavFiles,[dir+'spare.wav']);assert.deepEqual(r.unusedDeclaredVariables,['unused']);assert.deepEqual(r.unusedDeclaredTriggers,['unused_event']);
 assert.ok(r.issues.some(i=>i.code==='STATIC_ZERO_GAIN'));assert.ok(r.issues.some(i=>i.code==='UNSUPPORTED_DIRECTIVE'));
});
test('SS08.5 deterministic immutable report and bounded manifest validation',()=>{
 const x=input(),r=audit(x,manifest);assert.deepEqual(audit({...x,files:[...x.files].reverse()},manifest),r);
 for(const o of [r,r.layers,r.layers[0],r.layers[0].variables,r.issues,r.sourceEvidence])assert.ok(Object.isFrozen(o));
 let called=false;const trap={get variables(){called=true;return [];},triggers:[]};
 for(const m of [trap,{variables:['rpm','rpm'],triggers:[]},{variables:['bad name'],triggers:[]},null])assert.throws(()=>audit(x,m),/FIXTURE_OMSI_SOUND_AUDIT_REFUSED/);
 assert.equal(called,false);
 assert.throws(()=>audit({...x,scope:'real-mod'},manifest),/FIXTURE_OMSI_SOUND_AUDIT_REFUSED/);
 assert.throws(()=>audit({...x,limits:{...x.limits,maxReportBytes:16}},manifest),/FIXTURE_OMSI_SOUND_AUDIT_REFUSED/);
 for(const k of ['realReadsPerformed','scriptsExecuted','audioPlayed','operationsEnabled'])assert.equal(r[k],false);
});
