import test from 'node:test';import assert from 'node:assert/strict';
import {buildLocalRpmLayers as build,evaluateLocalRpmLayers as evaluate,prepareLocalRpmAudio as prepare} from '../../src/local-omsi-rpm.mjs';
import {resolveLocalOmsiDependencies as resolve} from '../../src/local-omsi-dependencies.mjs';
const bytes=s=>new TextEncoder().encode(s).buffer;
function wav(){const b=Buffer.alloc(52);b.write('RIFF');b.writeUInt32LE(44,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(8,40);b.writeInt16LE(1000,44);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
const loop=(p,v='rpm',extra='')=>'[loopsound]\n'+p+'\n48000\n'+v+'\n1200\n1\n'+extra;
const curve=(a,b)=>'[volcurve]\nrpm\n[pnt]\n600\n'+a+'\n[pnt]\n1800\n'+b+'\n';
function input(text){const cfg=bytes(text),reads=[],files=[['sound.cfg',cfg],['low.wav',wav()],['high.wav',wav()]].map(([p,b])=>({path:'sound/'+p,size:b.byteLength,read:async()=>{reads.push(p);return b.slice(0);}}));return {cfg,reads,files};}
test('R04.3 verified real loop curves crossfade and pitch follows shared RPM',async()=>{const {cfg,files}=input(loop('low.wav','rpm',curve(1,0))+loop('high.wav','rpm',curve(0,1)));const d=await resolve('sound.cfg',cfg,'utf-8',files),l=build(cfg,'utf-8',d);assert.ok(l.every(x=>x.eligible));const m=evaluate(l,1200);assert.deepEqual(m.map(x=>[x.rate,x.gain,x.monitorGain]),[[1,.5,.125],[1,.5,.125]]);assert.equal(evaluate(l,1800)[1].rate,1.5);assert.equal(evaluate(l,0)[0].monitorGain,0);});
test('R04.3 unknown events and malformed curves block audition; different variables cannot mix',async()=>{const {cfg,files}=input(loop('low.wav','rpm','[trigger]\nstart\n')+loop('high.wav','rpm','[volcurve]\nrpm\n[pnt]\n600\n1\n[pnt]\n400\n1\n'));const d=await resolve('sound.cfg',cfg,'utf-8',files),l=build(cfg,'utf-8',d);assert.ok(l.every(x=>!x.eligible));assert.throws(()=>evaluate(l,1200));const a=input(loop('low.wav','rpm')+loop('high.wav','other'));const k=build(a.cfg,'utf-8',await resolve('sound.cfg',a.cfg,'utf-8',a.files));assert.throws(()=>evaluate(k,1200));});
test('R04.3 explicit preparation revalidates CFG and only reads chosen matched WAV',async()=>{const {cfg,files,reads}=input(loop('low.wav')+loop('high.wav'));const d=await resolve('sound.cfg',cfg,'utf-8',files);reads.length=0;const p=await prepare('sound.cfg',cfg,'utf-8',files,d,[1]);assert.equal(p.length,1);assert.deepEqual(reads,['sound.cfg','low.wav']);assert.equal(p[0].layer.path,'low.wav');await assert.rejects(prepare('sound.cfg',cfg,'utf-8',files,d,[1],()=>false));});

test('R05.1 unknown global directive blocks RPM preview and selected audio reads',async()=>{
 const {cfg,files,reads}=input('[global_unknown]\nopaque\n'+loop('low.wav'));const d=await resolve('sound.cfg',cfg,'utf-8',files);reads.length=0;
 const layers=build(cfg,'utf-8',d);assert.equal(layers[0].eligible,false);assert.ok(layers[0].reasons.includes('global-directive-unverified'));await assert.rejects(prepare('sound.cfg',cfg,'utf-8',files,d,[3]));assert.deepEqual(reads,[]);
});
test('R05.1 repeated loop reference shares a single revalidated PCM buffer',async()=>{
 const {cfg,files,reads}=input(loop('low.wav')+loop('low.wav'));const d=await resolve('sound.cfg',cfg,'utf-8',files);reads.length=0;
 const p=await prepare('sound.cfg',cfg,'utf-8',files,d,[1,7]);assert.equal(p.length,2);assert.equal(p[0].bytes,p[1].bytes);assert.deepEqual(reads,['sound.cfg','low.wav']);
});
