import test from 'node:test';import assert from 'node:assert/strict';
import {validateRuntimeAudioTrace} from '../../src/local-runtime-audio-trace.mjs';
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).buffer;
const wav={kind:'wav',parent:'sound/sound.cfg',line:2,path:'engine.wav',status:'present-unread'};
const trigger={kind:'trigger-name',parent:wav.parent,line:9,path:'start',status:'declared-not-executed'};
const map={busPath:'bus.bus',rows:[wav,trigger]};
const event={timeMs:0,kind:'sample',cfg:wav.parent,line:2,name:'engine.wav',gain:.4,pitchRatio:1.2};
const trace=(events,extra={})=>({schemaVersion:1,source:'synthetic-test',busPath:'bus.bus',events,...extra});
test('R05.5C matches exact sample and trigger declarations, reports extrema and coverage without attestation',()=>{
 const r=validateRuntimeAudioTrace(bytes(trace([event,{...event,timeMs:1,gain:.7,pitchRatio:.8},{timeMs:2,kind:'trigger',cfg:wav.parent,line:9,name:'start',gain:null,pitchRatio:null}])),map);
 assert.deepEqual([r.matched,r.coveredDeclarations,r.eligibleDeclarations,r.measurements,r.peakGain,r.minPitch,r.maxPitch],[3,2,2,2,.7,.8,1.2]);assert.equal(r.runtimeAttested,false);assert.equal(r.simulatorCompatibilityVerified,false);assert.ok(Object.isFrozen(r.results[0]));
});
test('R05.5C distinguishes unmatched case, ambiguous references and unresolved dependencies',()=>{
 const events=[{...event,name:'Engine.wav'},event,{...event,line:3}];
 const r=validateRuntimeAudioTrace(bytes(trace(events)),{...map,rows:[wav,wav,{...wav,line:3,status:'missing'}]});
 assert.deepEqual([r.unmatched,r.ambiguous,r.dependencyReview,r.matched,r.measurements],[1,1,1,0,0]);assert.equal(r.peakGain,null);
});
test('R05.5C refuses wrong BUS, forged fields, invalid measurements and time regression',()=>{
 for(const t of [trace([event],{busPath:'other.bus'}),trace([event],{runtimeAttested:true}),trace([{...event,gain:-1}]),trace([{...event,timeMs:10},event]),trace([{...event,kind:'start'}]),trace([])])assert.throws(()=>validateRuntimeAudioTrace(bytes(t),map),/LOCAL_AUDIO_TRACE_REFUSED/);
});
test('R05.5C rejects oversized and malformed input without opening files',()=>{
 assert.throws(()=>validateRuntimeAudioTrace(new ArrayBuffer(2*1024*1024+1),map));assert.throws(()=>validateRuntimeAudioTrace(new Uint8Array([255]).buffer,map));
});
