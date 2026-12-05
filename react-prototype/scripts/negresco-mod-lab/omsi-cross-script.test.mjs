import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {analyzeFixtureOmsiCrossScripts as analyze} from './omsi-cross-script.mjs';
const refuse=/^Error: NEGRESCO_OMSI_CROSS_SCRIPT_REFUSED$/;
const p='Vehicles/Torino/';
const f=(path,bytes,cfgKind=null)=>({path:p+path,bytes:Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes),cfgKind});
const files=()=>[
 f('a.bus','[script]\n2\nScript/common.osc\nScript/a.osc\n[varnamelist]\n1\nScript/a.txt'),
 f('b.bus','[script]\n1\nScript/common.osc\n[varnamelist]\n1\nScript/b.txt'),
 f('Script/common.osc','{frame}\n(L.L.rpm) (M.L.shift) (L.S.Timegap)\n{end}'),
 f('Script/a.osc','{macro:shift}\n(M.L.helper)\n{end}\n{macro:helper}\n{end}'),
 f('Script/a.txt','rpm'),f('Script/b.txt','speed'),f('Script/unused.txt','rpm')
];
const input=(fs=files(),patch={})=>({scope:'synthetic-fixture',packagePath:'Vehicles/Torino',files:fs,encoding:'utf-8',textureRoots:[],limits:{maxDependencies:128,maxScriptReferences:128,maxScriptFindings:128,maxReportBytes:262144},...patch});
const run=(fs=files(),patch={})=>analyze(input(fs,patch));
const ref=(v,n)=>v.references.find(r=>r.name===n);
test('shared script resolves local variable independently per variant',()=>{
 const [a,b]=run().variants;assert.equal(ref(a,'rpm').status,'declared-in-fixture');assert.equal(ref(b,'rpm').status,'not-declared-in-fixture');
});
test('macro in variant A cannot resolve calls in B',()=>{
 const [a,b]=run().variants;assert.equal(ref(a,'shift').status,'declared-in-fixture');assert.equal(ref(b,'shift').status,'not-declared-in-fixture');
});
test('unused declaration file cannot mask a missing symbol',()=>{
 const b=run().variants[1];assert.ok(!b.sources.some(s=>s.path.endsWith('unused.txt')));assert.equal(ref(b,'rpm').status,'not-declared-in-fixture');
});
test('macro to macro call maps exact declaration and caller when unambiguous',()=>{
 const a=run().variants[0],m=a.macroCalls.find(c=>c.targetName==='helper');
 assert.deepEqual(m.caller,{name:'shift',path:p+'Script/a.osc',line:1});assert.equal(m.declaredAt[0].line,4);assert.equal(m.executionVerified,false);
});
test('frame call does not fabricate macro caller',()=>{const a=run().variants[0];assert.equal(a.macroCalls.find(c=>c.targetName==='shift').caller,null);});
test('same-line multiple blocks do not infer a unique caller',()=>{
 const fs=[f('a.bus','[script]\n1\nScript/a.osc'),f('Script/a.osc','{macro:a} (M.L.b) {end} {macro:b} {end}')];
 assert.equal(run(fs).variants[0].macroCalls[0].caller,null);
});
test('missing declaration file is distinguished from a missing symbol',()=>{
 const fs=files().filter(f=>!f.path.endsWith('/b.txt')),b=run(fs).variants[1];
 assert.equal(b.status,'analyzed-with-missing-inputs');assert.equal(b.missingInputs[0].role,'variables');assert.equal(ref(b,'rpm').status,'not-declared-in-fixture');
});
test('missing script never becomes a source',()=>{
 const fs=files().filter(f=>!f.path.endsWith('/common.osc')),b=run(fs).variants[1];
 assert.equal(b.status,'no-matched-script');assert.equal(b.missingInputs[0].role,'script');assert.equal(b.scriptDigest,null);
});
test('same referenced file with conflicting declaration roles is not guessed',()=>{
 const fs=[f('a.bus','[script]\n1\nScript/a.osc\n[varnamelist]\n1\nScript/a.txt\n[stringvarnamelist]\n1\nScript/a.txt'),f('Script/a.osc','{frame}\n{end}'),f('Script/a.txt','rpm')];
 const a=run(fs).variants[0];assert.equal(a.status,'conflicting-source-roles');assert.deepEqual(a.roleConflicts[0].kinds,['numeric-list','string-list']);assert.equal(a.scriptDigest,null);
});
test('duplicate references to same script are deduplicated',()=>{
 const fs=[f('a.bus','[script]\n2\nScript/a.osc\nScript/a.osc'),f('Script/a.osc','{frame}\n{end}')];
 const a=run(fs).variants[0];assert.equal(a.sources.length,1);assert.equal(a.status,'analyzed-subset');
});
test('system symbol remains unverified for both variants',()=>{for(const v of run().variants)assert.equal(ref(v,'Timegap').status,'simulator-unverified');});
test('shared finding is grouped with both variant paths',()=>{
 const fs=files();fs[2].bytes=Buffer.from('{frame}\n(L.L.missing)\n{end}');
 const r=run(fs),v=r.findings.find(f=>f.name==='missing');assert.deepEqual(v.affectedVariants,[p+'a.bus',p+'b.bus']);
});
test('variant-specific finding does not claim impact on the other variant',()=>{
 const r=run(),v=r.findings.find(f=>f.name==='rpm');assert.deepEqual(v.affectedVariants,[p+'b.bus']);
});
test('ambiguous macro declaration never invents a target',()=>{
 const fs=files();fs[3].bytes=Buffer.from('{macro:shift}\n{end}\n{macro:shift}\n{end}');
 const a=run(fs).variants[0];assert.equal(ref(a,'shift').status,'ambiguous-declaration');assert.equal(a.macroCalls[0].declaredAt.length,2);
});
test('unsupported script bytes mark subset refused without success claims',()=>{
 const fs=files();fs[2].bytes=Buffer.from([255]);const r=run(fs);
 assert.equal(r.summary.analyzedVariants,0);assert.ok(r.variants.every(v=>v.status==='script-subset-refused'&&v.scriptDigest===null));
});
test('case mismatch in declaration path is not treated as matched',()=>{
 const fs=files();fs[4].path=p+'Script/A.txt';const a=run(fs).variants[0];
 assert.equal(a.missingInputs[0].status,'case-mismatch');assert.equal(ref(a,'rpm').status,'not-declared-in-fixture');
});
test('constants and string lists come from their actual reference roles',()=>{
 const fs=[f('a.bus','[script]\n1\nScript/a.osc\n[constfile]\n1\nScript/c.txt\n[stringvarnamelist]\n1\nScript/s.txt'),f('Script/a.osc','{frame}\n(C.L.limit) (L.$.name)\n{end}'),f('Script/c.txt','[const]\nlimit\n2000'),f('Script/s.txt','name')];
 assert.ok(run(fs).variants[0].references.every(r=>r.status==='declared-in-fixture'));
});
test('report digest stable on ordering and bound to supplied data',()=>{
 const fs=files(),r=run(fs),{analysisDigest,...body}=r;assert.deepEqual(run([...fs].reverse()),r);
 assert.equal(analysisDigest,createHash('sha256').update(JSON.stringify(body)).digest('hex'));fs[5].bytes=Buffer.from('rpm');assert.notEqual(run(fs).analysisDigest,analysisDigest);
});
test('aggregate reference finding and report budgets refuse independently',()=>{
 for(const patch of [{maxDependencies:0},{maxScriptReferences:1},{maxScriptFindings:0},{maxReportBytes:1}]){
  const x=input();Object.assign(x.limits,patch);assert.throws(()=>analyze(x),refuse);
 }
});
test('wrong scope, extra authority and getters rejected',()=>{
 for(const patch of [{scope:'real-mod'},{operationsEnabled:true}])assert.throws(()=>run(files(),patch),refuse);
 let called=false;const fs=files();Object.defineProperty(fs[0],'bytes',{enumerable:true,get(){called=true;return Buffer.alloc(0);}});assert.throws(()=>run(fs),refuse);assert.equal(called,false);
});
test('report is immutable and never certifies runtime impact',()=>{
 const r=run();for(const k of ['completeGrammarVerified','allDeclarationsKnown','runtimeImpactVerified','compatibilityVerified','scriptsExecuted','realReadsPerformed','operationsEnabled'])assert.equal(r[k],false);
 for(const v of [r,r.summary,r.variants[0],r.variants[0].sources[0],r.findings[0].affectedVariants])assert.ok(Object.isFrozen(v));
});
