import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {diagnoseFixtureOmsiMod as diagnose} from './omsi-diagnostics.mjs';
const refuse=/^Error: NEGRESCO_OMSI_DIAGNOSTICS_REFUSED$/;
const p='Vehicles/Torino/';
const f=(path,bytes,cfgKind=null)=>({path:p+path,bytes:Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes),cfgKind});
const files=()=>[
 f('a.bus','[model]\nModel/a.cfg\n[script]\n1\nScript/common.osc\n[varnamelist]\n1\nScript/a.txt'),
 f('b.bus','[model]\nModel/a.cfg\n[sound]\nSound/b.cfg\n[script]\n1\nScript/common.osc'),
 f('Model/a.cfg','[mesh]\nbody.o3d','model'),f('Sound/b.cfg','[sound]\nother.wav','sound'),
 f('Script/common.osc','{frame}\n(L.L.rpm) (L.S.Timegap)\n{end}'),f('Script/a.txt','rpm'),f('unused.txt','unused')
];
const input=(fs=files(),patch={})=>({scope:'synthetic-fixture',packagePath:'Vehicles/Torino',files:fs,encoding:'utf-8',textureRoots:[],limits:{maxDependencies:128,maxScriptReferences:128,maxScriptFindings:128,maxDiagnostics:128,maxReportBytes:262144},...patch});
const run=(fs=files(),patch={})=>diagnose(input(fs,patch));
const find=(r,code)=>r.diagnostics.find(d=>d.code===code);
test('shared missing mesh receives priority over single-variant missing audio',()=>{
 const r=run();assert.equal(r.diagnostics[0].detail.reference,'body.o3d');assert.equal(r.diagnostics[0].priority,1);assert.deepEqual(r.diagnostics[0].affectedVariants,[p+'a.bus',p+'b.bus']);assert.equal(r.diagnostics[1].detail.reference,'other.wav');
});
test('missing source symbol is scoped to variant and remains warning',()=>{
 const d=find(run(),'NOT_DECLARED_IN_FIXTURE');assert.equal(d.severity,'warning');assert.equal(d.detail.name,'rpm');assert.deepEqual(d.affectedVariants,[p+'b.bus']);
});
test('missing target never gets fabricated evidence hash',()=>{
 const d=run().diagnostics[0];assert.deepEqual(d.origins,[{path:p+'Model/a.cfg',sha256:createHash('sha256').update('[mesh]\nbody.o3d').digest('hex')}]);assert.equal(d.evidence[0].kind,'dependency-edge');
});
test('duplicate edge references deduplicate and retain distinct positions',()=>{
 const fs=files();fs[2].bytes=Buffer.from('[mesh]\nbody.o3d\n[mesh]\nbody.o3d');const r=run(fs),d=r.diagnostics[0];
 assert.equal(d.evidence.length,2);assert.notEqual(d.evidence[0].index,d.evidence[1].index);assert.equal(d.affectedVariants.length,2);
});
test('missing script input not duplicated as a cross-script diagnostic',()=>{
 const fs=files().filter(f=>!f.path.endsWith('/common.osc'));const r=run(fs);
 assert.equal(r.diagnostics.filter(d=>d.code==='MISSING_REFERENCE'&&d.detail.reference==='Script/common.osc').length,2);
 assert.equal(r.diagnostics.filter(d=>d.code==='SCRIPT_SUBSET_REFUSED').length,0);
});
test('case mismatch receives warning rather than missing error',()=>{
 const fs=files();fs.push(f('Model/Body.o3d',Buffer.alloc(1)));const d=find(run(fs),'CASE_MISMATCH');assert.equal(d.severity,'warning');
});
test('explicit cfg role mismatch receives error and review guidance',()=>{
 const fs=files();fs[2].cfgKind='sound';const d=find(run(fs),'CFG_KIND_MISMATCH');assert.equal(d.severity,'error');assert.match(d.recommendation,/model\/sound/);
});
test('matched unreadable audio is unknown rather than proven corruption',()=>{
 const fs=files();fs.push(f('Sound/other.wav',Buffer.alloc(1)));const d=find(run(fs),'UNREADABLE_SUBSET');assert.equal(d.severity,'unknown');assert.match(d.recommendation,/não presuma corrupção/);
});
test('texture search unresolved remains unknown without guessed destination',()=>{
 const n=Buffer.from('body.dds'),o3d=Buffer.concat([Buffer.from([0x84,0x19,1,0x17,1,0]),Buffer.alloc(32),Buffer.from([0x49,0,0,0x26,1,0]),Buffer.alloc(44),Buffer.from([n.length]),n,Buffer.from([0x79]),Buffer.alloc(64)]);
 const fs=[f('a.bus','[model]\nModel/a.cfg'),f('Model/a.cfg','[mesh]\nbody.o3d','model'),f('Model/body.o3d',o3d)];
 const d=find(run(fs),'SEARCH_POLICY_UNRESOLVED');assert.equal(d.detail.target,null);assert.equal(d.severity,'unknown');
});
test('ambiguous texture candidates remain visible without choosing a winner',()=>{
 const n=Buffer.from('body.dds'),o3d=Buffer.concat([Buffer.from([0x84,0x19,1,0x17,1,0]),Buffer.alloc(32),Buffer.from([0x49,0,0,0x26,1,0]),Buffer.alloc(44),Buffer.from([n.length]),n,Buffer.from([0x79]),Buffer.alloc(64)]);
 const fs=[f('a.bus','[model]\nModel/a.cfg'),f('Model/a.cfg','[mesh]\nbody.o3d','model'),f('Model/body.o3d',o3d),f('Texture/body.dds',Buffer.alloc(1)),f('Other/body.dds',Buffer.alloc(1))];
 const d=find(run(fs,{textureRoots:[p+'Texture',p+'Other']}),'AMBIGUOUS_REFERENCE');assert.deepEqual(d.detail.candidates,[p+'Other/body.dds',p+'Texture/body.dds']);assert.equal(d.detail.target,null);
});
test('duplicate declarations and structural findings preserve static evidence',()=>{
 const fs=files();fs[5].bytes=Buffer.from('rpm\nrpm');fs[4].bytes=Buffer.from('{frame}\n(L.L.rpm)\n{if}\n{end}');const r=run(fs);
 assert.equal(find(r,'DUPLICATE_DECLARATION').detail.name,'rpm');assert.equal(find(r,'SCRIPT_STRUCTURE_REVIEW').detail.staticCode,'UNCLOSED_CONDITIONAL');
});
test('script subset refusal is a coverage limitation',()=>{
 const fs=files();fs[4].bytes=Buffer.from([255]);const r=run(fs);assert.equal(r.summary.analyzedScriptVariants,0);assert.equal(find(r,'SCRIPT_SUBSET_REFUSED').severity,'unknown');
});
test('conflicting script declaration role is not silently selected',()=>{
 const fs=[f('a.bus','[script]\n1\nScript/a.osc\n[varnamelist]\n1\nScript/a.txt\n[stringvarnamelist]\n1\nScript/a.txt'),f('Script/a.osc','{frame}\n{end}'),f('Script/a.txt','rpm')];
 const d=find(run(fs),'SCRIPT_ROLE_CONFLICT');assert.deepEqual(d.detail.kinds,['numeric-list','string-list']);assert.equal(d.severity,'warning');
});
test('system variable does not create missing symbol warning',()=>{
 const r=run([f('a.bus','[script]\n1\nScript/a.osc'),f('Script/a.osc','{frame}\n(L.S.Timegap)\n{end}')]);assert.equal(r.summary.diagnostics,0);assert.equal(r.compatibilityVerified,false);
});
test('unreached file is not recommended for deletion',()=>{
 const r=run();assert.deepEqual(r.unreachedSelectedFiles,[p+'unused.txt']);assert.equal(r.diagnostics.some(d=>d.origins.some(o=>o.path.endsWith('unused.txt'))),false);
});
test('variant counts agree with diagnostic membership and unique totals',()=>{
 const r=run();assert.equal(r.summary.errors+r.summary.warnings+r.summary.unknown,r.summary.diagnostics);
 for(const v of r.variants)assert.equal(v.diagnosticCount,r.diagnostics.filter(d=>d.affectedVariants.includes(v.path)).length);
});
test('same input ordering produces stable report digest',()=>{
 const fs=files(),r=run(fs),{analysisDigest,...body}=r;assert.deepEqual(run([...fs].reverse()),r);assert.equal(analysisDigest,createHash('sha256').update(JSON.stringify(body)).digest('hex'));
 fs[5].bytes=Buffer.from('speed');assert.notEqual(run(fs).analysisDigest,analysisDigest);
});
test('all recommendations remain manual with no authority',()=>{
 const r=run();assert.equal(r.recommendationMode,'manual-review-only');for(const k of ['fullAnalysisComplete','compatibilityVerified','runtimeImpactVerified','scriptsExecuted','realReadsPerformed','automaticFixPerformed','operationsEnabled'])assert.equal(r[k],false);
 assert.ok(r.diagnostics.every(d=>!d.automaticFixAvailable&&!d.runtimeImpactVerified&&d.recommendation.length>0));
});
test('independent budgets refuse instead of returning truncated success',()=>{
 for(const patch of [{maxDiagnostics:1},{maxDependencies:0},{maxScriptReferences:0},{maxScriptFindings:0},{maxReportBytes:1}]){
  const x=input();Object.assign(x.limits,patch);assert.throws(()=>diagnose(x),refuse);
 }
});
test('reject real scope caller evidence and getters',()=>{
 for(const patch of [{scope:'real-mod'},{diagnostics:[]},{operationsEnabled:true}])assert.throws(()=>run(files(),patch),refuse);
 let called=false;const fs=files();Object.defineProperty(fs[0],'bytes',{enumerable:true,get(){called=true;return Buffer.alloc(0);}});assert.throws(()=>run(fs),refuse);assert.equal(called,false);
});
test('immutable report and evidence; empty findings are not certification',()=>{
 const r=run();for(const v of [r,r.summary,r.diagnostics,r.diagnostics[0],r.diagnostics[0].evidence[0],r.diagnostics[0].origins[0]])assert.ok(Object.isFrozen(v));
 const clean=run([f('a.bus','[script]\n0')]);assert.equal(clean.summary.diagnostics,0);assert.equal(clean.fullAnalysisComplete,false);
});
