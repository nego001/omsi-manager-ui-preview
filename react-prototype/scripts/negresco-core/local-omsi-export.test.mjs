import test from 'node:test';import assert from 'node:assert/strict';
import {prepareLocalOmsiExport as prepare,verifyLocalOmsiRecovery as verify} from '../../src/local-omsi-export.mjs';
const bytes=s=>new TextEncoder().encode(s).buffer;
test('R04.6 legacy bytes and exact backup remain unchanged outside numeric patches',async()=>{
 const input=Uint8Array.from([...Buffer.from('[sound]\r\n'),233,...Buffer.from('.wav\r\n  1  \r\n[unknown]\r\n'),0x80,...Buffer.from('\r\n')]).buffer,before=input.slice(0);
 const r=await prepare('sound.cfg',input,'windows-1252',[{line:3,value:'0.25'}]);
 const expected=Uint8Array.from([...Buffer.from('[sound]\r\n'),233,...Buffer.from('.wav\r\n  0.25  \r\n[unknown]\r\n'),0x80,...Buffer.from('\r\n')]);
 assert.deepEqual(new Uint8Array(r.candidate),expected);assert.deepEqual(r.backup,before);assert.deepEqual(input,before);assert.notEqual(r.backupSha256,r.candidateSha256);assert.ok(await verify(r.backup,r.backupSha256));assert.equal(await verify(r.candidate,r.backupSha256),false);
});
test('R04.6 preserves UTF8 BOM and mixed line endings with exact replacement',async()=>{
 const input=Uint8Array.from([239,187,191,...new Uint8Array(bytes('[loopsound]\r\nmotor.wav\n48000\r\nrpm\n1200\r\n1\n'))]).buffer;
 const r=await prepare('sound.cfg',input,'utf-8',[{line:5,value:'1500'},{line:6,value:'0.5'}]);
 assert.deepEqual(new Uint8Array(r.candidate),Uint8Array.from([239,187,191,...new Uint8Array(bytes('[loopsound]\r\nmotor.wav\n48000\r\nrpm\n1500\r\n0.5\n'))]));assert.equal(r.gameWriteAuthorized,false);
});
test('R04.6 refuses invalid fields no-op and malformed recovery hash',async()=>{
 const b=bytes('[sound]\na.wav\n1\n');
 for(const p of [[{line:2,value:'1'}],[{line:3,value:'1'}],[{line:3,value:'1\n[trigger]'}]])await assert.rejects(prepare('sound.cfg',b,'utf-8',p));
 await assert.rejects(verify(b,'not-a-hash'));
});
