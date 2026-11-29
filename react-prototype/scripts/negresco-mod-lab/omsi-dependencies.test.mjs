import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {analyzeFixtureOmsiDependencies as analyze} from './omsi-dependencies.mjs';
const refuse=/^Error: NEGRESCO_OMSI_DEPENDENCIES_REFUSED$/;
const prefix='Vehicles/Torino/';
const f=(path,bytes,cfgKind=null)=>({path:prefix+path,bytes:Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes),cfgKind});
const files=()=>[
 f('a.bus','[model]\nModel/a.cfg\n[sound]\nSound/a.cfg\n[script]\n1\nScript/main.osc'),
 f('b.bus','[model]\nModel/a.cfg\n[sound]\nSound/b.cfg\n[script]\n1\nScript/main.osc'),
 f('Model/a.cfg','[mesh]\nbody.o3d','model'),
 f('Sound/a.cfg','[sound]\nengine.wav','sound'),f('Sound/b.cfg','[sound]\nother.wav','sound'),
 f('Sound/engine.wav',Buffer.alloc(1)),f('Script/main.osc','{frame}'),f('unused.txt','unused')
];
const input=(fs=files(),patch={})=>({scope:'synthetic-fixture',packagePath:'Vehicles/Torino',files:fs,encoding:'utf-8',textureRoots:[],limits:{maxReferences:64,maxReportBytes:262144},...patch});
const run=(fs=files(),patch={})=>analyze(input(fs,patch));
const node=(r,p)=>r.nodes.find(n=>n.path===prefix+p);
const edge=(r,p)=>r.edges.find(e=>e.reference===p);
test('both direct variants become distinct roots',()=>{
 const r=run();assert.deepEqual(r.variants.map(v=>v.path),[prefix+'a.bus',prefix+'b.bus']);assert.equal(r.summary.variants,2);
});
test('shared model config and script attributed to both variants',()=>{
 const r=run();for(const p of ['Model/a.cfg','Script/main.osc']){assert.equal(node(r,p).sharedByVariants,true);assert.deepEqual(node(r,p).affectedVariants,[prefix+'a.bus',prefix+'b.bus']);}assert.equal(r.summary.sharedFiles,2);
});
test('missing shared mesh affects both variants without fabricated target node',()=>{
 const r=run(),e=edge(r,'body.o3d');assert.equal(e.status,'missing');assert.equal(e.targetLocation,null);assert.equal(node(r,'Model/body.o3d'),undefined);assert.deepEqual(e.affectedVariants,[prefix+'a.bus',prefix+'b.bus']);
});
test('missing unique audio affects only its own variant',()=>{
 const r=run(),e=edge(r,'other.wav');assert.equal(e.status,'missing');assert.deepEqual(e.affectedVariants,[prefix+'b.bus']);
});
test('matched but unreadable audio remains separate from missing audio',()=>{
 const r=run();assert.equal(edge(r,'engine.wav').status,'matched');assert.equal(node(r,'Sound/engine.wav').status,'invalid-or-unsupported');assert.equal(r.summary.unreadableFiles,1);
});
test('scripts are indexed only, not interpreted or executed',()=>{
 const r=run();assert.equal(node(r,'Script/main.osc').status,'indexed-only');assert.equal(r.scriptsExecuted,false);assert.equal(r.summary.indexedOnlyFiles,1);
});
test('unreached files are not classified as safe to delete',()=>{
 const r=run();assert.deepEqual(r.unreachedSelectedFiles,[prefix+'unused.txt']);assert.equal(r.allDependenciesKnown,false);
});
test('other vehicle package is not automatically selected as root',()=>{
 const fs=files();fs.push({path:'Vehicles/Other/a.bus',bytes:Buffer.from('[script]\n0'),cfgKind:null});
 const r=run(fs);assert.equal(r.variants.length,2);assert.ok(!r.nodes.some(n=>n.path==='Vehicles/Other/a.bus'));assert.ok(!r.unreachedSelectedFiles.includes('Vehicles/Other/a.bus'));
});
test('case mismatched path does not become a matched node',()=>{
 const fs=files();fs.find(f=>f.path===prefix+'Sound/engine.wav').path=prefix+'Sound/Engine.wav';
 const r=run(fs);assert.equal(edge(r,'engine.wav').status,'case-mismatch');assert.equal(edge(r,'engine.wav').targetLocation,null);assert.equal(node(r,'Sound/Engine.wav'),undefined);
});
test('explicit cfg kind mismatch is not silently resolved',()=>{
 const fs=files();fs.find(f=>f.path===prefix+'Model/a.cfg').cfgKind='sound';
 const r=run(fs);assert.equal(edge(r,'Model/a.cfg').status,'kind-mismatch');assert.equal(node(r,'Model/a.cfg'),undefined);
});
test('variant metrics count affected references independently',()=>{
 const r=run(),[a,b]=r.variants;
 assert.equal(a.unmatchedReferences,1);assert.equal(b.unmatchedReferences,2);assert.equal(a.unreadableFiles,1);assert.equal(b.unreadableFiles,0);
 assert.equal(a.sharedFiles,2);assert.equal(b.sharedFiles,2);
});
test('texture candidate resolution uses only declared search roots',()=>{
 const n=Buffer.from('body.dds'),o3d=Buffer.concat([Buffer.from([0x84,0x19,1,0x17,1,0]),Buffer.alloc(32),Buffer.from([0x49,0,0,0x26,1,0]),Buffer.alloc(44),Buffer.from([n.length]),n,Buffer.from([0x79]),Buffer.alloc(64)]);
 const fs=[f('a.bus','[model]\nModel/a.cfg'),f('Model/a.cfg','[mesh]\nbody.o3d','model'),f('Model/body.o3d',o3d),{path:'Vehicles/Other/Texture/body.dds',bytes:Buffer.alloc(1),cfgKind:null}];
 assert.equal(edge(run(fs),'body.dds').status,'search-policy-unresolved');
 const r=run(fs,{textureRoots:['Vehicles/Other/Texture']});assert.equal(edge(r,'body.dds').targetLocation,'other-package');assert.equal(r.summary.externalPackageFiles,1);
});
test('unreadable root is reported without assuming dependency completeness',()=>{
 const r=run([f('a.bus','[script]\n2\none.osc')]);assert.equal(r.variants[0].unreadableFiles,1);assert.equal(r.allDependenciesKnown,false);
});
test('report hash and node source hash bind original bytes',()=>{
 const fs=files(),r=run(fs),{analysisDigest,...body}=r;
 assert.equal(analysisDigest,createHash('sha256').update(JSON.stringify(body)).digest('hex'));
 assert.equal(node(r,'a.bus').sha256,createHash('sha256').update(fs[0].bytes).digest('hex'));
 fs[0].bytes=Buffer.from('[script]\n0');assert.notEqual(run(fs).analysisDigest,analysisDigest);
});
test('input order does not change the report',()=>{const fs=files();assert.deepEqual(run(fs),run([...fs].reverse()));});
test('missing package and nonvehicle categories fail closed',()=>{
 for(const path of ['Vehicles/Missing','Maps/Test','vehicles/Torino'])assert.throws(()=>run(files(),{packagePath:path}),refuse);
});
test('no direct variants or too many variants refused',()=>{
 assert.throws(()=>run([f('backup/a.bus','[script]\n0')]),refuse);
 assert.throws(()=>run(Array.from({length:33},(_,i)=>f(i+'.bus','[script]\n0'))),refuse);
});
test('invalid cfg declaration and colliding source paths rejected',()=>{
 assert.throws(()=>run([...files(),f('extra.cfg','[mesh]\na.o3d')]),refuse);
 assert.throws(()=>run([...files(),f('A.bus','[script]\n0')]),refuse);
});
test('reference and output budgets enforced independently',()=>{
 for(const limits of [{maxReferences:1,maxReportBytes:262144},{maxReferences:64,maxReportBytes:1}])assert.throws(()=>run(files(),{limits}),refuse);
});
test('rejects real scope, extra authority and source getters',()=>{
 for(const patch of [{scope:'real-mod'},{operationsEnabled:true}])assert.throws(()=>run(files(),patch),refuse);
 let called=false;const fs=files();Object.defineProperty(fs[0],'bytes',{enumerable:true,get(){called=true;return Buffer.alloc(1);}});assert.throws(()=>run(fs),refuse);assert.equal(called,false);
});
test('all reports remain immutable and deny operational authority',()=>{
 const r=run();for(const k of ['allDependenciesKnown','fullAnalysisComplete','compatibilityVerified','runtimeImpactVerified','realReadsPerformed','scriptsExecuted','operationsEnabled'])assert.equal(r[k],false);
 for(const v of [r,r.summary,r.nodes,r.nodes[0],r.nodes[0].affectedVariants,r.edges[0],r.variants[0]])assert.ok(Object.isFrozen(v));
});
