import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPackage,listPackage} from '@electron/asar';
import {nativeArchiveMember,extractDistMember} from './renderer-bundle-packaged-member.mjs';
test('canonical inventory name converts to native ASAR lookup',()=>{
 assert.equal(nativeArchiveMember('dist/assets/chunk.js'),join('dist','assets','chunk.js'));
});
test('actual nested archive extraction preserves exact binary bytes',async()=>{
 const root=await mkdtemp(join(tmpdir(),'negresco-asar-contract-'));
 try{
  const source=join(root,'source'),archive=join(root,'fixture.asar');
  await mkdir(join(source,'dist','assets'),{recursive:true});
  const bytes=Buffer.from([0,255,1,128,45,10]);
  await writeFile(join(source,'dist','assets','fixture.bin'),bytes);
  await createPackage(source,archive);
  assert.ok(listPackage(archive).map(s=>s.replace(/\\/g,'/').replace(/^\//,'')).includes('dist/assets/fixture.bin'));
  assert.deepEqual(extractDistMember(archive,'dist/assets/fixture.bin'),bytes);
  assert.throws(()=>extractDistMember(archive,'dist/assets/missing.bin'));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('unsafe and ambiguous archive member paths refused',()=>{
 for(const name of ['../dist/a','dist/../a','dist//a','dist/./a','dist/a/','dist/a\\b','dist/C:/a','/dist/a','dist/a\0b','dist/'])
  assert.throws(()=>nativeArchiveMember(name),/INVALID_DIST_MEMBER/);
});
