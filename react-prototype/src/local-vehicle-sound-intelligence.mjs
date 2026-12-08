// R05.4C: declared-name hints and separately measured, bounded spectral observations.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {analyzeLocalWav} from './local-spectrum.mjs';
export const MAX_VEHICLE_SPECTRAL_FILES=256;
const aliases={
 engine:['engine','motor','rpm','drehzahl','motordrehzahl','idle','marcha lenta'],
 turbo:['turbo','turbina','turbolader','boost','wastegate'],
 compressor:['compressor','kompressor','luftpresser'],
 pneumatic:['pneumatic','pneumatico','pneumatica','airbrake','air brake','druckluft','freio ar','air release','purga'],
 exhaust:['exhaust','auspuff','descarga','escapamento'],
 transmission:['transmission','getriebe','gearbox','gear','cambio','marcha'],
 climate:['hvac','airconditioning','air conditioning','arcondicionado','ar condicionado','klima','aircon'],
 doors:['door','doors','porta','portas','tuer','tuersteuerung','tur'],
 brakes:['brake','brakes','freio','freios','bremse'],
 electrical:['electrical','eletrico','alternator','alternador','relay','rele','starter','anlasser'],
 horn:['horn','buzina','hupe']
};
const normalized=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z]+/g,' ').trim();
function roles(s){
 const text=' '+normalized(s)+' ';
 // Avoid ambiguous short single tokens ("tur" and "marcha" alone are not precise enough).
 return Object.entries(aliases).filter(([_,words])=>words.some(w=>w!=='tur'&&w!=='marcha'&&text.includes(' '+w+' '))).map(([k])=>k);
}
export function createVehicleSoundHints(cfg){
 const byPath=new Map(),byLine=new Map(),lines=cfg.sourceText.split(/\r?\n/);
 for(const l of cfg.layers){
  if(l.referenceStatus!=='declared-relative')continue;
  const record=byPath.get(l.path)??{pitchVariables:new Set(),triggers:new Set(),evidence:new Map()};
  byPath.set(l.path,record);byLine.set(l.line,record);
  if(l.pitch){
   record.pitchVariables.add(l.pitch.variable);
   for(const k of roles(l.pitch.variable)){const e=record.evidence.get(k)??new Set();e.add('cfg-pitch-variable');record.evidence.set(k,e);}
  }
 }
 for(let i=0;i<cfg.directives.length;i++){
  const d=cfg.directives[i],record=byLine.get(d.layerLine);
  if(!record||d.tag!=='trigger'||d.valueCount!==1)continue;
  const values=lines.slice(d.line,(cfg.directives[i+1]?.line??lines.length+1)-1).map(s=>s.trim()).filter(Boolean);
  if(values.length!==1||!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(values[0]))continue;
  record.triggers.add(values[0]);
  for(const k of roles(values[0])){const e=record.evidence.get(k)??new Set();e.add('cfg-trigger-name');record.evidence.set(k,e);}
 }
 return path=>{
  const record=byPath.get(path),evidence=new Map();
  for(const [k,v] of record?.evidence??[])evidence.set(k,new Set(v));
  for(const k of roles(path.replace(/\.wav$/i,''))){const e=evidence.get(k)??new Set();e.add('file-path-name');evidence.set(k,e);}
  return Object.freeze({suggestions:Object.freeze([...evidence].map(([role,sources])=>Object.freeze({role,sources:Object.freeze([...sources])}))),pitchVariables:Object.freeze([...(record?.pitchVariables??[])]),triggers:Object.freeze([...(record?.triggers??[])]),acousticIdentityVerified:false});
 };
}
export function describeVehicleSpectrum(bytes,quality){
 const m=inspectLocalPcmWav(bytes);
 if(m.frames<256)return Object.freeze({status:'too-short',channel:null,fftSize:null,binSpacingHz:null,windows:Object.freeze([])});
 const channel=quality.channels.reduce((best,c,i)=>c.rms>quality.channels[best].rms?i:best,0);
 const n=[2048,1024,512,256].find(n=>n<=m.frames);
 const starts=[...new Set([0,Math.floor((m.frames-n)/2),m.frames-n])],windows=[];
 for(const first of starts){
  const a=analyzeLocalWav(bytes,first,first+n,channel,n),peak=a.rms<.001?null:a.spectrum.dominantBin;
  windows.push(Object.freeze({startSeconds:first/m.rate,rmsDbfs:a.rmsDbfs,dominantHz:peak?.hz??null,dominantDbfs:peak?.dbfs??null}));
 }
 return Object.freeze({status:'measured-sampled-windows',channel,fftSize:n,binSpacingHz:m.rate/n,windows:Object.freeze(windows)});
}
