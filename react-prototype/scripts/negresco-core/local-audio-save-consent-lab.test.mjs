import test from 'node:test';import assert from 'node:assert/strict';
import path from 'node:path';import {tmpdir} from 'node:os';import {createHash} from 'node:crypto';
import {createAudioSaveConsentController as controller} from '../local-audio-save-consent-lab.mjs';
import {createAudioExportAdmissionLab as admission} from '../local-audio-ipc-admission-lab.mjs';
import epochModule from '../../electron/document-epoch-gate.cjs';
const target=path.join(tmpdir(),'negresco-dialog-fixture','negresco-export.wav');
const metadata=Object.freeze({kind:'wav-copy',bytes:48,sha256:'a'.repeat(64)});
const signal=()=>new AbortController().signal;
const err=/NATIVE_AUDIO_DIALOG_REFUSED/;
test('R05.3D dialog owns fixed WAV filename and returns only boolean consent',async()=>{
 const c=controller({trustedTarget:target,showSaveDialog:async o=>{assert.equal(o.defaultPath,target);assert.deepEqual(o.filters,[{name:'Áudio WAV',extensions:['wav']}]);assert.match(o.title,/sem gravação/);return {canceled:false,filePath:target};}});
 assert.equal(await c(metadata,signal()),true);
});
test('R05.3D refuses arbitrary destination, contradictory cancel and malformed dialog response',async()=>{
 for(const result of [{canceled:false,filePath:target+'.cfg'},{canceled:true,filePath:target},{canceled:false},{canceled:'false',filePath:target},null,{get canceled(){throw Error('private');},filePath:target}]){
  const c=controller({trustedTarget:target,showSaveDialog:async()=>result});await assert.rejects(c(metadata,signal()),err);
 }
 const c=controller({trustedTarget:target,showSaveDialog:async()=>({canceled:true,filePath:''})});assert.equal(await c(metadata,signal()),false);
 assert.throws(()=>controller({trustedTarget:'relative.wav',showSaveDialog:async()=>{}}),err);
});
test('R05.3D navigation during dialog revokes approval and holds slot until settlement',async()=>{
 let finish,calls=0;const abort=new AbortController(),c=controller({trustedTarget:target,showSaveDialog:()=>{calls++;return new Promise(r=>finish=r);}});
 const p=c(metadata,abort.signal);abort.abort();await assert.rejects(c(metadata,signal()),err);assert.equal(calls,1);
 finish({canceled:false,filePath:target});await assert.rejects(p,err);
 const q=c(metadata,signal());finish({canceled:true});assert.equal(await q,false);
});
test('R05.3D sanitizes native errors and rejects invalid request before dialog',async()=>{
 let calls=0;const c=controller({trustedTarget:target,showSaveDialog:async()=>{calls++;throw Error('private path');}});
 await assert.rejects(c({...metadata,path:target},signal()),err);assert.equal(calls,0);
 await assert.rejects(c(metadata,signal()),e=>e.message==='NATIVE_AUDIO_DIALOG_REFUSED');assert.equal(calls,1);
});
test('R05.3D integrates single-use admission with dialog consent without writing bytes',async()=>{
 const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);
 const request={kind:'wav-copy',bytes:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),sha256:createHash('sha256').update(b).digest('hex')};
 let time=0,select=true;const epoch=epochModule.createDocumentEpochGate(),sender={},proof=epoch.snapshot();
 const g=admission({now:()=>time,ttlMs:10,confirm:controller({trustedTarget:target,showSaveDialog:async()=>{if(select)return {canceled:false,filePath:target};time=20;return {canceled:false,filePath:target};}})});
 const p=g.prepare(sender,epoch,proof,request),receipt=await g.consume(sender,epoch,proof,{ticket:p.ticket});assert.equal(receipt.filesystemWritten,false);assert.equal(receipt.operationsEnabled,false);
 select=false;const q=g.prepare(sender,epoch,proof,request);await assert.rejects(g.consume(sender,epoch,proof,{ticket:q.ticket}));await assert.rejects(g.consume(sender,epoch,proof,{ticket:q.ticket}));
});
