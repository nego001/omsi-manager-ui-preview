// AI07.04A — local, explicit, non-destructive engineering proposals.
// No model tool calls, filesystem, network or permission changes.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {analyzeLocalAudioQuality} from './local-audio-quality.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
import {renderLocalWavRackAsync} from './local-wav-rack.mjs';
export const MAX_ENGINEERING_WAV_BYTES=8*1024*1024;
export const ENGINEERING_GOALS=Object.freeze([
 Object.freeze({id:'peak-headroom',label:'Atenuar picos acima do teto escolhido',description:'Calcula atenuação a partir do pico digital. Não amplifica nem recupera clipping.'}),
 Object.freeze({id:'low-cut',label:'Experimentar filtro passa-altas',description:'Experimento de redução de graves; não prova que o grave seja ruído.'}),
 Object.freeze({id:'parametric-eq',label:'Experimentar equalização paramétrica',description:'Ajuste de uma banda de frequência; a melhoria perceptiva deve ser avaliada na audição.'})
]);
const refuse=()=>{throw Error('AUDIO_ENGINEERING_REFUSED');};
const sha=async b=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const summary=q=>Object.freeze({peak:Math.max(...q.channels.map(c=>c.peak)),rms:Math.sqrt(q.channels.reduce((s,c)=>s+c.rms*c.rms,0)/q.channels.length),railSamples:q.channels.reduce((s,c)=>s+c.railSamples,0),warnings:Object.freeze([...q.warnings])});

const between=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function engineeringSettings(goal,rate,parameters){
 if(!Number.isInteger(rate)||rate<8000||rate>96000)refuse();
 const maxHz=Math.min(20000,Math.floor(rate*.45));
 const defaults=goal==='peak-headroom'?{targetDb:-3}:goal==='low-cut'?{hz:80,q:.707}:goal==='parametric-eq'?{hz:1000,q:1,db:-3}:null;
 if(!defaults)refuse();
 const values=parameters===undefined?defaults:parameters;
 if(!values||Object.getPrototypeOf(values)!==Object.prototype||Reflect.ownKeys(values).length!==Object.keys(defaults).length)refuse();
 const result={};
 for(const key of Object.keys(defaults)){
  const descriptor=Object.getOwnPropertyDescriptor(values,key);
  if(!descriptor?.enumerable||!Object.hasOwn(descriptor,'value'))refuse();
  result[key]=descriptor.value;
 }
 if(goal==='peak-headroom'){if(!between(result.targetDb,-12,-1))refuse();}
 else if(!between(result.hz,20,maxHz)||!between(result.q,.2,8)||(goal==='parametric-eq'&&!between(result.db,-12,12)))refuse();
 return Object.freeze(result);
}
function measuredDelta(before,after){
 const db=(a,b)=>a>0&&b>0?20*Math.log10(b/a):null;
 return Object.freeze({peakDb:db(before.peak,after.peak),rmsDb:db(before.rms,after.rms),railSamples:after.railSamples-before.railSamples,perceptualImprovementVerified:false});
}

// Three deterministic, distinct settings around the user's selected parameter.
export function engineeringAlternatives(goal,rate,parameters){
 const settings=engineeringSettings(goal,rate,parameters),key=goal==='peak-headroom'?'targetDb':goal==='low-cut'?'hz':'db';
 const value=settings[key],low=key==='targetDb'?-12:key==='hz'?20:-12,high=key==='targetDb'?-1:key==='hz'?Math.min(20000,Math.floor(rate*.45)):12;
 const proposed=key==='hz'?[value,value/2,value*2,value/4,value*4,low,high]:[value,value-3,value+3,value-6,value+6,low,high];
 const unique=[...new Set(proposed.map(v=>Math.max(low,Math.min(high,v))))].slice(0,3).sort((a,b)=>a-b);
 if(unique.length!==3)refuse();
 return Object.freeze(unique.map(v=>engineeringSettings(goal,rate,{...settings,[key]:v})));
}
export const MAX_ENGINEERING_CANDIDATES=3;

// AI07.04E: objective-specific comparison of internally prepared plans, not a quality score.
export const ENGINEERING_CRITERIA=Object.freeze(['manual','min-peak','preserve-rms']);
export const ENGINEERING_DECISION_REASONS=Object.freeze(['manual-choice','metric-priority','listening-preference']);
export function reviewEngineeringCandidates(plans,criterion='manual'){
 if(!ENGINEERING_CRITERIA.includes(criterion)||!Array.isArray(plans)||plans.length<1||plans.length>3)refuse();
 const first=plans[0],hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 if(!first||!hash(first.inputSha256)||new Set(plans.map(p=>p?.id)).size!==plans.length)refuse();
 const rows=plans.map(p=>{
  if(!p||typeof p.id!=='string'||!hash(p.outputSha256)||p.inputSha256!==first.inputSha256||p.goal!==first.goal||p.frames!==first.frames||p.rate!==first.rate||p.channels!==first.channels||p.before!==first.before||!between(p.before?.rms,0,1)||!between(p.after?.rms,0,1)||!between(p.after?.peak,0,1)||p.sourceModified!==false)refuse();
  const metric=criterion==='min-peak'?p.after.peak:criterion==='preserve-rms'?Math.abs(p.after.rms-p.before.rms):null;
  return Object.freeze({id:p.id,outputSha256:p.outputSha256,settings:p.settings,peak:p.after.peak,rms:p.after.rms,metric});
 });
 const best=criterion==='manual'||rows.length<2?null:Math.min(...rows.map(r=>r.metric));
 const preferredIds=best===null?[]:rows.filter(r=>r.metric===best).map(r=>r.id);
 return Object.freeze({criterion,inputSha256:first.inputSha256,goal:first.goal,rows:Object.freeze(rows),preferredIds:Object.freeze(preferredIds),identicalOutputs:new Set(rows.map(r=>r.outputSha256)).size<rows.length,perceptualQualityVerified:false,automaticSelection:false});
}

export function createAudioEngineeringSession(source){
 const info=inspectLocalPcmWav(source);
 if(source.byteLength>MAX_ENGINEERING_WAV_BYTES||!globalThis.crypto?.subtle||typeof globalThis.crypto.randomUUID!=='function')refuse();
 let generation=0,pending=new Map();
 const cancel=()=>{generation++;pending=new Map();};
 async function prepareBatch(goal,{isCurrent=()=>true,parameters}={},multiple=false){
  cancel();const token=generation;
  if(!ENGINEERING_GOALS.some(g=>g.id===goal)||typeof isCurrent!=='function')refuse();
  const settingsList=multiple?engineeringAlternatives(goal,info.rate,parameters):[engineeringSettings(goal,info.rate,parameters)];
  const current=()=>token===generation&&isCurrent(),check=()=>{if(!current())throw Error('AUDIO_ENGINEERING_CANCELLED');};check();
  const snapshot=source.slice(0),inputSha256=await sha(snapshot);check();
  const before=summary(await analyzeLocalAudioQuality(snapshot,current));check();
  const prepared=new Map();
  for(const settings of settingsList){
   const target=settings.targetDb??-3,ceilingDb=goal==='peak-headroom'?target:-1;
   const gainDb=before.peak===0?0:Math.min(0,Math.max(-24,target-20*Math.log10(before.peak)));
   const chain=Object.freeze([Object.freeze(goal==='peak-headroom'?{type:'gain',db:gainDb}:goal==='low-cut'?{type:'highpass',hz:settings.hz,q:settings.q}:{type:'peaking',hz:settings.hz,q:settings.q,db:settings.db})]);
   const output=await renderLocalWavRackAsync(snapshot,chain,ceilingDb,4096,current);check();
   const after=summary(await analyzeLocalAudioQuality(output.bytes,current));check();
   const outputSha256=await sha(output.bytes);check();
   const out=inspectLocalPcmWav(output.bytes);
   if(out.frames!==info.frames||out.channels!==info.channels||out.rate!==info.rate||after.peak>Math.floor(32767*10**(ceilingDb/20))/32768||after.railSamples!==0)refuse();
   const plan=Object.freeze({schemaVersion:1,id:globalThis.crypto.randomUUID(),goal,settings,inputSha256,outputSha256,frames:info.frames,channels:info.channels,rate:info.rate,chain,ceilingDb,before,after,delta:measuredDelta(before,after),peakProtectionGain:output.peakProtectionGain,sourceModified:false,metadataPreserved:false,physicalListeningVerified:false});
   prepared.set(plan.id,{plan,output});
  }
  if(await sha(source)!==inputSha256)refuse();check();
  // Publish all candidates atomically. No partial results on cancellation.
  pending=prepared;
  return Object.freeze([...prepared.values()].map(x=>x.plan));
 }
 async function consume(id,criterion,reason,isCurrent){
  const batch=pending,saved=batch.get(id),token=++generation;pending=new Map();
  if(!saved||!ENGINEERING_DECISION_REASONS.includes(reason)||typeof isCurrent!=='function'||!isCurrent())refuse();
  const review=reviewEngineeringCandidates([...batch.values()].map(c=>c.plan),criterion);
  if(reason==='metric-priority'&&(!review.preferredIds.length||!review.preferredIds.includes(id)))refuse();
  const digest=await sha(source);
  if(token!==generation||!isCurrent()||digest!==saved.plan.inputSha256)refuse();
  const decision=Object.freeze({schemaVersion:1,origin:'explicit-user-approval',reason,selected:saved.plan,review,physicalListeningVerified:false,sourceModified:false});
  return Object.freeze({render:saved.output,decision});
 }
 return Object.freeze({
  cancel,
  async prepare(goal,options){return (await prepareBatch(goal,options))[0];},
  prepareMany(goal,options){return prepareBatch(goal,options,true);},
  async preview(id,side,{isCurrent=()=>true}={}){
   const saved=pending.get(id),token=generation;
   if(!saved||id!==saved.plan.id||!['original','candidate'].includes(side)||typeof isCurrent!=='function'||!isCurrent())refuse();
   const snapshot=source.slice(0);
   if(await sha(snapshot)!==saved.plan.inputSha256||token!==generation||pending.get(id)!==saved||!isCurrent())refuse();
   const bytes=side==='original'?snapshot:saved.output.bytes,m=inspectLocalPcmWav(bytes),frames=Math.min(m.frames,m.rate*3);
   const channels=Array.from({length:m.channels},(_,c)=>{const a=new Float32Array(frames);copyLocalChannel(bytes,c,0,frames,a);return a;});
   return {side,rate:m.rate,frames,channels,monitorGain:.25};
  },
  async approve(id,{isCurrent=()=>true}={}){
   return (await consume(id,'manual','manual-choice',isCurrent)).render;
  },
  async approveReviewed(id,{criterion='manual',reason='manual-choice',isCurrent=()=>true}={}){
   return consume(id,criterion,reason,isCurrent);
  }
 });
}
