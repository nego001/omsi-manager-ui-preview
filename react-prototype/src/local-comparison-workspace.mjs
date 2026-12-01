// Local browser-safe comparison entrypoint. Never accepts imported metrics as measurements.
import {compileLiveAudioCfg} from './local-live-audio-model.mjs';
import {measureAudioEvidenceCooperative} from './local-audio-evidence.mjs';
import {compareCapturedAudio,rebuildComparisonTimeline} from './local-audio-comparison.mjs';
import {diagnoseAudioComparison} from './local-audio-diagnostics.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {decodeBridgePacket} from './openomsi-advanced-bridge.mjs';
export const COMPARISON_FILE_LIMITS=Object.freeze({wav:32*1024*1024,session:8*1024*1024,cfg:1024*1024});
const fail=()=>{throw Error('LOCAL_COMPARISON_REFUSED');};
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
 if(s?.capture?.source!=='explicit-local-sink-monitor'||s.capture.seconds!==m.frames/48000)fail();
 rebuildComparisonTimeline(s);
 const model=compileLiveAudioCfg(cfg,encoding);
 // Bound repeated diagnostic payload/work across 240 windows; no silent truncation.
 const complexity=model.layers.reduce((sum,l)=>sum+1+l.reasons.length+l.conditions.length+l.curves.reduce((n,c)=>n+1+c.points.length,0),0);
 if(complexity>4096)fail();
 check();
 if(!globalThis.crypto?.subtle)fail();
 const digest=await globalThis.crypto.subtle.digest('SHA-256',wav),sha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 check();if(sha256!==s.capture.sha256)fail();
 const evidence=await measureAudioEvidenceCooperative(wav,{signal,yieldControl});check();
 const comparison=compareCapturedAudio(model,s,evidence,bus);check();
 return {...comparison,diagnostics:diagnoseAudioComparison(comparison),wavSha256:sha256,wavMatchesDeclaredHash:true,sessionAuthenticityVerified:false,importedMeasurementsReused:false};
}
export function comparisonSeries(report,line,channel,metric){
 if(![0,1].includes(channel)||!['gain','pitch'].includes(metric)||!report.layers.some(l=>l.line===line))fail();
 return report.windows.map(w=>{
  const d=w.declared.find(r=>r.line===line),o=w.observed[channel];
  const allowed=metric==='gain'?d?.status==='estimated'||d?.status==='condition-false':d?.status==='estimated'&&d.estimatedGain>0;
  return {timeMs:(w.startMs+w.endMs)/2,declared:allowed?(metric==='gain'?d.estimatedGain:d.pitchRatio):null,observed:metric==='gain'?o.rms:o.peakBinHz,status:w.status};
 });
}
