import test from 'node:test';import assert from 'node:assert/strict';
import {inspectLocalOmsiCfg as inspect} from '../../src/local-omsi-cfg.mjs';
const bytes=s=>new TextEncoder().encode(s).buffer;
test('R04.1 local CFG inventory retains exact line numbers, loop parameters and opaque commands',()=>{
 const b=bytes('Motor principal\r\n[loopsound]\r\nmotor\\low.wav\r\n44100\r\nengine_n\r\n1200\r\n0.8\r\n[volcurve]\r\nengine_n\r\n[pnt]\r\n600\r\n1\r\n[futureTag]\r\nuninterpreted\r\n[sound]\r\nportas.wav\r\n1\r\n'),before=b.slice(0),r=inspect(b,'utf-8');
 assert.equal(r.layers.length,2);assert.equal(r.layers[0].line,2);assert.equal(r.layers[0].referenceLine,3);assert.equal(r.layers[0].path,'motor/low.wav');assert.deepEqual(r.layers[0].pitch,{sampleRate:44100,reference:1200,variable:'engine_n'});assert.equal(r.layers[1].volume,1);assert.equal(r.directives[1].status,'recognized-not-evaluated');assert.ok(r.issues.some(i=>i.code==='unknown-directive'));assert.deepEqual(b,before);assert.equal(r.dependenciesResolved,false);
});
test('R04.1 unsafe paths remain visible as untrusted text and malformed layers generate findings',()=>{
 const r=inspect(bytes('[sound]\n..\\evil.wav\n1\n[sound]\nC:\\root.wav\n1\n[sound]\n/absolute.wav\n1\n[sound]\nnot-audio.exe\n1\n[loopsound]\nokay.wav\nbad\nrpm\n0\nx\n'),'utf-8');
 assert.deepEqual(r.layers.map(l=>l.referenceStatus),['unsafe-path','unsafe-path','unsafe-path','invalid-reference','declared-relative']);assert.equal(r.layers[4].pitch,null);assert.ok(r.issues.some(i=>i.code==='layer-parameters-unverified'));assert.equal(r.scriptsExecuted,false);
});
test('R04.1 explicit legacy encoding, extra lines and strict bounded input',()=>{
 const b=Uint8Array.from([...Buffer.from('[sound]\n'),0xe9,...Buffer.from('.wav\n1\ncomment\n')]).buffer,r=inspect(b,'windows-1252');assert.equal(r.layers[0].path,'é.wav');assert.equal(r.layers[0].extraLines,1);assert.throws(()=>inspect(b,'utf-8'),/LOCAL_OMSI_CFG_REFUSED/);for(const x of [bytes('no directives'),bytes('[sound]\n\u0000'),new ArrayBuffer(1048577),bytes('[sound]\n'+'x'.repeat(2049))])assert.throws(()=>inspect(x,'utf-8'),/LOCAL_OMSI_CFG_REFUSED/);
});
