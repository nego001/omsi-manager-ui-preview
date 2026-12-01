import test from 'node:test';import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {collectWasapiStream} from '../wasapi-stream-collector.mjs';
import {isCoordinatedCapture} from '../../src/local-audio-comparison.mjs';
import {buildLocalComparison} from '../../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from '../sound-comparison-fixture.mjs';
import {runWasapiSession} from '../openomsi-capture-session.mjs';
const child=(body)=>spawn(process.execPath,['-e',body],{stdio:['ignore','pipe','pipe'],windowsHide:true});
test('R05.6C.2 versioned stream parses fragmented header and exact PCM from a real child process',async()=>{
 const c=child("process.stdout.write('NEGRESCO-');setTimeout(()=>{process.stdout.write('WASAPI-PCM-1\\n');process.stdout.write(Buffer.alloc(192000,7));},15)");
 const r=await collectWasapiStream(c,1);assert.equal(r.pcm.length,192000);assert.ok(r.pcm.every(x=>x===7));assert.equal(r.timing.method,'wasapi-stream-pipe-arrival-v1');assert.ok(r.timing.firstChunkBytes>0);assert.equal(r.timing.clockSynchronizationVerified,false);
});
test('R05.6C.2 legacy raw, short, oversized, failed and cancelled streams refuse',async()=>{
 for(const body of ["process.stdout.write(Buffer.alloc(192000))","process.stdout.write('NEGRESCO-WASAPI-PCM-1\\n');process.stdout.write(Buffer.alloc(10))","process.stdout.write('NEGRESCO-WASAPI-PCM-1\\n');process.stdout.write(Buffer.alloc(192001))","process.stdout.write('NEGRESCO-WASAPI-PCM-1\\n');process.stdout.write(Buffer.alloc(192000));process.exitCode=3"]){await assert.rejects(collectWasapiStream(child(body),1),/INCOMPLETE/);}
 const ctrl=new AbortController(),c=child("setInterval(()=>{},1000)");const p=collectWasapiStream(c,1,{signal:ctrl.signal});ctrl.abort();await assert.rejects(p,/INCOMPLETE/);
});
test('R05.6C.2 Windows session pair requires streamed timing, rejects legacy and mismatched capture source',async()=>{
 const input=createComparisonFixture(2,1),s=JSON.parse(new TextDecoder().decode(input.session));
 s.source='coordinated-wasapi-stream-and-udp';s.capture.source='explicit-wasapi-stream-loopback';s.capture.endpoint='0041';s.capture.timing.method='wasapi-stream-pipe-arrival-v1';
 const pack=()=>({...input,session:new TextEncoder().encode(JSON.stringify(s)).buffer});
 assert.equal(isCoordinatedCapture(s),true);const report=await buildLocalComparison(pack());assert.equal(report.declaredBusMatched,8);assert.equal(report.clockSynchronizationVerified,false);
 s.capture.source='explicit-wasapi-render-loopback';await assert.rejects(buildLocalComparison(pack()));s.capture.source='explicit-wasapi-stream-loopback';delete s.capture.timing.method;await assert.rejects(buildLocalComparison(pack()));
});
test('R05.6C.2 Windows coordinator refuses legacy result even with injected valid timing',async()=>{
 let finish;const receive=({onReady,signal})=>new Promise(ok=>{finish=ok;signal.addEventListener('abort',()=>ok({accepted:0}),{once:true});onReady(47836);});
 await assert.rejects(runWasapiSession({seconds:1},{receive,capture:async()=>({source:'explicit-wasapi-render-loopback',timing:{method:'wasapi-stream-pipe-arrival-v1'}})}),/SOURCE_REFUSED/);
 assert.equal(typeof finish,'function');
});
