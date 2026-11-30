import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateFixtureOmsiDynamics as evaluate} from '../negresco-reader/omsi-sound-dynamics.mjs';
const loop='[loopsound]\nengine.wav\n44100\nengine_n\n1200\n0.8\n';
const curves='[volcurve]\nengine_n\n[pnt]\n600\n0\n[pnt]\n1200\n1\n[volcurve]\nload\n[pnt]\n0\n0.25\n[pnt]\n1\n1\n';
const input=(s=loop+curves)=>({scope:'synthetic-fixture',path:'vehicle/sound/sound.cfg',bytes:Buffer.from(s),encoding:'utf-8',limits:{maxBytes:8192,maxLines:100,maxReferences:16}});
const layer=(rpm,load)=>evaluate(input(),{engine_n:rpm,load}).layers[0];
test('SS08.2 evaluates RPM and load curves with linear interpolation and nominal pitch',()=>{
 const r=layer(900,.5);
 assert.deepEqual(r.curveFactors.map(x=>x.gain),[.5,.625]);
 assert.equal(r.parameterGain,.25);assert.equal(r.playbackRateHz,33075);
 assert.equal(layer(1200,1).playbackRateHz,44100);
 assert.equal(layer(2400,1).playbackRateHz,88200);
});
test('SS08.2 holds endpoints, handles negative pitch and flags sub-100 Hz rates',()=>{
 assert.equal(layer(0,0).parameterGain,0);
 assert.equal(layer(0,0).pitchStatus,'below-audible-rate');
 assert.equal(layer(-1200,1).playbackRateHz,44100);
 assert.equal(layer(2400,2).parameterGain,.8);
 assert.equal(layer(1e9,1).pitchStatus,'outside-preview-range');
 assert.equal(layer(1e9,1).playbackRateHz,null);
});
test('SS08.2 missing variables are explicit, never substituted by zero',()=>{
 const r=evaluate(input(),{engine_n:1200}).layers[0];
 assert.deepEqual(r.missingVariables,['load']);assert.equal(r.parameterGain,null);
 const s=evaluate(input(),{}).layers[0];
 assert.deepEqual(s.missingVariables,['engine_n','load']);assert.equal(s.playbackRateHz,null);
});
test('SS08.2 does not treat parameter estimates as runtime activation',()=>{
 const r=evaluate(input(loop+'[conditionSingle]\nengine_n\n200\n3\n[unknown]\nopaque\n[sound]\ndoor.wav\n1\n[trigger]\nev_doorclose_0'),{engine_n:1200});
 assert.equal(r.layers[0].hasUnsupportedDirectives,true);
 assert.equal(r.layers[1].pitchStatus,'not-applicable');
 for(const l of r.layers){assert.equal(l.activation,'not-evaluated');assert.equal(l.readyForPlayback,false);}
 for(const k of ['realReadsPerformed','scriptsExecuted','audioPlayed','simulatorCompatibilityVerified','operationsEnabled'])assert.equal(r[k],false);
});
test('SS08.2 excessive gain is refused as preview output instead of clipped silently',()=>{
 const c='[volcurve]\nload\n[pnt]\n0\n16\n';
 const r=evaluate(input(loop+c.repeat(3)),{engine_n:1200,load:0}).layers[0];
 assert.equal(r.parameterGain,null);assert.equal(r.volumeStatus,'outside-preview-range');
});
test('SS08.2 deterministic immutable output and invalid state refusal without invoking accessors',()=>{
 const x=input(),v={engine_n:1200,load:1},r=evaluate(x,v);
 assert.deepEqual(evaluate(x,v),r);assert.deepEqual(v,{engine_n:1200,load:1});
 for(const o of [r,r.layers,r.layers[0],r.layers[0].curveFactors,r.layers[0].curveFactors[0],r.layers[0].missingVariables])assert.ok(Object.isFrozen(o));
 let invoked=false;const trap={get engine_n(){invoked=true;return 1;}};
 for(const s of [null,[],{engine_n:NaN},{load:Infinity},{'bad key':1},trap])assert.throws(()=>evaluate(x,s),/FIXTURE_OMSI_DYNAMICS_REFUSED/);
 assert.equal(invoked,false);
 assert.throws(()=>evaluate({...x,scope:'real-mod'},v),/FIXTURE_OMSI_DYNAMICS_REFUSED/);
});
