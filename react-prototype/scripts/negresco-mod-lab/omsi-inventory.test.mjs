import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inventoryFixtureOmsiMod as inspect} from './omsi-inventory.mjs';
const refuse=/^Error: NEGRESCO_OMSI_INVENTORY_REFUSED$/;
const f=(path,bytes='x')=>({path,kind:'file',bytes:Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes)});
const d=path=>({path,kind:'directory',bytes:null});
const input=(entries,patch={})=>({scope:'synthetic-fixture',entries,maxReportBytes:262144,...patch});
const run=entries=>inspect(input(entries));
test('vehicle package groups definition, model, script, sound and texture role hints',()=>{
 const r=run([f('Vehicles/Torino/a.bus'),f('Vehicles/Torino/Model/a.o3d'),f('Vehicles/Torino/Script/a.osc'),f('Vehicles/Torino/Sound/a.wav'),f('Vehicles/Torino/Texture/a.dds')]);
 assert.equal(r.summary.packages,1);assert.equal(r.summary.files,5);
 assert.deepEqual(r.packages[0].roles,{audio:1,model:1,script:1,texture:1,'vehicle-definition':1});
 assert.deepEqual(r.packages[0].vehicleDefinitions,['Vehicles/Torino/a.bus']);
});
test('multiple variants in one vehicle package remain distinct candidates',()=>{
 const r=run([f('Vehicles/Torino/a.bus'),f('Vehicles/Torino/b.bus'),f('Vehicles/Torino/c.ovh')]);assert.equal(r.summary.vehicleDefinitionCandidates,3);
});
test('nested definitions are role hints but not direct root candidates',()=>{
 const r=run([f('Vehicles/Torino/backup/a.bus')]);assert.equal(r.summary.vehicleDefinitionCandidates,0);assert.equal(r.files[0].roleHint,'vehicle-definition');
});
test('maps scenery and splines classified independently',()=>{
 const r=run([f('Maps/Test/tile.map'),f('Sceneryobjects/Props/a.sco'),f('Splines/Roads/a.sli')]);assert.deepEqual(r.packages.map(p=>p.kind),['map','scenery','spline']);
});
test('unknown and shared paths remain ungrouped',()=>{
 const r=run([f('Fonts/test.txt'),f('Vehicles/readme.txt'),f('readme.txt')]);assert.equal(r.summary.packages,0);assert.equal(r.summary.ungroupedFiles,3);
});
test('empty explicit package is represented without missing-file claims',()=>{
 const r=run([d('Vehicles/Torino')]);assert.equal(r.packages[0].files,0);assert.equal(r.summary.files,0);
});
test('category directory alone is not a package',()=>{assert.equal(run([d('Vehicles')]).summary.packages,0);});
test('case insensitive classification preserves exact original path',()=>{
 const r=run([f('vehicles/Test/A.BUS')]);assert.equal(r.packages[0].path,'vehicles/Test');assert.equal(r.files[0].extension,'bus');assert.equal(r.summary.vehicleDefinitionCandidates,1);
});
test('extension only never verifies a model or game identity',()=>{
 const r=run([f('Vehicles/T/Model/a.o3d')]);assert.equal(r.files[0].signatureStatus,'extension-hint-only');assert.equal(r.files[0].fullFormatValidated,false);assert.equal(r.gameIdentityVerified,false);
});
test('recognized conflicting binary signature is distinguished from path role',()=>{
 const b=Buffer.alloc(128);b.write('DDS ');b.writeUInt32LE(124,4);b.writeUInt32LE(1,12);b.writeUInt32LE(1,16);b.writeUInt32LE(32,76);
 const r=run([f('Vehicles/T/Sound/a.wav',b)]);assert.equal(r.files[0].signatureFormat,'dds');assert.equal(r.files[0].roleHint,'audio');assert.equal(r.files[0].extensionMatch,false);assert.equal(r.summary.signatureMismatches,1);
});
test('unrecognized extension is retained as other without inventing format',()=>{
 const r=run([f('Vehicles/T/a.xyz')]);assert.equal(r.files[0].roleHint,'other');assert.equal(r.files[0].signatureFormat,null);
});
test('file hashes bind actual bytes and report digest',()=>{
 const e=f('Vehicles/T/a.bus','abc'),r=run([e]);assert.equal(r.files[0].sha256,createHash('sha256').update('abc').digest('hex'));
 const {inventoryDigest,...body}=r;assert.equal(inventoryDigest,createHash('sha256').update(JSON.stringify(body)).digest('hex'));
 e.bytes[0]=0;assert.notEqual(run([e]).inventoryDigest,inventoryDigest);
});
test('input ordering does not change canonical output',()=>{
 const entries=[f('Vehicles/B/a.bus'),d('Vehicles/A'),f('Vehicles/A/b.bus')];assert.deepEqual(run(entries),run([...entries].reverse()));
});
test('duplicate and case-colliding paths refused',()=>{
 for(const entries of [[f('Vehicles/T/a.bus'),f('Vehicles/T/a.bus')],[f('Vehicles/T/a.bus'),f('vehicles/T/b.bus')]])assert.throws(()=>run(entries),refuse);
});
test('traversal absolute and reserved names rejected by existing index',()=>{
 for(const path of ['../a.bus','/Vehicles/T/a.bus','Vehicles/T/CON.bus','Vehicles\\\\T\\\\a.bus'])assert.throws(()=>run([f(path)]),refuse);
});
test('file-directory conflict refused',()=>{assert.throws(()=>run([f('Vehicles/T'),f('Vehicles/T/a.bus')]),refuse);});
test('entry and byte limits fail closed',()=>{
 assert.throws(()=>run(Array.from({length:257},(_,i)=>f('Vehicles/T/'+i+'.bus'))),refuse);
 assert.throws(()=>run([f('a.bin',Buffer.alloc(16*1024*1024+1))]),refuse);
});
test('report limit independent from input size',()=>{assert.throws(()=>inspect(input([f('Vehicles/T/a.bus')],{maxReportBytes:1})),refuse);});
test('real scope authority and arbitrary fields rejected',()=>{
 for(const patch of [{scope:'real-mod'},{operationsEnabled:true},{maxReportBytes:0}])assert.throws(()=>inspect(input([],patch)),refuse);
});
test('entry accessors rejected without reading them',()=>{
 let called=false;const e=f('Vehicles/T/a.bus');Object.defineProperty(e,'bytes',{enumerable:true,get(){called=true;return Buffer.alloc(0);}});
 assert.throws(()=>run([e]),refuse);assert.equal(called,false);
});
test('empty inventory remains immutable and never certifies compatibility',()=>{
 const r=run([]);assert.equal(r.summary.files,0);for(const k of ['gameIdentityVerified','fullAnalysisComplete','compatibilityVerified','realReadsPerformed','operationsEnabled'])assert.equal(r[k],false);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.summary)&&Object.isFrozen(r.packages));
 const v=run([f('Vehicles/T/a.bus')]);assert.ok(Object.isFrozen(v.packages[0].roles)&&Object.isFrozen(v.files[0]));
});
