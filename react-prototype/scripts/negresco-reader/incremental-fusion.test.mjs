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

function wav(){
 const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(44100,24);b.writeUInt32LE(88200,28);
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);return b;
}
function dds(){
 const b=Buffer.alloc(136);b.write('DDS ');
 for(const [o,v] of [[4,124],[8,0x81007],[12,4],[16,4],[20,8],[28,1],[76,32],[80,4],[108,0x1000]])b.writeUInt32LE(v,o);
 b.write('DXT1',84);return b;
}
function o3d(){
 const n=Buffer.from('body.dds');
 return Buffer.concat([Buffer.from([0x84,0x19,1,0x17,1,0]),Buffer.alloc(32),Buffer.from([0x49,0,0,0x26,1,0]),Buffer.alloc(44),Buffer.from([n.length]),n,Buffer.from([0x79]),Buffer.alloc(64)]);
}
function pmd(pieces=1){
 const name=Buffer.from('a.mat\0'),b=Buffer.alloc(76+name.length);
 for(const [o,v] of [[0,4],[4,1],[8,1],[12,pieces],[32,name.length],[36,64],[40,72],[44,72],[48,72],[52,72],[56,72],[60,76],[72,76]])b.writeUInt32LE(v,o);
 name.copy(b,76);return b;
}
function pmg(material=0){
 const b=Buffer.alloc(224);b[0]=0x15;b.write('gmP',1);b.writeInt32LE(1,4);
 for(const [o,v] of [[72,112],[76,112],[80,112],[84,112],[88,212],[96,212],[100,12],[104,224]])b.writeInt32LE(v,o);
 for(const [o,v] of [[4,1],[16,material],[60,-1],[64,212],[68,-1],[72,-1],[76,-1],[80,-1],[84,-1],[88,224],[92,-1],[96,-1]])b.writeInt32LE(v,112+o);
 return b;
}
function tobj(filter=2){
 const n=Buffer.from('a.dds'),b=Buffer.alloc(48+n.length);b.writeUInt32LE(1890650625);b[24]=2;b[28]=filter;b.writeUInt32LE(n.length,40);n.copy(b,48);return b;
}
function mixed(){
 const x=input();x.roots=['a.bus','v/body.o3d','scs/a.pmd','scs/a.pmg'];x.textureRoots=['v/tex','alternate'];
 x.files=[
 file('a.bus','[model]\nmodel.cfg\n[sound]\nsound.cfg'),
 file('model.cfg','[mesh]\nv/body.o3d','model'),
 file('sound.cfg','[sound]\nengine.wav','sound'),file('engine.wav',wav()),
 file('v/body.o3d',o3d()),file('v/tex/body.dds',dds()),
 file('scs/a.pmd',pmd()),file('scs/a.pmg',pmg()),
 file('scs/a.mat','material : "eut2.dif" {\ntexture[0]: "a.tobj"\n}'),
 file('scs/a.tobj',tobj()),file('scs/a.dds',dds())];return x;
}
test('mixed binary and text local projections match full analysis on cold and warm passes',t=>{
 const s=lab(t),x=mixed(),a=check(s,x),b=check(s,x);
 assert.equal(a.graph.nodes.length,11);assert.equal(a.graph.counts.parsed,11);
 assert.equal(a.metrics.parserCalls,11);assert.equal(b.metrics.parserCalls,0);
 assert.equal(b.metrics.reusedParses,11);
 console.log('NEGRESCO_READER_CROSS_FORMAT',JSON.stringify({scenario:'mixed-repeat',cold:a.metrics,warm:b.metrics,identicalEvidence:true}));
});
test('changing audio payload reinterprets only audio and preserves canonical provenance',t=>{
 const s=lab(t),x=mixed();const a=check(s,x);x.files.find(f=>f.path==='engine.wav').bytes[44]=17;
 const b=check(s,x);assert.equal(b.metrics.parserCalls,1);assert.equal(b.metrics.reusedParses,10);
 assert.notEqual(a.report.graphDigest,b.report.graphDigest);
 console.log('NEGRESCO_READER_CROSS_FORMAT',JSON.stringify({scenario:'audio-edit',metrics:b.metrics,identicalEvidence:true}));
});
test('cached model local references resolve new texture ambiguity and restoration',t=>{
 const s=lab(t),x=mixed();check(s,x);x.files.push(file('alternate/body.dds',dds()));
 const a=check(s,x);assert.ok(a.report.findings.some(f=>f.code==='AMBIGUOUS_TEXTURE_REFERENCE'));
 assert.equal(a.metrics.parserCalls,0);assert.equal(a.metrics.reusedParses,10);
 x.files.pop();const b=check(s,x);assert.equal(b.metrics.reusedParses,11);
 assert.ok(!b.report.findings.some(f=>f.code==='AMBIGUOUS_TEXTURE_REFERENCE'));
});
test('PMD and PMG consistency and TOBJ advisories are recomputed from current local metadata',t=>{
 const s=lab(t),x=mixed();const a=check(s,x);
 assert.ok(!a.report.findings.some(f=>f.code.startsWith('PMX_')||f.code==='MIP_FILTER_WITH_SINGLE_LEVEL'));
 x.files.find(f=>f.path==='scs/a.pmd').bytes=pmd(2);
 x.files.find(f=>f.path==='scs/a.tobj').bytes=tobj(1);
 const b=check(s,x);assert.equal(b.metrics.parserCalls,2);assert.equal(b.metrics.reusedParses,9);
 assert.ok(b.report.findings.some(f=>f.code==='PMX_PIECE_COUNT_MISMATCH'));
 assert.ok(b.report.findings.some(f=>f.code==='MIP_FILTER_WITH_SINGLE_LEVEL'));
});
test('malformed audio after valid memo cannot inherit its prior metadata',t=>{
 const s=lab(t),x=mixed();check(s,x);x.files.find(f=>f.path==='engine.wav').bytes=Buffer.alloc(1);
 const a=check(s,x),b=check(s,x);for(const r of [a,b]){
  assert.equal(r.metrics.parserCalls,1);assert.equal(r.metrics.reusedParses,10);
  assert.equal(r.graph.nodes.find(n=>n.path==='engine.wav').status,'invalid-or-unsupported');
 }
});
test('opaque scripts and signature-only banks are never admitted to local parse memo',t=>{
 const s=lab(t),x=input();x.roots=['a.bus','a.soundref'];
 x.files=[file('a.bus','[script]\n1\nmain.osc'),file('main.osc','{frame}'),
 file('a.soundref','source="a.bank#engine/idle"'),file('a.bank',Buffer.from('RIFF\x04\x00\x00\x00FEV ','latin1'))];
 const a=check(s,x),b=check(s,x);
 assert.equal(a.metrics.parserCalls,3);assert.equal(b.metrics.parserCalls,1);
 assert.equal(b.metrics.reusedParses,2);assert.equal(b.metrics.retainedEntries,2);
 assert.ok(b.report.findings.some(f=>f.code==='BANK_SIGNATURE_ONLY'));
 assert.ok(b.report.findings.some(f=>f.code==='INDEXED_ONLY'));
});
test('graph and memo remain independent even if caller mutates exposed nested model metadata',t=>{
 const s=lab(t),x=mixed(),a=check(s,x);
 const n=a.graph.nodes.find(n=>n.path==='v/body.o3d');
 const bounds=n.detail.bounds;
 if(bounds&&!Object.isFrozen(bounds))bounds.injected=true;
 const b=check(s,x);assert.equal(b.metrics.reusedParses,11);
 assert.equal(Object.hasOwn(b.graph.nodes.find(n=>n.path==='v/body.o3d').detail.bounds??{},'injected'),false);
});
