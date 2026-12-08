import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {fft,inverseFft} from '../../src/sound-fft-kernel.mjs';
import {referenceFft,referenceInverseFft} from './support/fft-reference.mjs';
function signal(n,seed=0){return [Float64Array.from({length:n},(_,i)=>Math.sin(i*.31+seed)+.3*Math.cos(i*.07)),Float64Array.from({length:n},(_,i)=>.2*Math.sin(i*.19+seed))];}
const equal=(a,b)=>{assert.deepEqual(a[0],b[0]);assert.deepEqual(a[1],b[1]);};
test('SS09.2 optimized FFT preserves exact reference output for all cached sizes and fallback',()=>{
 for(const n of [2,4,8,16,32,64,128,256,512,1024,2048,4096]){
  for(const seed of [0,1,2]){
   const a=signal(n,seed),b=signal(n,seed);fft(...a);referenceFft(...b);equal(a,b);
   inverseFft(...a);referenceInverseFft(...b);equal(a,b);
  }
 }
});
test('SS09.2 complex forward-inverse roundtrip and cache reuse do not leak signal state',()=>{
 for(const n of [256,2048,512,2048,4096,256]){
  const a=signal(n,7),b=a.map(x=>x.slice());fft(...a);inverseFft(...a);
  for(let c=0;c<2;c++)for(let i=0;i<n;i++)assert.ok(Math.abs(a[c][i]-b[c][i])<1e-12);
 }
 const a=[new Float64Array(2048),new Float64Array(2048)];fft(...a);
 assert.ok(a.every(x=>x.every(v=>v===0)));
});
test('SS09.2 paired warmed FFT timings are observational, not a speed gate',t=>{
 const n=2048,batch=32,rounds=5,seed=signal(n,3);
 const run=fn=>{const a=seed.map(x=>x.slice());const start=performance.now();for(let i=0;i<batch;i++){a[0].set(seed[0]);a[1].set(seed[1]);fn(...a);}return performance.now()-start;};
 for(let i=0;i<3;i++){run(referenceFft);run(fft);}
 const before=[],after=[];
 for(let i=0;i<rounds;i++){if(i%2){after.push(run(fft));before.push(run(referenceFft));}else{before.push(run(referenceFft));after.push(run(fft));}}
 const median=a=>[...a].sort((x,y)=>x-y)[2];
 const referenceMs=median(before),optimizedMs=median(after);
 assert.ok(referenceMs>0&&optimizedMs>0);
 t.diagnostic('SS09_2_FFT_OBSERVATION '+JSON.stringify({n,batch,rounds,referenceMs,optimizedMs,observedSpeedup:referenceMs/optimizedMs,thresholdEnforced:false}));
});
