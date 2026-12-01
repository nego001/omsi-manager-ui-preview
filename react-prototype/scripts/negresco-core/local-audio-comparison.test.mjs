import test from 'node:test';import assert from 'node:assert/strict';
import {describeAssociation,rebuildComparisonTimeline,compareCapturedAudio} from '../../src/local-audio-comparison.mjs';
import {compileLiveAudioCfg} from '../../src/local-live-audio-model.mjs';
import {measureAudioEvidence,measureAudioEvidenceCooperative} from '../../src/local-audio-evidence.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {buildLocalComparison,comparisonSeries,estimateDeclaredPayload,MAX_DECLARED_PAYLOAD_BYTES} from '../../src/local-comparison-workspace.mjs';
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

const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
test('R05.5E.3C browser-safe comparison remeasures the selected recording and ignores imported metrics',async()=>{const {wav,session}=fixture(),r=await buildLocalComparison({wav:ab(wav),session:new TextEncoder().encode(JSON.stringify(session)).buffer,cfg:new TextEncoder().encode(cfg).buffer,bus,encoding:'utf-8'});assert.equal(r.declaredBusMatched,8);assert.equal(r.importedMeasurementsReused,false);assert.equal(r.diagnostics.automaticEdits,false);const p=comparisonSeries(r,r.layers[0].line,0,'gain');assert.equal(p.length,8);assert.ok(p[0].declared<p[7].declared);assert.ok(p[0].observed<p[7].observed);});
test('R05.5E.3C hash mismatch and noncanonical BUS labels refused; unmatched data remain missing',async()=>{const {wav,session}=fixture(),input={wav:ab(wav),session:new TextEncoder().encode(JSON.stringify(session)).buffer,cfg:new TextEncoder().encode(cfg).buffer,bus:'other.bus',encoding:'utf-8'};const r=await buildLocalComparison(input);assert.equal(r.declaredBusMatched,0);assert.ok(comparisonSeries(r,r.layers[0].line,0,'gain').every(p=>p.declared===null&&p.observed!==null));await assert.rejects(buildLocalComparison({...input,bus:'../bad.bus'}));session.capture.sha256='0'.repeat(64);await assert.rejects(buildLocalComparison({...input,session:new TextEncoder().encode(JSON.stringify(session)).buffer}));});

test('R05.6A cooperative PCM measurements exactly match synchronous evidence',async()=>{const {wav,evidence}=fixture();let yields=0;const out=await measureAudioEvidenceCooperative(ab(wav),{yieldControl:async()=>{yields++;}});assert.deepEqual(out,evidence);assert.equal(yields,2);});
test('R05.6A cancellation stops cooperative measurement at first yield and never returns partial evidence',async()=>{const {wav}=fixture(),ctrl=new AbortController();let yields=0;await assert.rejects(measureAudioEvidenceCooperative(ab(wav),{signal:ctrl.signal,yieldControl:async()=>{yields++;ctrl.abort();}}),/CANCELLED/);assert.equal(yields,1);});
test('R05.6A comparison rejects unsupported PCM shape before any measurement yield',async()=>{const {wav,session}=fixture();const altered=Buffer.from(wav);altered.writeUInt32LE(24000,24);altered.writeUInt32LE(96000,28);session.capture.sha256=createHash('sha256').update(altered).digest('hex');let yields=0;await assert.rejects(buildLocalComparison({wav:ab(altered),session:new TextEncoder().encode(JSON.stringify(session)).buffer,cfg:new TextEncoder().encode(cfg).buffer,bus,encoding:'utf-8'},{yieldControl:async()=>{yields++;}}));assert.equal(yields,0);});
test('R05.6A workspace propagates cancellation and neutral cooperative computation preserves findings',async()=>{const {wav,session}=fixture(),input={wav:ab(wav),session:new TextEncoder().encode(JSON.stringify(session)).buffer,cfg:new TextEncoder().encode(cfg).buffer,bus,encoding:'utf-8'},ctrl=new AbortController();await assert.rejects(buildLocalComparison(input,{signal:ctrl.signal,yieldControl:async()=>ctrl.abort()}),/CANCELLED/);const out=await buildLocalComparison(input,{yieldControl:async()=>{}});assert.equal(out.declaredBusMatched,8);assert.equal(out.sourceModified,false);});

test('R05.6B unresolved findings deduplicate exact variable names and retain scoped evidence',async()=>{const {wav,session}=fixture();for(const r of session.records)r.custom={};const out=await buildLocalComparison({wav:ab(wav),session:new TextEncoder().encode(JSON.stringify(session)).buffer,cfg:new TextEncoder().encode(cfg).buffer,bus,encoding:'utf-8'});const found=out.diagnostics.findings.filter(x=>x.code==='UNRESOLVED_LAYER');assert.equal(found.length,1);assert.deepEqual(found[0].evidence.missing,['engine_rpm']);assert.equal(found[0].evidence.windows,8);});

// Frozen pre-optimization FFT reference from 372f6a4174d843d3640cd62e6e29edc367e39aff; deliberately independent scratch.
const FFT_SIZE=2048;
function referenceSpectrum(view,m,start,count,c){
 const size=FFT_SIZE;if(count<size)return null;
 const real=new Float64Array(size),imag=new Float64Array(size);
 const first=start+Math.floor((count-size)/2);
 let mean=0;for(let i=0;i<size;i++)mean+=view.getInt16(m.dataOffset+((first+i)*m.channels+c)*2,true)/32768;mean/=size;
 for(let i=0,j=0;i<size;i++){
  const x=view.getInt16(m.dataOffset+((first+i)*m.channels+c)*2,true)/32768-mean;
  real[j]=x*(.5-.5*Math.cos(2*Math.PI*i/(size-1)));
  let bit=size>>1;while(bit&&(j&bit)){j^=bit;bit>>=1;}j^=bit;
 }
 for(let len=2;len<=size;len*=2)for(let off=0;off<size;off+=len)for(let j=0;j<len/2;j++){
  const angle=-2*Math.PI*j/len,wr=Math.cos(angle),wi=Math.sin(angle),a=off+j,b=a+len/2,tr=real[b]*wr-imag[b]*wi,ti=real[b]*wi+imag[b]*wr;
  real[b]=real[a]-tr;imag[b]=imag[a]-ti;real[a]+=tr;imag[a]+=ti;
 }
 let max=0,index=0;for(let k=1;k<=size/2;k++){const power=real[k]**2+imag[k]**2;if(power>max){max=power;index=k;}}
 return max>1e-16?{peakBinHz:index*m.rate/size,resolutionHz:m.rate/size,fftFrames:size}:null;
}

test('R05.6B.1 cached FFT exactly preserves reference bins across channels, silence, DC and changing tones',()=>{
 const seconds=2,pcm=Buffer.alloc(seconds*192000);
 for(let i=0;i<96000;i++){const block=Math.floor(i/12000);pcm.writeInt16LE(block===3?0:Math.round((2000+1000*block)*Math.sin(i*Math.PI/32)),i*4);pcm.writeInt16LE(block===0?4000:block===2?0:Math.round(12000*Math.sin(i*2*Math.PI*(300+block*100)/48000)),i*4+2);}
 const wav=pcmToCaptureWav(pcm,seconds),v=new DataView(wav),m={rate:48000,channels:2,dataOffset:44},r=measureAudioEvidence(wav);
 for(const w of r.windows)for(const c of w.channels)assert.deepEqual(c.spectrum,referenceSpectrum(v,m,w.firstFrame,w.frames,c.channel));
 assert.equal(r.windows[0].channels[1].spectrum,null);assert.equal(r.windows[2].channels[1].spectrum,null);assert.equal(r.windows[3].channels[0].spectrum,null);
});
test('R05.6B.1 simultaneous cooperative measurements keep FFT scratch isolated',async()=>{
 const {wav}=fixture(),a=ab(wav),b=a.slice(0),d=new DataView(b);for(let i=44;i<b.byteLength;i+=2)d.setInt16(i,0,true);
 const [x,y]=await Promise.all([measureAudioEvidenceCooperative(a),measureAudioEvidenceCooperative(b)]);
 assert.deepEqual(x,measureAudioEvidence(a));assert.deepEqual(y,measureAudioEvidence(b));assert.ok(y.windows.every(w=>w.channels.every(c=>c.silent&&c.spectrum===null)));
});

test('R05.6B.2 conservative declared JSON envelope bounds actual repeated rows',async()=>{
 const {wav,session}=fixture(),input={wav:ab(wav),session:new TextEncoder().encode(JSON.stringify(session)).buffer,cfg:new TextEncoder().encode(cfg).buffer,bus,encoding:'utf-8'};
 const r=await buildLocalComparison(input);const actual=r.windows.reduce((n,w)=>n+Buffer.byteLength(JSON.stringify(w.declared)),0);
 assert.ok(actual<=estimateDeclaredPayload(model,r.windowsTotal));assert.ok(estimateDeclaredPayload(model,240)<MAX_DECLARED_PAYLOAD_BYTES);
 for(const row of session.records)row.custom={};const missing=await buildLocalComparison({...input,session:new TextEncoder().encode(JSON.stringify(session)).buffer});
 assert.ok(missing.windows.reduce((n,w)=>n+Buffer.byteLength(JSON.stringify(w.declared)),0)<=estimateDeclaredPayload(model,missing.windowsTotal));
});
test('R05.6B.2 repeated long variable names trigger conservative budget without truncation',()=>{
 const names=Array.from({length:100},(_,i)=>'v'+String(i).padStart(3,'0')+'x'.repeat(124));
 const source=Array.from({length:8},(_,i)=>'[loopsound]\nengine'+i+'.wav\n48000\nengine_rpm\n1000\n1\n'+names.map(n=>'[conditionSingle]\n'+n+'\n1\n1\n').join('')).join('');
 const complex=compileLiveAudioCfg(new TextEncoder().encode(source).buffer,'utf-8');
 assert.equal(complex.layers.length,8);assert.equal(complex.layers[0].conditions.length,100);assert.ok(estimateDeclaredPayload(complex,8)<MAX_DECLARED_PAYLOAD_BYTES);assert.ok(estimateDeclaredPayload(complex,240)>MAX_DECLARED_PAYLOAD_BYTES);
});
test('R05.6B.2 actual browser preflight refuses repeated metadata before DSP',async()=>{
 const {createComparisonFixture}=await import('../sound-comparison-fixture.mjs');
 const input=createComparisonFixture(60,1);
 const names=Array.from({length:100},(_,i)=>'v'+String(i).padStart(3,'0')+'x'.repeat(124));
 const source=Array.from({length:8},(_,i)=>'[loopsound]\nengine'+i+'.wav\n48000\nengine_rpm\n1000\n1\n'+names.map(n=>'[conditionSingle]\n'+n+'\n1\n1\n').join('')).join('');
 let yields=0;await assert.rejects(buildLocalComparison({...input,cfg:new TextEncoder().encode(source).buffer},{yieldControl:async()=>{yields++;}}),/LOCAL_COMPARISON_REPORT_BUDGET/);assert.equal(yields,0);
});
