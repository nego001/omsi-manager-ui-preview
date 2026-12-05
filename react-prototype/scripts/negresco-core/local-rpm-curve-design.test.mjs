import test from 'node:test';import assert from 'node:assert/strict';
import {designLocalRpmCurves as design} from '../../src/local-rpm-curve-design.mjs';
import {evaluateLocalRpmLayers as evaluate} from '../../src/local-omsi-rpm.mjs';
const layer=(line,reference,volume=1)=>({line,path:'motor'+line+'.wav',eligible:true,volume,pitch:{sampleRate:48000,reference,variable:'rpm'},audio:{rate:48000,frames:1000,channels:1,durationSeconds:1000/48000},curves:[[{x:0,y:.5}]]});
test('R05.4D.3 complementary ordered transitions preserve original layers and monitor ceiling',()=>{
 const l=[layer(7,1800),layer(1,1000),layer(13,2400)],before=JSON.stringify(l),r=design(l,60);
 assert.deepEqual(r.transitions,[{from:1,to:7,start:1160,end:1640},{from:7,to:13,start:1920,end:2280}]);
 assert.equal(r.profiles[0].line,1);assert.match(r.profiles[0].cfgBlock,/\[volcurve\]\nrpm\n\[pnt\]/);
 for(let rpm=600;rpm<=3000;rpm+=25){const v=evaluate(r.candidateLayers,rpm);assert.ok(Math.abs(v.reduce((n,x)=>n+x.gain,0)-1)<1e-12);assert.ok(v.reduce((n,x)=>n+x.monitorGain,0)<=.2500000001);}
 assert.equal(JSON.stringify(l),before);assert.equal(r.sourceModified,false);
});
test('R05.4D.3 overlap endpoints are monotonic even for touching transitions',()=>{
 const r=design([layer(1,1000),layer(7,1500),layer(13,2000)],100);
 assert.equal(r.transitions[0].end,r.transitions[1].start);
 for(const p of r.profiles)assert.ok(p.points.every((v,i)=>!i||v.x>p.points[i-1].x));
 assert.ok(r.sweep.some(p=>p.unsupportedWeighted>0));
});
test('R05.4D.3 rejects ambiguous pitch references and leaves declared volume intact',()=>{
 assert.throws(()=>design([layer(1,1200),layer(7,1200)],60),/LOCAL_RPM_CURVE_REFUSED/);
 assert.throws(()=>design([layer(1,1200),layer(7,1220)],60));assert.throws(()=>design([layer(1,1000),layer(7,1800)],0));
 const r=design([layer(1,1000,2),layer(7,1800)],60);assert.equal(r.candidateLayers[0].volume,2);assert.ok(r.sweep.some(p=>p.candidateGain>1));
});
