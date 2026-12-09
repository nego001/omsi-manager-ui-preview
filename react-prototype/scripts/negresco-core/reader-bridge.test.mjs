import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixtureReaderBridge as bridge} from './reader-bridge.mjs';
const refuse=/CORE_FIXTURE_READER_REFUSED/;
const create=()=>bridge({scope:'synthetic-fixture',maxJobs:8});
const request=()=>({scope:'synthetic-fixture',roots:['a.sui'],files:[{path:'a.sui',bytes:Buffer.from('@include "missing.sui"'),cfgKind:null}],encoding:'utf-8',textureRoots:[],limits:{maxBytes:8192,maxEntries:16,maxReferences:16,maxGraphBytes:65536,maxFindings:16,maxReportBytes:65536},budget:{bytes:8192,entries:16,steps:128,depth:32,durationMs:10000}});
test('bridge delivers actual reader findings and an incomplete Core snapshot',async()=>{
 const b=create(),r=await b.analyze(request());assert.equal(r.state,'fixture-report-ready');
 assert.equal(r.report.fusion.findings[0].code,'MISSING_REFERENCE');
 assert.equal(r.report.snapshot.sourceDigest,r.report.fusion.graphDigest);
 assert.equal(r.report.snapshot.status,'incomplete');assert.equal(r.report.snapshot.gameCandidate,null);
 for(const p of Object.values(r.report.projections)){assert.equal(p.snapshotId,r.report.snapshot.snapshotId);assert.equal(p.operationsEnabled,false);}
 for(const k of ['cacheEligible','persistencePerformed','realSecurityGateVerified','realReadsPerformed','operationsEnabled','productionIntegrated'])assert.equal(r.report[k],false);
 assert.equal(b.status().active,false);b.dispose();
});
test('bridge logical budget preflight denies oversized requests without report',async()=>{
 for(const patch of [{bytes:1},{steps:1},{depth:0}]){
  const b=create(),x=request();Object.assign(x.budget,patch);
  const r=await b.analyze(x);assert.equal(r.state,'budget-refused');assert.equal(r.report,null);b.dispose();
 }
});
test('reader refusal and report caps cannot publish a partial report',async()=>{
 for(const change of [x=>x.files[0].path='../a.sui',x=>x.limits.maxFindings=0,x=>x.limits.maxReportBytes=1]){
  const b=create(),x=request();change(x);const r=await b.analyze(x);
  assert.equal(r.state,'failed');assert.equal(r.report,null);b.dispose();
 }
});
test('cancellation before dispatch suppresses report and permits a fresh job',async()=>{
 const b=create(),pending=b.analyze(request());assert.equal(b.cancel(),true);
 const r=await pending;assert.equal(r.state,'cancelled');assert.equal(r.report,null);
 assert.equal((await b.analyze(request())).state,'fixture-report-ready');b.dispose();
});
test('input buffers copied before queue dispatch and output deterministic',async()=>{
 const b=create(),x=request(),pending=b.analyze(x);x.files[0].bytes.fill(0);
 const r=await pending,s=await b.analyze(request());assert.deepEqual(r,s);assert.ok(Object.isFrozen(r.report)&&Object.isFrozen(r.report.projections));b.dispose();
});
test('single-flight, job cap and closed bridge enforced',async()=>{
 const b=bridge({scope:'synthetic-fixture',maxJobs:1}),p=b.analyze(request());
 await assert.rejects(b.analyze(request()),refuse);assert.throws(()=>b.dispose(),refuse);await p;
 await assert.rejects(b.analyze(request()),refuse);assert.equal(b.dispose(),true);assert.equal(b.dispose(),false);
 await assert.rejects(b.analyze(request()),refuse);
});
test('real scope, forged evidence and accessor fields denied',async()=>{
 const b=create();await assert.rejects(b.analyze({...request(),scope:'real-mod'}),refuse);
 await assert.rejects(b.analyze({...request(),snapshot:{operationsEnabled:true}}),refuse);
 let called=false;const x=request();Object.defineProperty(x,'files',{get(){called=true;return []}});
 await assert.rejects(b.analyze(x),refuse);assert.equal(called,false);assert.equal(b.status().acceptedJobs,0);b.dispose();
});

test('issued report integrity checks reject copies and foreign bridge reports',async()=>{
 const a=create(),b=create(),r=(await a.analyze(request())).report;
 assert.equal(a.verify(r),true);assert.equal(b.verify(r),false);
 assert.equal(a.verify({...r}),false);assert.equal(a.verify(JSON.parse(JSON.stringify(r))),false);
 let invoked=false;const fake={get bridgeDigest(){invoked=true;return r.bridgeDigest}};
 assert.equal(a.verify(fake),false);assert.equal(invoked,false);
 assert.throws(()=>a.project({...r},{sector:'library',offset:0,limit:0}),refuse);
 a.dispose();assert.equal(a.verify(r),false);b.dispose();
});
test('diagnostics projection paginates stable findings with shared identity',async()=>{
 const b=create(),x=request();x.files[0].bytes=Buffer.from('@include "one.sui"\n@include "two.sui"\n@include "three.sui"');
 const r=(await b.analyze(x)).report,p=b.project(r,{sector:'diagnostics',offset:0,limit:2});
 assert.equal(p.total,3);assert.equal(p.nextOffset,2);assert.equal(p.findings.length,2);
 const q=b.project(r,{sector:'diagnostics',offset:p.nextOffset,limit:2});
 assert.equal(q.nextOffset,null);assert.deepEqual([...p.findings,...q.findings],r.fusion.findings);
 assert.equal(q.bridgeDigest,r.bridgeDigest);assert.equal(q.core.snapshotId,r.snapshot.snapshotId);
 assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.findings));b.dispose();
});
test('sector projections disclose only allowed evidence and never authorize actions',async()=>{
 const b=create(),r=(await b.analyze(request())).report;
 for(const sector of ['library','planner','studio']){
  const p=b.project(r,{sector,offset:0,limit:0});assert.equal(p.operationsEnabled,false);
  assert.equal(Object.hasOwn(p,'findings'),false);assert.equal(Object.hasOwn(p,'summary'),sector==='library');
  assert.equal(p.core.snapshotId,r.snapshot.snapshotId);
  if(sector==='planner')assert.equal(p.core.planAvailable,false);
  if(sector==='studio')assert.equal(p.core.audioWorkspace,false);
 }
 b.dispose();
});
test('invalid projection requests and pagination bounds fail closed',async()=>{
 const b=create(),r=(await b.analyze(request())).report;
 for(const q of [{sector:'diagnostics',offset:-1,limit:1},{sector:'diagnostics',offset:2,limit:1},{sector:'diagnostics',offset:0,limit:65},{sector:'library',offset:0,limit:1},{sector:'installer',offset:0,limit:0},{sector:'library',offset:0,limit:0,operationsEnabled:true}])
  assert.throws(()=>b.project(r,q),refuse);
 assert.deepEqual(b.project(r,{sector:'diagnostics',offset:1,limit:1}).findings,[]);
 let called=false;const q={sector:'library',offset:0,limit:0};Object.defineProperty(q,'offset',{get(){called=true;return 0}});
 assert.throws(()=>b.project(r,q),refuse);assert.equal(called,false);b.dispose();
});
test('invalid budget contract rejected before acceptance and explicit policy depth charged',async()=>{
 const b=create(),x=request();x.budget.durationMs=0;await assert.rejects(b.analyze(x),refuse);assert.equal(b.status().acceptedJobs,0);
 const y=request();y.textureRoots=['a/b/c'];y.budget.depth=2;
 assert.equal((await b.analyze(y)).state,'budget-refused');b.dispose();
});

test('end-to-end malformed binary leaf cannot become a validated or actionable diagnostic',async()=>{
 const b=create(),x=request();
 const wav=Buffer.alloc(46);wav.write('RIFF');wav.writeUInt32LE(38,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(44100,24);wav.writeUInt32LE(88200,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(2,40);
 x.roots=['sound.cfg'];x.files=[{path:'sound.cfg',bytes:Buffer.from('[sound]\nengine.wav'),cfgKind:'sound'},{path:'engine.wav',bytes:wav,cfgKind:null}];
 const good=(await b.analyze(x)).report;assert.equal(good.fusion.summary.fixtureStatus,'no-discovered-findings');
 wav[0]|=128;
 const bad=(await b.analyze(x)).report;assert.ok(b.verify(bad));assert.notEqual(bad.bridgeDigest,good.bridgeDigest);
 assert.deepEqual(bad.fusion.findings.map(f=>f.code).sort(),['MATCHED_UNREADABLE_TARGET','UNREADABLE_SUBSET']);
 assert.equal(bad.snapshot.status,'incomplete');assert.equal(bad.cacheEligible,false);assert.equal(bad.persistencePerformed,false);
 const page=b.project(bad,{sector:'diagnostics',offset:0,limit:64});assert.equal(page.total,2);assert.equal(page.operationsEnabled,false);
 b.dispose();
});

test('freshness comparison detects content change and changed finding provenance even with same finding ID',async()=>{
 const b=create(),x=request(),a=(await b.analyze(x)).report;
 x.files[0].bytes=Buffer.from('@include "missing.sui"\n// changed comment');
 const z=(await b.analyze(x)).report,d=b.compare(a,z);
 assert.equal(d.graphChanged,true);assert.equal(d.evidenceChanged,true);assert.equal(d.previousEvidenceCurrent,false);
 assert.deepEqual(d.sources.map(s=>[s.path,s.state]),[['a.sui','changed']]);
 assert.equal(d.sources[0].before.sha256,a.fusion.sources[0].sha256);
 assert.equal(d.sources[0].after.sha256,z.fusion.sources[0].sha256);
 assert.equal(a.fusion.findings[0].id,z.fusion.findings[0].id);
 assert.equal(d.findings[0].state,'changed');assert.notEqual(d.findings[0].beforeDigest,d.findings[0].afterDigest);
 assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.sources)&&Object.isFrozen(d.findings));
 assert.equal(d.operationsEnabled,false);b.dispose();
});
test('added missing dependency and removed unrelated source do not imply compatibility',async()=>{
 const b=create(),x=request();x.files.push({path:'unused.txt',bytes:Buffer.from('old'),cfgKind:null});
 const a=(await b.analyze(x)).report;
 x.files.pop();x.files.push({path:'missing.sui',bytes:Buffer.from('// fixture'),cfgKind:null});
 const z=(await b.analyze(x)).report,d=b.compare(a,z);
 assert.deepEqual(d.sources.map(s=>[s.path,s.state]),[['missing.sui','added'],['unused.txt','removed']]);
 assert.ok(d.findings.some(f=>f.id===a.fusion.findings[0].id&&f.state==='no-longer-observed'));
 assert.equal(d.fullAnalysisComplete,false);assert.equal(d.gameCompatibilityVerified,false);
 assert.equal(z.snapshot.status,'incomplete');assert.equal(z.cacheEligible,false);b.dispose();
});
test('identical reparsed input yields deterministic empty delta, not authorization',async()=>{
 const b=create(),a=(await b.analyze(request())).report,z=(await b.analyze(request())).report;
 const d=b.compare(a,z);assert.deepEqual(d,b.compare(a,z));
 assert.equal(d.previousEvidenceCurrent,true);assert.equal(d.graphChanged,false);
 assert.deepEqual(d.sources,[]);assert.deepEqual(d.findings,[]);assert.equal(d.incrementalAnalysisPerformed,false);
 assert.equal(d.sourceAuthenticityVerified,false);assert.equal(d.operationsEnabled,false);b.dispose();
});
test('changed analysis context invalidates old evidence even with identical file bytes',async()=>{
 const b=create(),x=request(),a=(await b.analyze(x)).report;
 x.encoding='windows-1252';const z=(await b.analyze(x)).report,d=b.compare(a,z);
 assert.equal(d.graphChanged,true);assert.equal(d.previousEvidenceCurrent,false);assert.deepEqual(d.sources,[]);
 assert.equal(d.rootsChanged,false);b.dispose();
});
test('new findings and root changes use independently reparsed evidence',async()=>{
 const b=create(),x=request(),a=(await b.analyze(x)).report;
 x.roots=['b.sui'];x.files.push({path:'b.sui',bytes:Buffer.from('@include "other.sui"'),cfgKind:null});
 const z=(await b.analyze(x)).report,d=b.compare(a,z);
 assert.equal(d.rootsChanged,true);assert.equal(d.previousEvidenceCurrent,false);
 assert.ok(d.findings.some(f=>f.state==='added'));assert.ok(d.findings.some(f=>f.state==='no-longer-observed'));
 assert.deepEqual(d.sources.map(s=>[s.path,s.state]),[['b.sui','added']]);b.dispose();
});
test('comparison refuses forged, serialized, foreign and disposed report handles',async()=>{
 const a=create(),b=create(),x=(await a.analyze(request())).report,y=(await b.analyze(request())).report;
 for(const bad of [null,{...x},JSON.parse(JSON.stringify(x)),y]){
  assert.throws(()=>a.compare(x,bad),refuse);assert.throws(()=>a.compare(bad,x),refuse);
 }
 a.dispose();assert.throws(()=>a.compare(x,x),refuse);b.dispose();
});

function chainRequest(){
 const x=request();x.roots=['root.sui','other.sui'];
 x.files=[
  {path:'root.sui',bytes:Buffer.from('@include "middle.sui"'),cfgKind:null},
  {path:'middle.sui',bytes:Buffer.from('@include "leaf.sui"'),cfgKind:null},
  {path:'leaf.sui',bytes:Buffer.from('value: 1'),cfgKind:null},
  {path:'other.sui',bytes:Buffer.from('value: 10'),cfgKind:null}
 ];return x;
}
test('impact traverses direct and transitive references without claiming unrelated root safe',async()=>{
 const b=create(),x=chainRequest(),a=(await b.analyze(x)).report;
 x.files[2].bytes=Buffer.from('value: 2');
 const z=(await b.analyze(x)).report,d=b.planImpact(a,z);
 assert.equal(d.review,'targeted-candidate-review');assert.deepEqual(d.changedSources,['leaf.sui']);
 assert.deepEqual(d.impactedPaths,['leaf.sui','middle.sui','root.sui']);
 assert.deepEqual(d.affectedRoots,['root.sui']);assert.equal(d.unaffectedRootsNotCertified,true);
 assert.equal(d.reuseAuthorized,false);assert.equal(d.incrementalAnalysisPerformed,false);
 assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.impactedPaths));b.dispose();
});
test('impact uses previous and new graphs for removed and restored dependency',async()=>{
 const b=create(),x=chainRequest(),a=(await b.analyze(x)).report;
 x.files.splice(2,1);const z=(await b.analyze(x)).report;
 for(const d of [b.planImpact(a,z),b.planImpact(z,a)]){
  assert.equal(d.review,'targeted-candidate-review');
  assert.deepEqual(d.changedSources,['leaf.sui']);
  assert.deepEqual(d.affectedRoots,['root.sui']);assert.deepEqual(d.impactedPaths,['leaf.sui','middle.sui','root.sui']);
 }
 b.dispose();
});
test('cycles terminate with unique impacted paths and deterministic digest',async()=>{
 const b=create(),x=chainRequest();x.files[2].bytes=Buffer.from('@include "middle.sui"');
 const a=(await b.analyze(x)).report;
 x.files[2].bytes=Buffer.from('@include "middle.sui"\n// changed');
 const z=(await b.analyze(x)).report,d=b.planImpact(a,z);
 assert.deepEqual(d.impactedPaths,['leaf.sui','middle.sui','root.sui']);
 assert.deepEqual(d.affectedRoots,['root.sui']);assert.deepEqual(d,b.planImpact(a,z));b.dispose();
});
test('context change expands review even when source bytes are identical',async()=>{
 const b=create(),x=chainRequest(),a=(await b.analyze(x)).report;
 x.encoding='windows-1252';const z=(await b.analyze(x)).report,d=b.planImpact(a,z);
 assert.equal(d.review,'full-review');assert.ok(d.reasons.includes('analysis-context-changed'));
 assert.deepEqual(d.changedSources,[]);assert.deepEqual(d.affectedRoots,['other.sui','root.sui']);
 assert.deepEqual(d.impactedPaths,['leaf.sui','middle.sui','other.sui','root.sui']);b.dispose();
});
test('opaque reached leaf conservatively expands review on change',async()=>{
 const b=create(),x=chainRequest();x.files.push({path:'opaque.bin',bytes:Buffer.from([0]),cfgKind:null});
 x.roots.push('opaque.bin');const a=(await b.analyze(x)).report;
 x.files[2].bytes=Buffer.from('value: 3');const z=(await b.analyze(x)).report,d=b.planImpact(a,z);
 assert.equal(d.review,'full-review');assert.ok(d.reasons.includes('opaque-or-unresolved-evidence'));
 assert.deepEqual(d.affectedRoots,['opaque.bin','other.sui','root.sui']);b.dispose();
});
test('unreferenced changes affect identity but no discovered root; exact repeats equivalent only',async()=>{
 const b=create(),x=chainRequest();x.files.push({path:'unused.txt',bytes:Buffer.from('a'),cfgKind:null});
 const a=(await b.analyze(x)).report;x.files.at(-1).bytes=Buffer.from('b');
 const z=(await b.analyze(x)).report,d=b.planImpact(a,z);
 assert.equal(d.review,'targeted-candidate-review');assert.deepEqual(d.changedSources,['unused.txt']);
 assert.deepEqual(d.affectedRoots,[]);assert.deepEqual(d.impactedPaths,[]);
 const same=b.planImpact(z,z);assert.equal(same.review,'equivalent-fixture');assert.deepEqual(same.impactedPaths,[]);
 assert.equal(same.reuseAuthorized,false);b.dispose();
});
test('impact refuses copies and reports from other bridge or after disposal',async()=>{
 const b=create(),other=create(),a=(await b.analyze(request())).report,z=(await other.analyze(request())).report;
 for(const bad of [null,{...a},z])assert.throws(()=>b.planImpact(a,bad),refuse);
 b.dispose();assert.throws(()=>b.planImpact(a,a),refuse);other.dispose();
});

test('comment-only SUI stays unreadable and requires full review even if only one branch changed',async()=>{
 const b=create(),x=chainRequest(),a=(await b.analyze(x)).report;
 assert.equal(a.fusion.summary.fixtureStatus,'no-discovered-findings');
 x.files[2].bytes=Buffer.from('// intentionally empty fragment');
 const z=(await b.analyze(x)).report;
 assert.ok(z.fusion.findings.some(f=>f.code==='UNREADABLE_SUBSET'&&f.origins.some(o=>o.path==='leaf.sui')));
 assert.ok(z.fusion.findings.some(f=>f.code==='MATCHED_UNREADABLE_TARGET'));
 const d=b.planImpact(a,z);
 assert.equal(d.review,'full-review');
 assert.ok(d.reasons.includes('opaque-or-unresolved-evidence'));
 assert.deepEqual(d.affectedRoots,['other.sui','root.sui']);
 assert.equal(d.reuseAuthorized,false);b.dispose();
});
test('case-only target correction propagates through the old and new graph',async()=>{
 const b=create(),x=chainRequest();
 x.files[2].path='Leaf.sui';
 const a=(await b.analyze(x)).report;
 assert.ok(a.fusion.findings.some(f=>f.code==='CASE_MISMATCH'));
 x.files[2].path='leaf.sui';
 const z=(await b.analyze(x)).report,d=b.planImpact(a,z);
 assert.equal(d.review,'targeted-candidate-review');
 assert.deepEqual(d.changedSources,['Leaf.sui','leaf.sui']);
 assert.deepEqual(d.affectedRoots,['root.sui']);
 assert.deepEqual(d.impactedPaths,['leaf.sui','middle.sui','root.sui']);
 assert.equal(d.reuseAuthorized,false);b.dispose();
});
