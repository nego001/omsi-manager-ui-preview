import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {analyzeFixtureOmsiAssets as analyze} from './omsi-assets.mjs';
const refuse=/^Error: NEGRESCO_OMSI_ASSETS_REFUSED$/;
const p='Vehicles/Torino/';
const f=(path,bytes,cfgKind=null)=>({path:p+path,bytes:Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes),cfgKind});
function o3d(texture='body.dds'){
 const n=Buffer.from(texture);
 return Buffer.concat([Buffer.from([0x84,0x19,1,0x17,1,0]),Buffer.alloc(32),Buffer.from([0x49,1,0]),Buffer.alloc(8),Buffer.from([0x26,1,0]),Buffer.alloc(44),Buffer.from([n.length]),n,Buffer.from([0x79]),Buffer.alloc(64)]);
}
function dds(){const b=Buffer.alloc(136);b.write('DDS ');for(const [o,v] of [[4,124],[8,0x81007],[12,4],[16,4],[20,8],[28,1],[76,32],[80,4],[108,0x1000]])b.writeUInt32LE(v,o);b.write('DXT1',84);return b;}
function wav(){const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(44100,24);b.writeUInt32LE(176400,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);return b;}
const files=()=>[f('a.bus','[model]\nModel/a.cfg\n[sound]\nSound/a.cfg'),f('b.bus','[model]\nModel/a.cfg'),f('Model/a.cfg','[mesh]\nbody.o3d','model'),f('Model/body.o3d',o3d()),f('Texture/body.dds',dds()),f('Sound/a.cfg','[sound]\nengine.wav','sound'),f('Sound/engine.wav',wav())];
const input=(fs=files(),patch={})=>({scope:'synthetic-fixture',packagePath:'Vehicles/Torino',files:fs,encoding:'utf-8',textureRoots:[p+'Texture'],limits:{maxDependencies:128,maxFindings:128,maxReportBytes:262144},thresholds:{triangles:0,texturePixels:8,audioStoredBytes:32},...patch});
const run=(fs,patch)=>analyze(input(fs,patch));
const asset=(r,s)=>r.assets.find(a=>a.path.endsWith(s));
test('O3D counts and hypothetical geometry buffers use source metadata',()=>{const a=asset(run(),'body.o3d');assert.equal(a.status,'parsed-subset');assert.equal(a.metrics.vertices,1);assert.equal(a.metrics.triangles,1);assert.equal(a.metrics.geometryBufferEstimateBytes,38);assert.equal(a.metrics.repeatedIndexTriangles,1);});
test('DDS block payload distinct from hypothetical RGBA8 bytes',()=>{const a=asset(run(),'body.dds');assert.equal(a.metrics.rgba8EstimateBytes,64);assert.equal(a.metrics.ddsBlockPayloadBytes,8);assert.equal(a.metrics.width,4);});
test('WAV metadata and hypothetical PCM16 bytes',()=>{const a=asset(run(),'engine.wav');assert.equal(a.metrics.channels,2);assert.equal(a.metrics.sampleCount,1);assert.equal(a.metrics.pcm16EstimateBytes,4);});
test('thresholds are explicit review heuristics',()=>{const r=run();assert.deepEqual(r.findings.map(f=>f.code).sort(),['AUDIO_STORED_BYTES_THRESHOLD_EXCEEDED','TEXTURE_PIXEL_THRESHOLD_EXCEEDED','TRIANGLE_THRESHOLD_EXCEEDED']);assert.ok(r.findings.every(f=>f.kind==='review-only'&&!f.runtimeImpactVerified));});
test('threshold equality does not trigger warning',()=>{const r=run(files(),{thresholds:{triangles:1,texturePixels:16,audioStoredBytes:48}});assert.equal(r.findings.length,0);});
test('shared assets counted once in package and once per variant',()=>{const r=run();assert.equal(r.summary.assets,3);assert.equal(r.summary.triangles,1);assert.equal(r.variants[0].assets,3);assert.equal(r.variants[1].assets,2);assert.equal(r.variants[1].pcm16EstimateBytes,0);});
test('unreached package asset inspected without fabricated usage',()=>{const r=run([...files(),f('Texture/unused.dds',dds())]);const a=asset(r,'unused.dds');assert.equal(a.reachability,'not-reached');assert.deepEqual(a.affectedVariants,[]);assert.equal(r.summary.unreachedAssets,1);});
test('outside package unreferenced assets excluded',()=>{const r=run([...files(),{path:'Vehicles/Other/unused.dds',bytes:dds(),cfgKind:null}]);assert.equal(r.summary.assets,3);});
test('explicit texture root allows referenced external asset',()=>{const fs=files();fs[4].path='Vehicles/Other/Texture/body.dds';const r=run(fs,{textureRoots:['Vehicles/Other/Texture']});assert.equal(asset(r,'body.dds').affectedVariants.length,2);});
test('no texture search policy does not fabricate reachable usage',()=>{const a=asset(run(files(),{textureRoots:[]}),'body.dds');assert.equal(a.reachability,'not-reached');assert.deepEqual(a.affectedVariants,[]);});
test('identical contents grouped without authorizing deletion',()=>{const r=run([...files(),f('Texture/copy.dds',dds())]);assert.equal(r.duplicates.length,1);assert.equal(r.duplicates[0].repeatedContentBytes,136);assert.equal(r.duplicates[0].safeToDeleteVerified,false);});
test('different content of same size not considered duplicate',()=>{const b=dds();b[135]=1;assert.equal(run([...files(),f('Texture/copy.dds',b)]).duplicates.length,0);});
test('malformed texture is unknown and contributes no decoded estimate',()=>{const fs=files();fs[4].bytes=Buffer.alloc(1);const r=run(fs);assert.equal(asset(r,'body.dds').metrics,null);assert.equal(r.summary.rgba8EstimateBytes,0);assert.equal(r.summary.unreadable,1);});
test('unreadable audio still has factual stored size review',()=>{const fs=files();fs[6].bytes=Buffer.alloc(49);const r=run(fs);assert.equal(asset(r,'engine.wav').metrics,null);assert.ok(r.findings.some(f=>f.code==='AUDIO_STORED_BYTES_THRESHOLD_EXCEEDED'));});
test('model without texture candidate does not invent dependencies',()=>{const fs=files();fs[3].bytes=o3d('');const r=run(fs);assert.equal(asset(r,'body.dds').reachability,'not-reached');});
test('digest stable across order and bound to all supplied bytes',()=>{const fs=files(),r=run(fs),{analysisDigest,...body}=r;assert.deepEqual(run([...fs].reverse()),r);assert.equal(analysisDigest,createHash('sha256').update(JSON.stringify(body)).digest('hex'));fs[4].bytes[135]=1;assert.notEqual(run(fs).analysisDigest,analysisDigest);});
test('threshold policy bound to report digest',()=>{assert.notEqual(run().analysisDigest,run(files(),{thresholds:{triangles:1,texturePixels:16,audioStoredBytes:48}}).analysisDigest);});
test('independent output finding dependency budgets fail closed',()=>{for(const patch of [{maxDependencies:0},{maxFindings:0},{maxReportBytes:1}]){const x=input();Object.assign(x.limits,patch);assert.throws(()=>analyze(x),refuse);}});
test('invalid scope threshold and injected evidence refused',()=>{for(const patch of [{scope:'real-mod'},{evidence:{}},{thresholds:{triangles:-1,texturePixels:1,audioStoredBytes:1}}])assert.throws(()=>run(files(),patch),refuse);});
test('source getter rejected without invoking it',()=>{const fs=files();let called=false;Object.defineProperty(fs[0],'bytes',{enumerable:true,get(){called=true;return Buffer.alloc(0);}});assert.throws(()=>run(fs),refuse);assert.equal(called,false);});
test('immutable report and no performance or repair certification',()=>{const r=run();for(const k of ['runtimeMemoryVerified','fpsMeasured','compatibilityVerified','safeDeletionVerified','realReadsPerformed','automaticFixPerformed','operationsEnabled'])assert.equal(r[k],false);assert.ok(Object.isFrozen(r.assets[0].metrics)&&Object.isFrozen(r.variants[0]));const empty=run([f('a.bus','[script]\n0')]);assert.equal(empty.summary.assets,0);assert.equal(empty.fullAnalysisComplete,false);});
