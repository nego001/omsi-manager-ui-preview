import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createIntegratedAudioExportLab as integrated,selectedAudioRequest} from '../local-audio-integrated-export-lab.mjs';
import epochModule from '../../electron/document-epoch-gate.cjs';
function wav(){const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);b.writeInt16LE(2345,44);return b;}
async function setup(t){
 const root=await mkdtemp(join(tmpdir(),'negresco-integrated-test-'));t.after(()=>rm(root,{recursive:true,force:true}));const b=wav(),epoch=epochModule.createDocumentEpochGate(),s=[{},epoch,epoch.snapshot()];
 return {root,s,request:selectedAudioRequest(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
}
test('R05.3F integrated admission and two confirmations publish exactly the admitted WAV in isolated directory',async t=>{
 const x=await setup(t);let saved;const events=[];const g=integrated({trustedRoot:x.root,confirmCopy:async()=>{events.push('confirm');return true;},showSaveDialog:async o=>{events.push('select');saved=o.defaultPath;assert.match(o.title,/salvar cópia/);return {canceled:false,filePath:saved};}});
 const p=g.prepare(...x.s,x.request);new Uint8Array(x.request.bytes).fill(0);const r=await g.consume(...x.s,{ticket:p.ticket});
 assert.equal(r.status,'verified-lab-copy');assert.equal(r.filesystemWritten,true);assert.equal(r.operationsEnabled,false);assert.equal(Object.hasOwn(r,'outputPath'),false);assert.deepEqual(await readFile(saved),wav());assert.deepEqual(events,['confirm','select']);await assert.rejects(g.consume(...x.s,{ticket:p.ticket}));
});
test('R05.3F cancellation before selection or at save dialog never publishes audio',async t=>{
 const x=await setup(t);let calls=0;const a=integrated({trustedRoot:x.root,confirmCopy:async()=>false,showSaveDialog:async()=>{calls++;}});
 const p=a.prepare(...x.s,x.request);assert.equal((await a.consume(...x.s,{ticket:p.ticket})).status,'cancelled');assert.equal(calls,0);
 const b=integrated({trustedRoot:x.root,confirmCopy:async()=>true,showSaveDialog:async()=>({canceled:true,filePath:''})});
 const q=b.prepare(...x.s,x.request);assert.equal((await b.consume(...x.s,{ticket:q.ticket})).status,'cancelled');assert.deepEqual(await readdir(x.root),[]);
});
test('R05.3F expired or revoked consent after selection refuses publication',async t=>{
 const x=await setup(t);let time=0;const g=integrated({trustedRoot:x.root,now:()=>time,ttlMs:10,confirmCopy:async()=>true,showSaveDialog:async o=>{time=10;return {canceled:false,filePath:o.defaultPath};}});
 const p=g.prepare(...x.s,x.request);await assert.rejects(g.consume(...x.s,{ticket:p.ticket}));for(const d of await readdir(x.root))assert.deepEqual(await readdir(join(x.root,d)),[]);
 const h=integrated({trustedRoot:x.root,confirmCopy:async()=>true,showSaveDialog:async o=>{x.s[1].invalidate();return {canceled:false,filePath:o.defaultPath};}});
 const q=h.prepare(...x.s,x.request);await assert.rejects(h.consume(...x.s,{ticket:q.ticket}));for(const d of await readdir(x.root))assert.deepEqual(await readdir(join(x.root,d)),[]);
});
