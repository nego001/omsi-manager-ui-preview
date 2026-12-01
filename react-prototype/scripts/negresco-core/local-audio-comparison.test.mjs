import test from 'node:test';import assert from 'node:assert/strict';
import {describeAssociation,rebuildComparisonTimeline,compareCapturedAudio} from '../../src/local-audio-comparison.mjs';
import {compileLiveAudioCfg} from '../../src/local-live-audio-model.mjs';
import {measureAudioEvidence} from '../../src/local-audio-evidence.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {importComparison} from '../openomsi-audio-comparison.mjs';
import {decodeBridgePacket} from '../../src/openomsi-advanced-bridge.mjs';
import {createSessionTimeline} from '../../src/local-capture-sync.mjs';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
const bus='bus.bus',cfg='[loopsound]\nengine.wav\n48000\nengine_rpm\n1000\n1\n[volcurve]\nengine_rpm\n[pnt]\n0\n0\n[pnt]\n2000\n1\n';
const model=compileLiveAudioCfg(new TextEncoder().encode(cfg).buffer,'utf-8');
function fixture(){
 const pcm=Buffer.alloc(384000);
 for(let i=0;i<96000;i++){const block=Math.floor(i/12000),x=Math.round((block+1)*2000*Math.sin(i*2*Math.PI*750/48000));pcm.writeInt16LE(x,i*4);pcm.writeInt16LE(x,i*4+2);}
 const wav=Buffer.from(pcmToCaptureWav(pcm,2)),evidence=measureAudioEvidence(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength));
 const t=createSessionTimeline();
 for(let i=0;i<8;i++){const d=decodeBridgePacket(new TextEncoder().encode(JSON.stringify({version:1,source:'negresco-openomsi-bridge',sequence:i+1,active:true,busFile:bus,custom:{engine_rpm:(i+1)*200}})));t.ingest({...d,missingEstimate:0},125+i*250);}
 const session={schemaVersion:1,source:'coordinated-local-monitor-and-udp',capture:{source:'explicit-local-sink-monitor',seconds:2,bytes:wav.length,sha256:createHash('sha256').update(wav).digest('hex'),timing:{captureStartMs:0,firstChunkArrivalMs:100,firstChunkBytes:19200}},records:t.snapshot(),alignment:{matched:999},evidence:{fake:true}};
 return {wav,evidence,session};
}
test('R05.5E.3A associations require eight pairs and variation and retain sign',()=>{assert.equal(describeAssociation([[1,2]]).pearson,null);assert.equal(describeAssociation(Array.from({length:8},(_,i)=>[i,1])).status,'insufficient-variation');assert.equal(describeAssociation(Array.from({length:8},(_,i)=>[i,7-i])).pearson,-1);});
test('R05.5E.3A independently measured WAV and exact custom variables produce descriptive per-channel associations only',()=>{const {session,evidence}=fixture(),r=compareCapturedAudio(model,session,evidence,bus);assert.equal(r.declaredBusMatched,8);assert.ok(r.layers[0].channels[0].declaredGainVsMixedRms.pearson>.999);assert.equal(r.layers[0].channels[1].declaredPitchVsMixedPeakBin.pearson,null);assert.equal(r.perLayerAudioMeasured,false);assert.equal(r.causalAttributionVerified,false);assert.equal(r.arrivalMatched,8);});
test('R05.5E.3A bus mismatch and missing exact variables suppress association',()=>{const {session,evidence}=fixture();assert.equal(compareCapturedAudio(model,session,evidence,'other.bus').declaredBusMatched,0);for(const r of session.records)r.custom={RPM:1000};const out=compareCapturedAudio(model,session,evidence,bus);assert.equal(out.layers[0].statusCounts.unresolved,8);assert.equal(out.layers[0].channels[0].declaredGainVsMixedRms.pairs,0);});
test('R05.5E.3A imported timeline is revalidated and discontinuities cannot be hidden',()=>{const {session}=fixture();session.records[2].breakBefore=true;assert.throws(()=>rebuildComparisonTimeline(session));session.records[2].breakBefore=false;session.records[2].missingEstimate=1;assert.throws(()=>rebuildComparisonTimeline(session));});
test('R05.5E.3A CLI verifies WAV hash, ignores imported measurements and never writes sources',async()=>{const {session,wav}=fixture(),dir=await mkdtemp(join(tmpdir(),'negresco-comparison-'));try{const w=join(dir,'a.wav'),s=join(dir,'a.json'),c=join(dir,'a.cfg'),raw=JSON.stringify(session),args=['--wav',w,'--session',s,'--cfg',c,'--bus',bus,'--encoding','utf-8'];await writeFile(w,wav);await writeFile(s,raw);await writeFile(c,cfg);const r=await importComparison(args);assert.equal(r.wavMatchesDeclaredHash,true);assert.equal(r.importedMeasurementsReused,false);assert.equal(r.diagnostics.coverage.declaredBusMatched,8);assert.equal(r.diagnostics.automaticEdits,false);assert.equal(r.declaredBusMatched,8);assert.equal(await readFile(s,'utf8'),raw);assert.equal(await readFile(c,'utf8'),cfg);assert.deepEqual(await readFile(w),wav);session.capture.sha256='0'.repeat(64);await writeFile(s,JSON.stringify(session));await assert.rejects(importComparison(args));}finally{await rm(dir,{recursive:true,force:true});}});
