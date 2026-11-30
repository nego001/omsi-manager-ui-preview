import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,readdir,rename,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,dirname} from 'node:path';
import {rehearseNativeCfgPair as pair} from '../local-native-cfg-pair-lab.mjs';
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const legacy=()=>Buffer.concat([Buffer.from('[sound]\r\n'),Buffer.from([233]),Buffer.from('.wav\r\n1\r\n')]);
async function setup(t){
 const trustedRoot=await mkdtemp(join(tmpdir(),'negresco-cfg-pair-test-'));t.after(()=>rm(trustedRoot,{recursive:true,force:true}));
 const bytes=buffer(legacy()),seen=[];return {seen,request:{trustedRoot,bytes,encoding:'windows-1252',patches:[{line:3,value:'0.5'}],isCurrent:()=>true,choose:async p=>{seen.push(p);return p.defaultPath;}}};
}
test('R05.3E native pair preserves legacy bytes and publishes backup before independently confirmed candidate',async t=>{
 const {request,seen}=await setup(t),r=await pair(request);assert.equal(r.status,'verified-pair');assert.equal(r.operationsEnabled,false);assert.deepEqual(seen.map(x=>x.kind),['original-backup','edited-candidate']);
 assert.deepEqual(await readFile(seen[0].defaultPath),legacy());assert.deepEqual(await readFile(seen[1].defaultPath),Buffer.concat([legacy().subarray(0,-3),Buffer.from('0.5\r\n')]));
 assert.deepEqual(Buffer.from(request.bytes),legacy());assert.notEqual(r.backupSha256,r.candidateSha256);assert.equal(Object.hasOwn(r,'path'),false);
});
test('R05.3E cancellation at either confirmation never writes candidate',async t=>{
 const {request}=await setup(t);let backup;
 const a=await pair({...request,choose:async()=>null});assert.equal(a.backupWritten,false);
 const b=await pair({...request,choose:async p=>{if(p.kind==='original-backup'){backup=p.defaultPath;return backup;}return null;}});
 assert.equal(b.backupWritten,true);assert.equal(b.candidateWritten,false);assert.deepEqual(await readdir(dirname(backup)),['original-backup.cfg']);
});
test('R05.3E altered backup after second confirmation refuses candidate publication',async t=>{
 const {request}=await setup(t);let backup;
 await assert.rejects(pair({...request,choose:async p=>{if(p.kind==='original-backup')backup=p.defaultPath;else{const b=legacy();b[b.length-3]=50;await writeFile(backup,b);}return p.defaultPath;}}),/NATIVE_CFG_PAIR_REFUSED/);
 assert.deepEqual(await readdir(dirname(backup)),['original-backup.cfg']);
});
test('R05.3E refuses candidate overwrite and alternate destination without modifying existing bytes',async t=>{
 const {request}=await setup(t);let target;
 await assert.rejects(pair({...request,choose:async p=>{if(p.kind==='edited-candidate'){target=p.defaultPath;await writeFile(target,'sentinel');}return p.defaultPath;}}));assert.equal(await readFile(target,'utf8'),'sentinel');
 await assert.rejects(pair({...request,choose:async()=>join(request.trustedRoot,'outside.cfg')}));assert.ok(!(await readdir(request.trustedRoot)).includes('outside.cfg'));
});
test('R05.3E revocation or directory substitution after backup prevents candidate publication',async t=>{
 const {request}=await setup(t);let live=true,backup;
 await assert.rejects(pair({...request,isCurrent:()=>live,choose:async p=>{if(p.kind==='original-backup')backup=p.defaultPath;else live=false;return p.defaultPath;}}));assert.deepEqual(await readdir(dirname(backup)),['original-backup.cfg']);
 let replacement;
 await assert.rejects(pair({...request,choose:async p=>{if(p.kind==='edited-candidate'){const parent=dirname(p.defaultPath);await rename(parent,parent+'-retired');await mkdir(parent);replacement=p.defaultPath;await writeFile(replacement,'untouched');}return p.defaultPath;}}));assert.equal(await readFile(replacement,'utf8'),'untouched');
});
test('R05.3E invalid edit is refused before creating directory or requesting consent',async t=>{
 const {request}=await setup(t);let calls=0;
 await assert.rejects(pair({...request,patches:[{line:2,value:'0.5'}],choose:async()=>{calls++;return null;}}));assert.equal(calls,0);assert.deepEqual(await readdir(request.trustedRoot),[]);
});
