import test from 'node:test';import assert from 'node:assert/strict';
import {inspectVehicleBus,mapLocalVehicleAudio} from '../../src/local-vehicle-audio-map.mjs';
const enc=s=>new TextEncoder().encode(s).buffer;
test('R05.5B BUS parses counted lists and refuses traversal without following references',()=>{
 const p=inspectVehicleBus(enc('[sound]\nsound\\sound.cfg\n[sound_ai]\n..\\outside.cfg\n[script]\n2\nscript\\a.osc\nscript\\b.osc\n[varnamelist]\n2\nscript\\vars.txt\n'),'utf-8');
 assert.deepEqual(p.refs.map(x=>[x.kind,x.path,x.valid]),[['sound','sound/sound.cfg',true],['sound_ai','../outside.cfg',false],['script','script/a.osc',true],['script','script/b.osc',true]]);
 assert.equal(p.issues[0].code,'invalid-reference-count');
});
test('R05.5B maps selected nested CFG paths and variable lists without reading WAV or OSC',async()=>{
 const read=[],files=Object.entries({'bus.bus':'[sound]\nsound\\sound.cfg\n[sound_ai]\nsound\\ai.cfg\n[script]\n1\nscript\\motor.osc\n[varnamelist]\n1\nscript\\vars.txt\n','sound/sound.cfg':'[loopsound]\nengine.wav\n44100\nrpm\n1200\n1\n[volcurve]\nrpm\n[pnt]\n0\n1\n[trigger]\nstart\n[sound]\nMISSING.wav\n1\n','sound/Engine.wav':'not opened','script/motor.osc':'not opened','script/vars.txt':'rpm\n'}).map(([path,s])=>{const bytes=enc(s);return {path:'vehicle/'+path,size:bytes.byteLength,read:async()=>{read.push(path);return bytes;}};});
 const r=await mapLocalVehicleAudio('bus.bus','utf-8',files);
 assert.deepEqual(read,['bus.bus','sound/sound.cfg','script/vars.txt']);assert.equal(r.rows.find(x=>x.path==='engine.wav').status,'case-mismatch');assert.equal(r.rows.find(x=>x.path==='MISSING.wav').status,'missing');assert.equal(r.rows.find(x=>x.kind==='pitch-variable').status,'listed');assert.equal(r.rows.find(x=>x.kind==='trigger-name').status,'declared-not-executed');assert.equal(r.wavContentVerified,false);assert.equal(r.scriptsExecuted,false);
});
test('R05.5B ambiguous paths and cancellation fail closed',async()=>{
 const b=enc('[sound]\nsound.cfg\n'),f={path:'vehicle/bus.bus',size:b.byteLength,read:async()=>b},c={...f,path:'vehicle/BUS.bus'};
 await assert.rejects(mapLocalVehicleAudio('bus.bus','utf-8',[f,c]));let live=true;await assert.rejects(mapLocalVehicleAudio('bus.bus','utf-8',[{...f,read:async()=>{live=false;return b;}}],()=>live));
});
