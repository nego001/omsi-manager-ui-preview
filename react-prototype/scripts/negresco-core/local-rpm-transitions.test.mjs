import test from 'node:test';import assert from 'node:assert/strict';
import {analyzeLocalRpmTransitions as analyze,applyLocalRpmMonitorTrim as trim} from '../../src/local-rpm-transitions.mjs';
import {evaluateLocalRpmLayers} from '../../src/local-omsi-rpm.mjs';
function layer(line,amp,curve=[]){
 const n=2048,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)b.writeInt16LE(Math.round(amp*Math.sin(2*Math.PI*i/64)),44+2*i);
 return {layer:{line,path:'engine'+line+'.wav',eligible:true,volume:1,pitch:{sampleRate:48000,reference:1200,variable:'rpm'},audio:{rate:48000,channels:1,frames:n,durationSeconds:n/48000},curves:curve},bytes:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
}
test('R05.4D.2 real PCM RMS derives attenuation only, never raises monitoring gain',async()=>{
 const p=[layer(1,16000),layer(2,8000)],before=p[0].bytes.slice(0),r=await analyze(p);assert.equal(r.balanceAvailable,true);assert.ok(Math.abs(r.profiles[0].trimDb+6.0206)<.01);assert.equal(r.profiles[1].trimDb,0);assert.equal(r.profiles[0].dominantHz,750);
 const v=evaluateLocalRpmLayers(p.map(p=>p.layer),1200),t=trim(v,r,true);assert.ok(t[0].monitorGain<v[0].monitorGain);assert.equal(t[1].monitorGain,v[1].monitorGain);assert.ok(t.reduce((n,x)=>n+x.monitorGain,0)<=.25);assert.equal(trim(v,r,false),v);assert.deepEqual(new Uint8Array(p[0].bytes),new Uint8Array(before));
});
test('R05.4D.2 sweep separates unsupported pitch, inactive curves and overlap',async()=>{
 const r=await analyze([layer(1,8000),layer(2,8000)]);assert.equal(r.sweep.length,101);assert.equal(r.sweep[0].unsupported,2);assert.equal(r.sweep[0].active,0);assert.equal(r.sweep[24].active,2);assert.equal(r.sweep[24].rawGainSum,2);assert.equal(r.sweep[24].baselineDbfs,r.sweep[24].balancedDbfs);
});
test('R05.4D.2 silence disables balance and cancellation refuses stale analysis',async()=>{
 const p=[layer(1,0),layer(2,8000)],r=await analyze(p);assert.equal(r.balanceAvailable,false);assert.equal(r.profiles[0].rmsDbfs,null);assert.ok(r.profiles.every(x=>x.trimDb===0));await assert.rejects(analyze(p,()=>false));await assert.rejects(analyze([p[0]]));
});
