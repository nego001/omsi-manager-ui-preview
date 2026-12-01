// Local browser-safe comparison entrypoint. Never accepts imported metrics as measurements.
import {compileLiveAudioCfg} from './local-live-audio-model.mjs';
import {measureAudioEvidenceCooperative} from './local-audio-evidence.mjs';
import {compareCapturedAudio,rebuildComparisonTimeline,isCoordinatedCapture} from './local-audio-comparison.mjs';
import {diagnoseAudioComparison} from './local-audio-diagnostics.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {decodeBridgePacket} from './openomsi-advanced-bridge.mjs';
export const COMPARISON_FILE_LIMITS=Object.freeze({wav:32*1024*1024,session:8*1024*1024,cfg:1024*1024});
const fail=()=>{throw Error('LOCAL_COMPARISON_REFUSED');};
// Conservative UTF-8 JSON envelope for repeated declared rows, not JS heap bytes.
// Reserve both missing and invalid sets even though many states cannot coexist.
export const MAX_DECLARED_PAYLOAD_BYTES=16*1024*1024;
export function estimateDeclaredPayload(model,windows){
 if(!Number.isInteger(windows)||windows<1||windows>240||!Array.isArray(model?.layers)||model.layers.length>128)fail();
 const encoder=new TextEncoder();let perWindow=2;
 for(const layer of model.layers){
  const variables=[...new Set([...(layer.pitch?[layer.pitch.variable]:[]),...layer.curves.map(c=>c.variable),...layer.conditions.map(c=>c.variable)])];
  const envelope={line:layer.line,path:layer.path,status:'trigger-not-observed',condition:false,estimatedGain:'0'.repeat(32),pitchRatio:'0'.repeat(32),trigger:layer.trigger,missing:variables,invalid:[...variables,'gain-range','pitch-range'],reasons:layer.reasons};
  perWindow+=encoder.encode(JSON.stringify(envelope)).byteLength+1;
 }
 return perWindow*windows;
}
export async function buildLocalComparison({wav,session,cfg,bus,encoding='windows-1252'},{signal,yieldControl}={}){
 const check=()=>{if(signal?.aborted)throw Error('LOCAL_COMPARISON_CANCELLED');};check();
 for(const [key,bytes] of Object.entries({wav,session,cfg}))if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>COMPARISON_FILE_LIMITS[key])fail();
 if(typeof bus!=='string'||!['windows-1252','utf-8'].includes(encoding))fail();
 const label=decodeBridgePacket(new TextEncoder().encode(JSON.stringify({version:1,source:'negresco-openomsi-bridge',sequence:1,active:true,busFile:bus}))).busFile;
 if(label!==bus)fail();
 const m=inspectLocalPcmWav(wav);
 if(m.rate!==48000||m.channels!==2||m.frames<48000||m.frames>2880000||m.frames%48000!==0)fail();
 const s=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(session));
 if(s?.capture?.bytes!==wav.byteLength||typeof s.capture.sha256!=='string'||!/^[0-9a-f]{64}$/.test(s.capture.sha256))fail();
 if(!isCoordinatedCapture(s)||s.capture.seconds!==m.frames/48000)fail();
 rebuildComparisonTimeline(s);
 const model=compileLiveAudioCfg(cfg,encoding);
 // Bound repeated diagnostic payload/work across 240 windows; no silent truncation.
 const complexity=model.layers.reduce((sum,l)=>sum+1+l.reasons.length+l.conditions.length+l.curves.reduce((n,c)=>n+1+c.points.length,0),0);
 if(complexity>4096)fail();
 if(estimateDeclaredPayload(model,m.frames/12000)>MAX_DECLARED_PAYLOAD_BYTES)throw Error('LOCAL_COMPARISON_REPORT_BUDGET');
 check();
 if(!globalThis.crypto?.subtle)fail();
 const hash=async bytes=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const [sha256,sessionSha256,cfgSha256]=await Promise.all([hash(wav),hash(session),hash(cfg)]);
 check();
 const inputIdentity=Object.freeze({schemaVersion:1,wavSha256:sha256,sessionSha256,cfgSha256,bus,encoding});
 const revisionId=await hash(new TextEncoder().encode(JSON.stringify(inputIdentity)));
 check();if(sha256!==s.capture.sha256)fail();
 const evidence=await measureAudioEvidenceCooperative(wav,{signal,yieldControl});check();
 const comparison=compareCapturedAudio(model,s,evidence,bus);check();
 return {...comparison,inputIdentity,revisionId,diagnostics:diagnoseAudioComparison(comparison),wavSha256:sha256,wavMatchesDeclaredHash:true,sessionAuthenticityVerified:false,importedMeasurementsReused:false};
}
export function comparisonSeries(report,line,channel,metric){
 if(![0,1].includes(channel)||!['gain','pitch'].includes(metric)||!report.layers.some(l=>l.line===line))fail();
 return report.windows.map(w=>{
  const d=w.declared.find(r=>r.line===line),o=w.observed[channel];
  const allowed=metric==='gain'?d?.status==='estimated'||d?.status==='condition-false':d?.status==='estimated'&&d.estimatedGain>0;
  return {timeMs:(w.startMs+w.endMs)/2,declared:allowed?(metric==='gain'?d.estimatedGain:d.pitchRatio):null,observed:metric==='gain'?o.rms:o.peakBinHz,status:w.status};
 });
}
