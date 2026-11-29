import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {EXPECTED_TITLES} from './verify-reader-visual-report.mjs';
import {expected,pngDimensions,makeInventory,verifyPair} from './reader-visual-inventory.mjs';

const revision='a'.repeat(40),lockSha256='b'.repeat(64);
function png(width=300,height=100){
 const b=Buffer.alloc(45);
 Buffer.from('89504e470d0a1a0a','hex').copy(b);
 b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(width,16);b.writeUInt32BE(height,20);
 Buffer.from('0000000049454e44ae426082','hex').copy(b,33);
 return b;
}
const report=()=>({errors:[],stats:{expected:EXPECTED_TITLES.length,unexpected:0,flaky:0,skipped:0},suites:[{specs:EXPECTED_TITLES.map(title=>({title,file:'synthetic-runtime-evidence-ui.spec.ts',ok:true,tests:[{projectName:'chromium',expectedStatus:'passed',status:'expected',results:[{status:'passed',retry:0}]}]}))}]});
function fixture(t){
 const base=mkdtempSync(join(tmpdir(),'reader-visual-fixture-'));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 for(const platform of ['linux','win32']){
  const root=join(base,platform);
  mkdirSync(join(root,'captures'),{recursive:true});
  for(const name of expected)writeFileSync(join(root,'captures',name),png());
  writeFileSync(join(root,'reader-visual-report.json'),JSON.stringify(report()));
  writeFileSync(join(root,'reader-visual-inventory.json'),JSON.stringify(makeInventory(root,{revision,platform,lockSha256})));
 }
 return {linux:join(base,'linux'),win32:join(base,'win32')};
}
test('same revision and locked dependency inventory verifies 16 synthetic captures without native or visual appearance approval',t=>{
 const {linux,win32}=fixture(t);
 assert.deepEqual(verifyPair(linux,win32,revision,lockSha256),{schema:1,revision,lockSha256,platforms:['linux','win32'],screenshots:16,visualTests:EXPECTED_TITLES.length*2,operationalAuthorization:false,nativeIsolationVerified:false,visualAppearanceReviewed:false});
});
for(const [label,mutate] of [
 ['missing capture',root=>rmSync(join(root,'captures',expected[0]))],
 ['duplicate capture',root=>writeFileSync(join(root,expected[0]),png())],
 ['unexpected capture',root=>writeFileSync(join(root,'reader-extra.png'),png())],
 ['invalid header',root=>writeFileSync(join(root,'captures',expected[0]),Buffer.alloc(45))],
 ['oversized dimensions',root=>writeFileSync(join(root,'captures',expected[0]),png(1600))],
 ['changed bytes',root=>writeFileSync(join(root,'captures',expected[0]),png(301))],
 ['report changed',root=>writeFileSync(join(root,'reader-visual-report.json'),JSON.stringify(report(),null,2))],
 ['receipt changed',root=>{const p=join(root,'reader-visual-inventory.json');const r=JSON.parse(readFileSync(p,'utf8'));r.operationalAuthorization=true;writeFileSync(p,JSON.stringify(r));}],
 ['platform mismatch',root=>{const p=join(root,'reader-visual-inventory.json');const r=JSON.parse(readFileSync(p,'utf8'));r.platform='linux';writeFileSync(p,JSON.stringify(r));}],
]){
 test('rejects '+label,t=>{const {linux,win32}=fixture(t);mutate(win32);assert.throws(()=>verifyPair(linux,win32,revision,lockSha256),/READER_VISUAL_INVENTORY_/);});
}
test('rejects different revision and lock digest',t=>{
 const {linux,win32}=fixture(t);
 assert.throws(()=>verifyPair(linux,win32,'c'.repeat(40),lockSha256),/RECEIPT_MISMATCH/);
 assert.throws(()=>verifyPair(linux,win32,revision,'c'.repeat(64)),/RECEIPT_MISMATCH/);
});
test('rejects invalid PNG ending',()=>{const b=png();b[b.length-1]=0;assert.throws(()=>pngDimensions(b,800),/PNG_HEADER/);});
