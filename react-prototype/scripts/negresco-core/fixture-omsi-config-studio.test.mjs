import test from 'node:test';
import assert from 'node:assert/strict';
import {createOmsiPreviewLayers,evaluateOmsiPreviewLayer,formatOmsiPreview} from '../../src/omsi-curve-preview.mjs';
import {evaluateFixtureOmsiDynamics} from '../negresco-reader/omsi-sound-dynamics.mjs';
import {inspectFixtureOmsiSoundModel} from '../negresco-reader/omsi-sound-model.mjs';
import {simulateFixtureOmsiEvents} from '../negresco-reader/omsi-sound-events.mjs';
const input=layers=>({scope:'synthetic-fixture',path:'sound.cfg',bytes:Buffer.from(formatOmsiPreview(layers)),encoding:'utf-8',limits:{maxBytes:8192,maxLines:128,maxReferences:16}});
test('SS08.4 edited synthetic preview round trips through parser and dynamics',()=>{
 const layers=createOmsiPreviewLayers();layers[0].points[1].y=.2;layers[0].volume=.5;layers[0].reference=900;layers[0].position[1]=-4;layers[0].range=50;
 const x=input(layers),p=inspectFixtureOmsiSoundModel(x),r=evaluateFixtureOmsiDynamics(x,{engine_n:1500});
 assert.equal(p.layers[0].position.y,-4);assert.equal(p.layers[0].position.range,50);
 assert.equal(p.layers[0].path,'motor/low.wav');
 for(let i=0;i<2;i++){const a=evaluateOmsiPreviewLayer(layers[i],1500);assert.equal(a.gain,r.layers[i].parameterGain);assert.equal(a.rate,r.layers[i].playbackRateHz);}
});
test('SS08.4 edited threshold agrees with event engine and independent reset',()=>{
 const layers=createOmsiPreviewLayers();layers[0].threshold=1500;
 const r=simulateFixtureOmsiEvents(input(layers),[{timeMs:0,variables:{engine_n:1200},triggers:[]},{timeMs:1,variables:{engine_n:1500},triggers:[]}]);
 assert.equal(r.frames[0].layers[0].condition,false);assert.equal(r.frames[1].layers[0].condition,true);
 assert.equal(evaluateOmsiPreviewLayer(layers[0],1200).condition,false);
 assert.equal(createOmsiPreviewLayers()[0].threshold,600);
 assert.equal(r.operationsEnabled,false);
});
