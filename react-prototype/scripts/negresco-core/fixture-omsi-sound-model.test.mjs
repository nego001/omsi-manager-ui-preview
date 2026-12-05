import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectFixtureOmsiSoundModel as inspect} from '../negresco-reader/omsi-sound-model.mjs';
const input=(s,patch={})=>({scope:'synthetic-fixture',path:'vehicle/sound/sound.cfg',bytes:Buffer.from(s),encoding:'utf-8',limits:{maxBytes:8192,maxLines:100,maxReferences:16},...patch});
const loop='[loopsound]\nmotor\\run.wav\n44100\nengine_n\n600\n0.8\n';
const shot='[sound]\ndoor.wav\n1\n';
const err=/FIXTURE_OMSI_SOUND_MODEL_REFUSED/;
test('SS08.1 projects independent loop and event parameters with positions and viewpoints',()=>{
 const r=inspect(input(loop+'[3d]\n1\n-2\n3\n40\n[dir]\n0\n1\n0\n[viewpoint]\n3\n'+shot+'[trigger]\nev_doorclose_0\n[noloop]'));
 assert.deepEqual(r.layers[0].pitch,{sampleRate:44100,variable:'engine_n',reference:600});
 assert.deepEqual(r.layers[0].position,{x:1,y:-2,z:3,range:40});
 assert.deepEqual(r.layers[0].direction,[0,1,0]);
 assert.equal(r.layers[0].path,'motor/run.wav');assert.equal(r.layers[0].volume,.8);
 assert.equal(r.layers[0].viewpoint,3);assert.equal(r.layers[1].trigger,'ev_doorclose_0');
 assert.equal(r.layers[1].noLoop,true);assert.equal(r.layers[1].position,null);
});
test('SS08.1 preserves multiple ordered volume curves without silently merging them',()=>{
 const r=inspect(input(loop+'[volcurve]\nengine_n\n[pnt]\n600\n0\n[pnt]\n1200\n1\n[volcurve]\nload\n[pnt]\n0\n0.2\n[pnt]\n1\n1'));
 assert.deepEqual(r.layers[0].curves.map(c=>[c.variable,c.points]),[['engine_n',[{x:600,y:0},{x:1200,y:1}]],['load',[{x:0,y:.2},{x:1,y:1}]]]);
});
test('SS08.1 opaque directives are reported and never interpreted as executable conditions',()=>{
 const r=inspect(input(loop+'[conditionSingle]\nengine_n\n200\n3\n[unknown]\nanything'));
 assert.equal(r.supportedSubsetComplete,false);
 assert.deepEqual(r.unsupported.map(x=>x.tag),['unknown']);assert.equal(r.layers[0].conditions[0].relation,3);
 assert.equal(r.scriptsExecuted,false);
});
test('SS08.1 rejects unsafe paths, invalid numeric values, arity and misplaced directives',()=>{
 for(const s of [loop.replace('600','0'),loop.replace('44100','44100.5'),loop.replace('0.8','NaN'),loop.replace('motor\\run.wav','../run.wav'),shot+'[3d]\n1\n2\n3',shot+'[viewpoint]\n8',shot+'[pnt]\n0\n1','[3d]\n1\n2\n3\n4\n'+shot,shot+'[trigger]\na\n[trigger]\nb',shot+'[volcurve]\na',shot+'[volcurve]\na\n[pnt]\n1\n0\n[pnt]\n1\n1'])assert.throws(()=>inspect(input(s)),err);
});
test('SS08.1 is deterministic, deeply immutable and synthetic-only',()=>{
 const x=input(loop+'[volcurve]\na\n[pnt]\n0\n1'),r=inspect(x);
 assert.deepEqual(inspect(x),r);
 for(const o of [r,r.layers,r.layers[0],r.layers[0].pitch,r.layers[0].curves,r.layers[0].curves[0],r.layers[0].curves[0].points,r.layers[0].curves[0].points[0],r.unsupported])assert.ok(Object.isFrozen(o));
 for(const k of ['realReadsPerformed','dependenciesResolved','scriptsExecuted','audioPlayed','simulatorCompatibilityVerified','operationsEnabled'])assert.equal(r[k],false);
 assert.throws(()=>inspect({...x,scope:'real-mod'}),err);
 assert.throws(()=>inspect({...x,limits:{...x.limits,maxReferences:0}}),err);
});
