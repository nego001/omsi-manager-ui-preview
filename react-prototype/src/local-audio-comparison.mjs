// R05.5E.3A — descriptive associations only; mixed output is not a per-layer measurement.
import {decodeBridgePacket} from './openomsi-advanced-bridge.mjs';
import {createSessionTimeline,correlateCaptureArrival,MAX_SESSION_RECORDS} from './local-capture-sync.mjs';
import {evaluateLiveAudio} from './local-live-audio-model.mjs';
const fail=()=>{throw Error('AUDIO_COMPARISON_REFUSED');};
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const fields=['speed','rpm','gear','throttle','brake','clutch','engine','electrics','doors_open','handbrake','horn','stop_request'];
export const MIN_ASSOCIATION_PAIRS=8;
export function isCoordinatedCapture(session){
 const capture=session?.capture;
 if(session?.source==='coordinated-local-monitor-and-udp')return capture?.source==='explicit-local-sink-monitor';
 return session?.source==='coordinated-wasapi-stream-and-udp'&&capture?.source==='explicit-wasapi-stream-loopback'&&capture.timing?.method==='wasapi-stream-pipe-arrival-v1'&&typeof capture.endpoint==='string'&&capture.endpoint.length>=4&&capture.endpoint.length<=2048&&capture.endpoint.length%4===0&&/^[0-9a-f]+$/.test(capture.endpoint);
}
export function rebuildComparisonTimeline(session){
 if(!obj(session)||session.schemaVersion!==1||!['coordinated-local-monitor-and-udp','coordinated-wasapi-stream-and-udp'].includes(session.source)||!Array.isArray(session.records)||session.records.length>MAX_SESSION_RECORDS)fail();
 const timeline=createSessionTimeline();let previous=null;
 for(const r of session.records){
  if(!obj(r)||!obj(r.signals)||!obj(r.custom)||typeof r.active!=='boolean'||!Number.isSafeInteger(r.sequence)||r.sequence<1||!Number.isSafeInteger(r.missingEstimate)||r.missingEstimate<0||typeof r.breakBefore!=='boolean'||!finite(r.arrivalMs,0,120000)||Object.keys(r.signals).length!==fields.length||fields.some(k=>!Object.hasOwn(r.signals,k)))fail();
  const expected=previous===null?0:r.sequence-previous-1;
  if(expected!==r.missingEstimate)fail();
  const wire={version:1,source:'negresco-openomsi-bridge',sequence:r.sequence,active:r.active};
  if(r.active){
   if(r.busFile!==null)wire.busFile=r.busFile;
   wire.custom=r.custom;
   for(const k of fields)if(r.signals[k]!==null)wire[k]=r.signals[k];
  }else if(r.busFile!==null||Object.keys(r.custom).length||fields.some(k=>r.signals[k]!==null))fail();
  const decoded=decodeBridgePacket(new TextEncoder().encode(JSON.stringify(wire)));
  if(decoded.busFile!==r.busFile)fail();
  timeline.ingest({...decoded,missingEstimate:r.missingEstimate},r.arrivalMs);previous=r.sequence;
 }
 const records=timeline.snapshot();
 if(records.some((r,i)=>r.breakBefore!==session.records[i].breakBefore))fail();
 return records;
}
export function describeAssociation(pairs){
 const n=pairs.length;
 if(n<MIN_ASSOCIATION_PAIRS)return {pairs:n,status:'insufficient-pairs',pearson:null};
 let sx=0,sy=0;for(const [x,y] of pairs){sx+=x;sy+=y;}
 const mx=sx/n,my=sy/n;let xx=0,yy=0,xy=0;
 for(const [x,y] of pairs){const a=x-mx,b=y-my;xx+=a*a;yy+=b*b;xy+=a*b;}
 if(xx<=1e-16||yy<=1e-16)return {pairs:n,status:'insufficient-variation',pearson:null};
 return {pairs:n,status:'descriptive-only',pearson:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)))};
}
export function compareCapturedAudio(model,session,evidence,expectedBus){
 if(typeof expectedBus!=='string'||!expectedBus||!evidence||evidence.audioMeasured!==true||!obj(session?.capture)||!isCoordinatedCapture(session)||session.capture.seconds*1000!==evidence.durationMs)fail();
 const records=rebuildComparisonTimeline(session),alignment=correlateCaptureArrival({evidence,timing:session.capture.timing},records);
 const bySeq=new Map(records.map(r=>[r.sequence,r]));
 const groups=model.layers.map(l=>({line:l.line,path:l.path,channels:Array.from({length:evidence.channels},()=>({gain:[],pitch:[]})),statusCounts:{}}));
 const windows=[];let matchedBus=0;
 for(let i=0;i<evidence.windows.length;i++){
  const w=evidence.windows[i],a=alignment.rows[i],r=bySeq.get(a.sequence);
  const observed=w.channels.map(c=>({channel:c.channel,rms:c.rms,rmsDbfs:c.rmsDbfs,peak:c.peak,peakBinHz:c.spectrum?.peakBinHz??null,resolutionHz:c.spectrum?.resolutionHz??null,silent:c.silent,railSamples:c.railSamples}));
  let status=a.status,declared=[];
  if(r&&a.status==='arrival-correlated-estimate'){
   if(r.busFile!==expectedBus)status='bus-mismatch';
   else{
    matchedBus++;
    declared=evaluateLiveAudio(model,{status:'receiving',latest:r},expectedBus).rows;
    for(let k=0;k<declared.length;k++){
     const row=declared[k],g=groups[k];g.statusCounts[row.status]=(g.statusCounts[row.status]??0)+1;
     for(let c=0;c<observed.length;c++){
      const o=observed[c],dest=g.channels[c];
      if((row.status==='estimated'||row.status==='condition-false')&&finite(row.estimatedGain,0,256)&&finite(o.rms,0,1))dest.gain.push([row.estimatedGain,o.rms]);
      if(row.status==='estimated'&&row.estimatedGain>0&&finite(row.pitchRatio,Number.MIN_VALUE,64)&&finite(o.peakBinHz,Number.MIN_VALUE,24000))dest.pitch.push([row.pitchRatio,o.peakBinHz]);
     }
    }
   }
  }
  windows.push({firstFrame:w.firstFrame,startMs:w.startMs,endMs:w.endMs,status,sequence:r?.sequence??null,arrivalSkewMs:a.arrivalSkewMs,observed,declared});
 }
 const layers=groups.map(g=>({line:g.line,path:g.path,statusCounts:g.statusCounts,channels:g.channels.map((c,channel)=>({channel,declaredGainVsMixedRms:describeAssociation(c.gain),declaredPitchVsMixedPeakBin:describeAssociation(c.pitch)}))}));
 return {schemaVersion:1,method:'descriptive-mixed-output-association',expectedBus,windowsTotal:windows.length,arrivalMatched:alignment.matched,declaredBusMatched:matchedBus,layers,windows,absoluteErrorBoundMs:null,clockSynchronizationVerified:false,simulatorOriginVerified:false,layerIsolationVerified:false,vehicleIdentityVerified:false,perLayerAudioMeasured:false,causalAttributionVerified:false,sourceModified:false};
}
