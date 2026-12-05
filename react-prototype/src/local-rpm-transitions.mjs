// R05.4D.2: actual selected PCM metrics, declared curve sweep, optional attenuation-only monitor trim.
import {analyzeLocalAudioQuality} from './local-audio-quality.mjs';
import {describeVehicleSpectrum} from './local-vehicle-sound-intelligence.mjs';
import {evaluateLocalRpmLayers,MAX_RPM_LAYERS,MAX_RPM_AUDIO_BYTES} from './local-omsi-rpm.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
const fail=()=>{throw Error('LOCAL_RPM_TRANSITION_REFUSED');};
const db=n=>n>0?20*Math.log10(n):null;
export async function analyzeLocalRpmTransitions(prepared,isCurrent=()=>true){
 if(!Array.isArray(prepared)||prepared.length<2||prepared.length>MAX_RPM_LAYERS||new Set(prepared.map(p=>p.layer.line)).size!==prepared.length||typeof isCurrent!=='function'||!isCurrent())fail();
 const layers=prepared.map(p=>p.layer);evaluateLocalRpmLayers(layers,1200);
 const unique=new Set(prepared.map(p=>p.bytes));
 if([...unique].some(b=>!(b instanceof ArrayBuffer))||[...unique].reduce((n,b)=>n+b.byteLength,0)>MAX_RPM_AUDIO_BYTES)fail();
 const cache=new Map(),profiles=[];
 for(const p of prepared){
  if(!isCurrent())fail();
  let measured=cache.get(p.bytes);
  if(!measured){
   const m=inspectLocalPcmWav(p.bytes),q=await analyzeLocalAudioQuality(p.bytes,isCurrent);
   const rms=Math.sqrt(q.channels.reduce((n,c)=>n+c.rms*c.rms,0)/m.channels);
   const spectrum=describeVehicleSpectrum(p.bytes,q);
   measured={m,rms,dominantHz:spectrum.windows[Math.floor(spectrum.windows.length/2)]?.dominantHz??null};cache.set(p.bytes,measured);
  }
  const {m,rms,dominantHz}=measured;
  if(m.rate!==p.layer.audio.rate||m.frames!==p.layer.audio.frames||m.channels!==p.layer.audio.channels)fail();
  profiles.push({line:p.layer.line,path:p.layer.path,rms,rmsDbfs:db(rms),dominantHz});
 }
 if(!isCurrent())fail();
 // Attenuate only; do not boost silent/very quiet sources or rewrite declared curves.
 const balanceAvailable=profiles.every(p=>p.rms>=.001),target=balanceAvailable?Math.min(...profiles.map(p=>p.rms)):null;
 const rows=Object.freeze(profiles.map(p=>Object.freeze({...p,trimDb:target===null?0:Math.max(-12,20*Math.log10(target/p.rms))})));
 const report={profiles:rows,balanceAvailable};
 const sweep=[];
 for(let rpm=0;rpm<=5000;rpm+=50){
  const declared=evaluateLocalRpmLayers(layers,rpm),balanced=applyLocalRpmMonitorTrim(declared,report,true);
  const active=declared.filter(v=>v.rate!==null&&v.gain>.001).length;
  const estimate=values=>db(Math.sqrt(values.reduce((sum,v)=>{const p=rows.find(x=>x.line===v.line);return sum+(p.rms*v.monitorGain)**2;},0)));
  sweep.push(Object.freeze({rpm,active,unsupported:declared.filter(v=>v.rate===null).length,rawGainSum:declared.reduce((n,v)=>n+v.gain,0),baselineDbfs:estimate(declared),balancedDbfs:estimate(balanced)}));
 }
 return Object.freeze({...report,sweep:Object.freeze(sweep),sourceModified:false,simulatorCompatibilityVerified:false});
}
export function applyLocalRpmMonitorTrim(values,report,enabled){
 if(!enabled||!report?.balanceAvailable)return values;
 const out=values.map(v=>{
  const row=report.profiles.find(p=>p.line===v.line);
  if(!row||!Number.isFinite(row.trimDb)||row.trimDb< -12||row.trimDb>0)fail();
  return Object.freeze({...v,monitorGain:v.monitorGain*10**(row.trimDb/20)});
 });
 return Object.freeze(out);
}
