import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,readdir,rename,mkdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {rehearseNativeWavPublication as publish} from '../local-native-audio-export-lab.mjs';
function wav(){const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);b.writeInt16LE(1234,44);return b;}
async function setup(t){const trustedRoot=await mkdtemp(join(tmpdir(),'negresco-native-audio-test-'));t.after(()=>rm(trustedRoot,{recursive:true,force:true}));const b=wav();return {trustedRoot,bytes:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),expectedSha256:createHash('sha256').update(b).digest('hex'),isCurrent:()=>true,choose:async x=>x.defaultPath};}
test('R05.3A isolated native WAV publication verifies exact bytes and unique output paths',async t=>{const x=await setup(t),a=await publish(x),b=await publish(x);assert.equal(a.status,'verified-copy');assert.notEqual(a.outputPath,b.outputPath);assert.deepEqual(await readFile(a.outputPath),wav());assert.equal(a.operationsEnabled,false);assert.equal(a.sha256,x.expectedSha256);});
test('R05.3A cancellation and stale consent refuse publication',async t=>{const x=await setup(t);assert.equal((await publish({...x,choose:async()=>null})).status,'cancelled');assert.deepEqual(await readdir(x.trustedRoot),[]);let live=true;await assert.rejects(publish({...x,isCurrent:()=>live,choose:async p=>{live=false;return p.defaultPath;}}));});
test('R05.3A rejects alternate destination and refuses overwrite of existing file',async t=>{const x=await setup(t),outside=join(x.trustedRoot,'existing.wav');await writeFile(outside,'original');await assert.rejects(publish({...x,choose:async()=>outside}));assert.equal(await readFile(outside,'utf8'),'original');let collision;await assert.rejects(publish({...x,choose:async p=>{collision=p.defaultPath;await writeFile(collision,'existing');return collision;}}));assert.equal(await readFile(collision,'utf8'),'existing');});
test('R05.3A rejects digest mismatch and invalid WAV before native selection',async t=>{const x=await setup(t);let calls=0;const choose=async()=>{calls++;return null;};await assert.rejects(publish({...x,expectedSha256:'0'.repeat(64),choose}));await assert.rejects(publish({...x,bytes:new ArrayBuffer(44),choose}));assert.equal(calls,0);assert.deepEqual(await readdir(x.trustedRoot),[]);});

test('R05.3B cross-platform lab refuses directory substitution during selection',async t=>{
 const x=await setup(t);let original,replacement;
 await assert.rejects(publish({...x,choose:async p=>{
  original=p.defaultPath;const parent=join(original,'..');const retired=parent+'-retired';
  await rename(parent,retired);await mkdir(parent);replacement=p.defaultPath;await writeFile(replacement,'replacement-sentinel');return original;
 }}));assert.equal(await readFile(replacement,'utf8'),'replacement-sentinel');
});
test('R05.3B cross-platform lab refuses link or junction substitution during selection',async t=>{
 const x=await setup(t),outside=join(x.trustedRoot,'outside');await mkdir(outside);const sentinel=join(outside,'negresco-export.wav');await writeFile(sentinel,'untouched');
 await assert.rejects(publish({...x,choose:async p=>{
  const parent=join(p.defaultPath,'..');await rename(parent,parent+'-retired');await symlink(outside,parent,process.platform==='win32'?'junction':'dir');return p.defaultPath;
 }}));assert.equal(await readFile(sentinel,'utf8'),'untouched');
});
