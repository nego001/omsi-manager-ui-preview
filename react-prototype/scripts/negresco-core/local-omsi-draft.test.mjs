import test from 'node:test';import assert from 'node:assert/strict';
import {inspectLocalOmsiEditFields as inspect,draftLocalOmsiCfg as draft} from '../../src/local-omsi-draft.mjs';
const bytes=s=>new TextEncoder().encode(s).buffer;
const text='[loopsound]\r\nmotor\\low.wav\r\n48000\r\nrpm\r\n1200\r\n  1  \r\n[volcurve]\r\nrpm\r\n[pnt]\r\n600\r\n1\r\n[pnt]\r\n1800\r\n0\r\n[conditionSingle]\r\nrpm\r\n600\r\n5\r\n[unknown]\r\npreserve me\r\n';
test('R04.4 numeric edits preserve line endings whitespace unknown commands and source bytes',()=>{
 const b=bytes(text),before=b.slice(0),m=inspect(b,'utf-8');assert.deepEqual(m.fields.map(f=>f.line),[3,5,6,10,11,13,14,17,18]);
 const r=draft(b,'utf-8',[{line:6,value:'0.5'},{line:5,value:'1500'},{line:14,value:'0.2'},{line:17,value:'800'}]);
 assert.equal(r.text,text.replace('1200\r\n  1  ','1500\r\n  0.5  ').replace('1800\r\n0','1800\r\n0.2').replace('rpm\r\n600\r\n5','rpm\r\n800\r\n5'));assert.deepEqual(b,before);assert.equal(r.exportAuthorized,false);
});
test('R04.4 refuses duplicate patches unrecognized lines injection and invalid curve ordering',()=>{
 const b=bytes(text);for(const p of [[{line:2,value:'1'}],[{line:6,value:'NaN'}],[{line:6,value:'1\n[trigger]'}],[{line:10,value:'2000'}],[{line:18,value:'6'}],[{line:3,value:'48000.5'}],[{line:6,value:'1'},{line:6,value:'2'}]])assert.throws(()=>draft(b,'utf-8',p),/LOCAL_OMSI_DRAFT_REFUSED/);
});
test('R04.4 legacy text remains decoded and malformed curve fields cannot be patched',()=>{
 const b=Uint8Array.from([...Buffer.from('[sound]\n'),233,...Buffer.from('.wav\n1\n[volcurve]\nrpm\n[pnt]\n100\n1\n[pnt]\n50\n1\n')]).buffer;
 const m=inspect(b,'windows-1252');assert.equal(m.fields.length,1);assert.equal(draft(b,'windows-1252',[{line:3,value:'0.4'}]).text.split('\n')[1],'é.wav');assert.throws(()=>draft(b,'windows-1252',[{line:8,value:'0.4'}]));
});

test('R05.1 numeric child directives of malformed or unsafe layers cannot be edited',()=>{
 const b=bytes('[sound]\n..\\outside.wav\n1\n[conditionBool]\npower\n1\n[volcurve]\nrpm\n[pnt]\n100\n1\n[sound]\nsafe.wav\n1\n');
 const m=inspect(b,'utf-8');assert.deepEqual(m.fields.map(f=>f.line),[14]);assert.throws(()=>draft(b,'utf-8',[{line:6,value:'0'}]));
});
