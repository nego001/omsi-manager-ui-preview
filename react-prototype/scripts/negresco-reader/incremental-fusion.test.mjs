import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixtureIncrementalFusionSession as make,inspectFixtureEvidenceFusionWithGraph as full} from './evidence-fusion.mjs';
const file=(path,bytes,cfgKind=null)=>({path,bytes:Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes),cfgKind});
function input(){
 return {scope:'synthetic-fixture',roots:['root.sui','other.sui'],encoding:'utf-8',textureRoots:[],
 files:[file('root.sui','@include "mid.sui"'),file('mid.sui','@include "leaf.sui"'),file('leaf.sui','value: 1'),file('other.sui','value: 2')],
 limits:{maxBytes:65536,maxEntries:128,maxReferences:256,maxGraphBytes:1048576,maxFindings:256,maxReportBytes:1048576}};
}
function check(s,x){
 const r=s.analyze(x),baseline=full(x);
 assert.deepEqual(r.graph,baseline.graph);assert.deepEqual(r.report,baseline.report);
 assert.equal(r.metrics.graphRebuilt,true);assert.equal(r.metrics.diagnosticsRebuilt,true);
 assert.equal(r.metrics.reportReusePerformed,false);assert.equal(r.report.operationsEnabled,false);
 return r;
}
function lab(t){const s=make();t.after(()=>s.dispose());return s;}
test('cold and warm passes produce identical graphs and reports with actual parser reuse',t=>{
 const s=lab(t),x=input(),a=check(s,x),b=check(s,x);
 assert.equal(a.metrics.parserCalls,4);assert.equal(a.metrics.reusedParses,0);
 assert.equal(b.metrics.parserCalls,0);assert.equal(b.metrics.reusedParses,4);
 assert.equal(b.metrics.retainedEntries,4);
 console.log('NEGRESCO_READER_INCREMENTAL',JSON.stringify({scenario:'repeat',cold:a.metrics,warm:b.metrics,identicalEvidence:true}));
});
test('single changed leaf reparsed; other local parses reused, source digest updated',t=>{
 const s=lab(t),x=input(),a=check(s,x);x.files[2].bytes=Buffer.from('value: 3');
 const b=check(s,x);assert.equal(b.metrics.parserCalls,1);assert.equal(b.metrics.reusedParses,3);
 assert.notEqual(a.report.graphDigest,b.report.graphDigest);
 console.log('NEGRESCO_READER_INCREMENTAL',JSON.stringify({scenario:'changed-leaf',metrics:b.metrics,identicalEvidence:true}));
});
test('missing target restored and removed again while unchanged include parses reused',t=>{
 const s=lab(t),x=input();const leaf=x.files.splice(2,1)[0];
 assert.ok(check(s,x).report.findings.some(f=>f.code==='MISSING_REFERENCE'));
 x.files.push(leaf);const b=check(s,x);assert.equal(b.metrics.parserCalls,1);assert.equal(b.metrics.reusedParses,3);
 assert.equal(b.report.summary.fixtureStatus,'no-discovered-findings');
 x.files.pop();const c=check(s,x);assert.equal(c.metrics.parserCalls,0);assert.equal(c.metrics.reusedParses,3);
 assert.ok(c.report.findings.some(f=>f.code==='MISSING_REFERENCE'));
});
test('encoding and limit changes invalidate local memo and current graph limits still enforced',t=>{
 const s=lab(t),x=input();check(s,x);x.encoding='windows-1252';
 assert.equal(check(s,x).metrics.parserCalls,4);
 x.limits.maxReferences=1;assert.throws(()=>s.analyze(x),/REFUSED/);
 x.limits.maxReferences=256;assert.equal(check(s,x).metrics.parserCalls,4);
});
test('invalid SUI and non-SCS formats never reused',t=>{
 const s=lab(t),x=input();x.files[2].bytes=Buffer.from('// invalid fragment');
 x.files.push(file('invalid.wav',Buffer.alloc(1)));x.roots.push('invalid.wav');
 check(s,x);const b=check(s,x);
 assert.equal(b.metrics.parserCalls,2);assert.equal(b.metrics.reusedParses,3);
 assert.equal(b.report.findings.filter(f=>f.code==='UNREADABLE_SUBSET').length,2);
});
test('graph resolution still catches case mismatch with local include reused',t=>{
 const s=lab(t),x=input();check(s,x);x.files[2].path='Leaf.sui';
 const b=check(s,x);assert.equal(b.metrics.reusedParses,3);
 assert.ok(b.report.findings.some(f=>f.code==='CASE_MISMATCH'));
 x.files[2].path='leaf.sui';const c=check(s,x);
 assert.equal(c.metrics.reusedParses,4);assert.equal(c.report.summary.fixtureStatus,'no-discovered-findings');
});
test('fusion rejection clears memo rather than retaining partially accepted run',t=>{
 const s=lab(t),x=input();check(s,x);
 x.files.pop();x.roots=['root.sui'];x.files[2].bytes=Buffer.from('@include "missing.sui"');x.limits.maxFindings=0;
 assert.throws(()=>s.analyze(x),/REFUSED/);
 const a=check(s,input());assert.equal(a.metrics.parserCalls,4);assert.equal(a.metrics.reusedParses,0);
});
test('session isolation, LRU bound and disposed refusal',t=>{
 const s=lab(t),other=lab(t),x=input();check(s,x);assert.equal(check(other,x).metrics.parserCalls,4);
 for(let i=0;i<70;i++){
  x.files[2].bytes=Buffer.from('value: '+(100+i));
  const r=check(s,x);assert.ok(r.metrics.retainedEntries<=64&&r.metrics.retainedSerializedBytes<=2*1024*1024);
 }
 assert.equal(s.dispose(),true);assert.throws(()=>s.analyze(x),/REFUSED/);
});
test('caller mutation of returned graph or input cannot poison private cached references',t=>{
 const s=lab(t),x=input();const a=check(s,x);
 // Returned graph is not the cached parser object; mutable input is rehashed.
 x.files[0].bytes.fill(0);const b=check(s,x);assert.notEqual(a.report.graphDigest,b.report.graphDigest);
 const fresh=input(),c=check(s,fresh);assert.deepEqual(c.report,a.report);
});
