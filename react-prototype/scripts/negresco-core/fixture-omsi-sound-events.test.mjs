import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateFixtureOmsiEvents as sim} from '../negresco-reader/omsi-sound-events.mjs';
import {inspectFixtureOmsiSoundModel as parse} from '../negresco-reader/omsi-sound-model.mjs';
const sound='[sound]\nengine.wav\n1\n';
const c=(tag,v,n,r)=>'['+tag+']\n'+v+'\n'+n+'\n'+(r===undefined?'':r+'\n');
const input=s=>({scope:'synthetic-fixture',path:'sound.cfg',bytes:Buffer.from(s),encoding:'utf-8',limits:{maxBytes:8192,maxLines:100,maxReferences:16}});
const frame=(timeMs,variables={},triggers=[])=>({timeMs,variables,triggers});
const intents=r=>r.frames.map(f=>f.layers[0].intent);
test('SS08.3 handles all six documented relation codes',()=>{
 const expected=[true,false,false,true,false,true];
 for(let r=0;r<6;r++)assert.equal(sim(input(sound+c('conditionSingle','rpm',200,r)),[frame(0,{rpm:300})]).frames[0].layers[0].condition,expected[r]);
});
test('SS08.3 continuous sound requires all conditions and emits transition intents',()=>{
 const x=input(sound+c('conditionSingle','rpm',200,3)+c('conditionBool','enabled',1));
 assert.deepEqual(intents(sim(x,[frame(0,{rpm:0,enabled:1}),frame(1,{rpm:400,enabled:1}),frame(2,{rpm:900,enabled:1}),frame(3,{rpm:900,enabled:0})])),['none','start-loop','continue-loop','stop-loop']);
});
test('SS08.3 noloop fires only on a new true condition',()=>{
 const x=input(sound+c('conditionInt','gear',2,1)+'[noloop]\n');
 assert.deepEqual(intents(sim(x,[frame(0,{gear:1}),frame(1,{gear:2}),frame(2,{gear:2}),frame(3,{gear:1}),frame(4,{gear:2})])),['none','start-once','none','none','start-once']);
});
test('SS08.3 explicit triggers ignore conditions and preserve repeated events',()=>{
 const x=input(sound+c('conditionBool','enabled',1)+'[trigger]\nev_doorclose_0\n');
 const r=sim(x,[frame(0,{}),frame(1,{enabled:0},['ev_doorclose_0','ev_doorclose_0']),frame(2,{enabled:1})]);
 assert.deepEqual(intents(r),['none','trigger-once','none']);assert.equal(r.frames[1].layers[0].triggerCount,2);
});
test('SS08.3 unknown state and unsupported commands never pretend to activate one shots',()=>{
 const x=input(sound+c('conditionBool','enabled',1)+'[noloop]\n');
 assert.deepEqual(intents(sim(x,[frame(0,{}),frame(1,{enabled:1}),frame(2,{enabled:0}),frame(3,{enabled:1})])),['unresolved','unresolved-transition','none','start-once']);
 assert.deepEqual(intents(sim(input(sound+'[next_random]\n1\n0\n1\n'),[frame(0)])),['unsupported']);
});
test('SS08.3 invalid conditions, time order, variables and events are refused',()=>{
 for(const s of [c('conditionInt','gear',1.5,1),c('conditionBool','enabled',2),c('conditionSingle','rpm',200,6)])assert.throws(()=>parse(input(sound+s)),/FIXTURE_OMSI_SOUND_MODEL_REFUSED/);
 for(const f of [[],[frame(1),frame(1)],[frame(0,{rpm:NaN})],[frame(0,{},['bad event'])]])assert.throws(()=>sim(input(sound),f),/FIXTURE_OMSI_EVENT_ENGINE_REFUSED/);
 assert.throws(()=>sim({...input(sound),scope:'real-mod'},[frame(0)]),/FIXTURE_OMSI_EVENT_ENGINE_REFUSED/);
});
test('SS08.3 deterministic immutable timeline remains strictly non-executing',()=>{
 const x=input(sound),f=[frame(0),frame(10)],r=sim(x,f);assert.deepEqual(sim(x,f),r);
 for(const o of [r,r.frames,r.frames[0],r.frames[0].layers,r.frames[0].layers[0]])assert.ok(Object.isFrozen(o));
 for(const k of ['audioPlayed','scriptsExecuted','realReadsPerformed','simulatorCompatibilityVerified','operationsEnabled'])assert.equal(r[k],false);
});
