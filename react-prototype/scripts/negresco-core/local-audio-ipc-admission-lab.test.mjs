import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAudioExportAdmissionLab as gate} from '../local-audio-ipc-admission-lab.mjs';
import epochModule from '../../electron/document-epoch-gate.cjs';
const {createDocumentEpochGate}=epochModule;
function fixture(){const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);b.writeInt16LE(1234,44);return {kind:'wav-copy',bytes:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),sha256:createHash('sha256').update(b).digest('hex')};}
function session(){const epoch=createDocumentEpochGate();return [{},epoch,epoch.snapshot()];}
test('R05.3C single use ticket verifies immutable audio snapshot and returns no path or filesystem authority',async()=>{
 const s=session(),req=fixture(),g=gate({confirm:async metadata=>{assert.deepEqual(Object.keys(metadata),['kind','bytes','sha256']);return true;}});
 const p=g.prepare(...s,req);new Uint8Array(req.bytes).fill(0);
 const receipt=await g.consume(...s,{ticket:p.ticket});assert.equal(receipt.sha256,p.sha256);assert.equal(receipt.filesystemWritten,false);assert.equal(receipt.operationsEnabled,false);
 await assert.rejects(g.consume(...s,{ticket:p.ticket}));assert.equal(Object.hasOwn(receipt,'path'),false);
});
test('R05.3C rejects cross-document tickets, extra destination fields and invalid audio before confirmation',async()=>{
 const s=session(),other=session();let calls=0;const g=gate({confirm:async()=>{calls++;return true;}});
 assert.throws(()=>g.prepare(...s,{...fixture(),path:'/game/sound.wav'}));assert.throws(()=>g.prepare(...s,{...fixture(),sha256:'0'.repeat(64)}));
 const p=g.prepare(...s,fixture());await assert.rejects(g.consume(...other,{ticket:p.ticket}));await assert.rejects(g.consume(...s,{ticket:p.ticket,path:'/game/sound.wav'}));assert.equal(calls,0);
 assert.equal(g.cancel(...s,p.ticket).status,'cancelled');await assert.rejects(g.consume(...s,{ticket:p.ticket}));
});
test('R05.3C navigation revokes pending authorization and aborts consent in flight without parallel admission',async()=>{
 const s=session(),other=session();let release,signal;const g=gate({confirm:(_,sig)=>{signal=sig;return new Promise(r=>release=r);}});
 const p=g.prepare(...s,fixture());s[1].invalidate();await assert.rejects(g.consume(...s,{ticket:p.ticket}));
 const q=g.prepare(...other,fixture()),inflight=g.consume(...other,{ticket:q.ticket});
 assert.throws(()=>g.prepare(...s,fixture()));other[1].revoke();assert.equal(signal.aborted,true);
 const fresh=session();assert.throws(()=>g.prepare(...fresh,fixture()));release(true);await assert.rejects(inflight);
 assert.ok(g.prepare(...fresh,fixture()).ticket);
});
test('R05.3C expiry and denied confirmation consume authorization without publication',async()=>{
 let time=0;const s=session(),g=gate({now:()=>time,ttlMs:10,confirm:async()=>false});const p=g.prepare(...s,fixture());time=10;
 await assert.rejects(g.consume(...s,{ticket:p.ticket}));const q=g.prepare(...s,fixture());assert.equal((await g.consume(...s,{ticket:q.ticket})).status,'cancelled');await assert.rejects(g.consume(...s,{ticket:q.ticket}));
});
test('R05.3C confirmation failure cannot leave gate busy or reuse consumed token',async()=>{
 const s=session(),g=gate({confirm:async()=>{throw Error('native failure');}});const p=g.prepare(...s,fixture());await assert.rejects(g.consume(...s,{ticket:p.ticket}));await assert.rejects(g.consume(...s,{ticket:p.ticket}));assert.ok(g.prepare(...s,fixture()).ticket);
});
