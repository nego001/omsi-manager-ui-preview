import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {analyzeFixtureOmsiUnified as analyze} from './omsi-unified.mjs';
const refuse=/^Error: NEGRESCO_OMSI_UNIFIED_REFUSED$/;
const p='Vehicles/Torino/';
const f=(path,bytes,cfgKind=null)=>({path:p+path,bytes:Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes),cfgKind});
const files=()=>[
 f('a.bus','[model]\nModel/a.cfg\n[script]\n1\nScript/main.osc\n[constfile]\n1\nScript/engine.txt'),
 f('b.bus','[model]\nModel/a.cfg\n[constfile]\n1\nScript/engine.txt'),
 f('Model/a.cfg','[mesh]\nbody.o3d','model'),
 f('Script/main.osc','{frame}\n(L.L.rpm)\n{end}'),
 f('Script/engine.txt','[const]\nlimit\n2000\n[newcurve]\ntorque\n[pnt]\n1\n2'),
 f('Texture/unused.dds',Buffer.alloc(1))
];
const input=(fs=files(),patch={})=>({scope:'synthetic-fixture',packagePath:'Vehicles/Torino',files:fs,encoding:'utf-8',textureRoots:[],
 thresholds:{triangles:0,texturePixels:8,audioStoredBytes:32},ranges:[{kind:'constant',name:'limit',min:0,max:1800}],
 limits:{maxDependencies:128,maxScriptReferences:128,maxScriptFindings:128,maxDiagnostics:128,maxAssetFindings:128,maxDeclarations:128,maxPoints:128,maxPhysicsFindings:128,maxReviewItems:128,maxReportBytes:524288},...patch});
const run=(fs,patch)=>analyze(input(fs,patch));
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('six sections preserved with exact source digests',()=>{const r=run();assert.deepEqual(Object.keys(r.sections),['inventory','dependencies','scripts','diagnostics','assets','physics']);for(const [k,v] of Object.entries(r.sections)){const key=k==='inventory'?'inventoryDigest':'analysisDigest';const {[key]:d,...body}=v;assert.equal(r.digests[k],hash(body));assert.equal(d,r.digests[k]);}});
test('dependency and cross-script provenance reconciled',()=>{const r=run();assert.equal(r.sections.dependencies.inventoryDigest,r.digests.inventory);assert.equal(r.sections.diagnostics.crossScriptDigest,r.digests.scripts);for(const k of ['scripts','diagnostics','assets','physics'])assert.equal(r.sections[k].dependencyDigest,r.digests.dependencies);});
test('all variant projections use the same exact path',()=>{const r=run();assert.deepEqual(r.variants.map(v=>v.path),[p+'a.bus',p+'b.bus']);for(const v of r.variants){assert.equal(v.dependencySummary.path,v.path);assert.equal(v.assetSummary.path,v.path);assert.equal(v.numericSummary.path,v.path);}});
test('shared missing mesh is associated with both variants',()=>{const d=run().reviewItems.find(v=>v.code==='MISSING_REFERENCE');assert.deepEqual(d.affectedVariants,[p+'a.bus',p+'b.bus']);assert.equal(d.section,'diagnostics');});
test('unresolved variable stays confined to script variant',()=>{const d=run().reviewItems.find(v=>v.code==='NOT_DECLARED_IN_FIXTURE');assert.deepEqual(d.affectedVariants,[p+'a.bus']);assert.equal(d.severity,'warning');});
test('unreached invalid asset remains unassigned review item',()=>{const r=run(),d=r.reviewItems.find(v=>v.code==='ASSET_SUBSET_UNREADABLE');assert.deepEqual(d.affectedVariants,[]);assert.equal(r.summary.unassignedReviewItems,1);assert.equal(d.severity,'review');});
test('numerical review remains distinct from compatibility error',()=>{const d=run().reviewItems.find(v=>v.code==='OUTSIDE_DECLARED_REVIEW_RANGE');assert.equal(d.section,'physics');assert.equal(d.severity,'review');assert.equal(d.affectedVariants.length,2);});
test('review locators resolve exact original observations',()=>{const r=run();for(const d of r.reviewItems){const s=r.sections[d.section],v=(d.section==='diagnostics'?s.diagnostics:s.findings)[d.index];assert.equal(d.code,v.code);assert.equal(d.sectionDigest,r.digests[d.section]);const {id,automaticFixAvailable,runtimeImpactVerified,...body}=d;assert.equal(id,hash(body));}});
test('counts are section observations, not inferred unique root causes',()=>{const r=run();assert.equal(r.summary.reviewItems,r.summary.diagnostics.diagnostics+r.summary.assets.findings+r.summary.physics.findings);assert.equal(r.reviewCountPolicy,'section-observations-not-unique-root-causes');assert.equal(r.compatibilityScore,null);});
test('variant review counts reflect actual membership',()=>{const r=run();for(const v of r.variants)assert.equal(v.reviewItemCount,r.reviewItems.filter(d=>d.affectedVariants.includes(v.path)).length);});
test('empty findings do not authorize compatibility',()=>{const r=run([f('a.bus','[script]\n0')],{ranges:[]});assert.equal(r.reviewItems.length,0);assert.equal(r.fullAnalysisComplete,false);assert.equal(r.compatibilityScore,null);});
test('revision comparison explicitly remains a separate two-snapshot contract',()=>{assert.equal(run().coverage.revision,'separate-two-snapshot-analysis');});
test('identical supplied bytes in different input order yield identical report',()=>{const fs=files();assert.deepEqual(run(fs),run([...fs].reverse()));});
test('changing unreferenced source binds unified digest',()=>{const fs=files(),a=run(fs);fs[5].bytes=Buffer.alloc(2);assert.notEqual(run(fs).analysisDigest,a.analysisDigest);});
test('unified digest binds all nested evidence',()=>{const {analysisDigest,...body}=run();assert.equal(analysisDigest,hash(body));});
test('review range policy and asset threshold policy bind section digests',()=>{const a=run(),b=run(files(),{ranges:[],thresholds:{triangles:1,texturePixels:16,audioStoredBytes:64}});assert.notEqual(a.digests.physics,b.digests.physics);assert.notEqual(a.digests.assets,b.digests.assets);assert.equal(a.digests.dependencies,b.digests.dependencies);});
test('each analysis budget fails closed on fixture that exceeds it',()=>{for(const k of ['maxDependencies','maxScriptReferences','maxScriptFindings','maxDiagnostics','maxAssetFindings','maxDeclarations','maxPoints','maxPhysicsFindings','maxReviewItems']){const x=input();x.limits[k]=0;assert.throws(()=>analyze(x),refuse,k);}});
test('global report budget refuses instead of truncating evidence',()=>{const x=input();x.limits.maxReportBytes=1;assert.throws(()=>analyze(x),refuse);});
test('scope and caller report injection rejected',()=>{for(const patch of [{scope:'real-mod'},{sections:{}},{operationsEnabled:true},{ranges:[{kind:'constant',name:'x',min:2,max:1}]}])assert.throws(()=>run(files(),patch),refuse);});
test('array and policy accessors rejected without invocation',()=>{let called=false;const fs=files();Object.defineProperty(fs[0],'bytes',{enumerable:true,get(){called=true;return Buffer.alloc(0);}});assert.throws(()=>run(fs),refuse);const x=input();Object.defineProperty(x.thresholds,'triangles',{enumerable:true,get(){called=true;return 0;}});assert.throws(()=>analyze(x),refuse);assert.equal(called,false);});
test('deep immutable output never grants runtime or repair authority',()=>{const r=run();for(const k of ['fullAnalysisComplete','compatibilityVerified','runtimeImpactVerified','runtimeMemoryVerified','physicsSimulated','scriptsExecuted','realReadsPerformed','automaticFixPerformed','operationsEnabled'])assert.equal(r[k],false);for(const v of [r,r.sections,r.sections.physics.files[0].curves[0].points[0],r.reviewItems[0].affectedVariants,r.variants[0].numericSummary])assert.ok(Object.isFrozen(v));});
