// R04.5 — manual event audition of verified one-shot WAVs. Not OMSI script execution.
import {inspectLocalOmsiCfg} from './local-omsi-cfg.mjs';
import {resolveLocalOmsiDependencies} from './local-omsi-dependencies.mjs';
export const MAX_EVENT_LAYERS=4,MAX_EVENT_BYTES=16*1024*1024;
const fail=()=>{throw Error('LOCAL_OMSI_EVENT_REFUSED');};
const name=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(s);
const num=s=>typeof s==='string'&&/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null;
const bounded=n=>n!==null&&Number.isFinite(n)&&Math.abs(n)<=1e9;
export function buildLocalEventLayers(bytes,encoding,dependencies){
 const cfg=inspectLocalOmsiCfg(bytes,encoding),lines=cfg.sourceText.split(/\r?\n/),rows=new Map(dependencies.rows.map(r=>[r.line,r])),groups=new Map();
 for(let i=0;i<cfg.directives.length;i++){
  const d=cfg.directives[i],values=lines.slice(d.line,(cfg.directives[i+1]?.line??lines.length+1)-1).map(s=>s.trim()).filter(Boolean);
  const group=groups.get(d.layerLine)??[];group.push({...d,values});groups.set(d.layerLine,group);
 }
 const out=[];
 for(const l of cfg.layers){
  const directives=groups.get(l.line)??[];
  if(!directives.some(d=>d.tag==='trigger'))continue;
  const row=rows.get(l.line),reasons=[],conditions=[];let trigger=null;
  if(l.kind!=='sound'||l.volume===null||l.extraLines||l.referenceStatus!=='declared-relative')reasons.push('unverified-one-shot');
  if(row?.status!=='matched-pcm16'||row.path!==l.path||!row.audio)reasons.push('unverified-audio');
  if(groups.has(null))reasons.push('global-directive-unverified');
  for(const d of directives){
   const x=d.values;
   if(d.tag==='sound')continue;
   if(d.tag==='trigger'){if(trigger!==null||x.length!==1||!name(x[0]))reasons.push('invalid-trigger');else trigger=x[0];}
   else if(['conditionSingle','conditionInt','conditionBool'].includes(d.tag)){
    const bool=d.tag==='conditionBool',int=d.tag!=='conditionSingle',value=num(x[1]),relation=bool?1:num(x[2]);
    if(x.length!==(bool?2:3)||!name(x[0])||!bounded(value)||(int&&!Number.isSafeInteger(value))||(bool&&value!==0&&value!==1)||!Number.isInteger(relation)||relation<0||relation>5){reasons.push('invalid-condition');continue;}
    conditions.push(Object.freeze({kind:d.tag,variable:x[0],value,relation}));
   }else if(d.tag==='noloop'&&x.length===0)continue;
   else if(['3d','dir','viewpoint'].includes(d.tag))continue; // explicitly non-spatial preview
   else reasons.push('unsupported-directive:'+d.tag);
  }
  if(trigger===null)reasons.push('missing-trigger');
  out.push(Object.freeze({line:l.line,path:l.path,trigger,volume:l.volume,conditions:Object.freeze(conditions),reasons:Object.freeze([...new Set(reasons)]),eligible:reasons.length===0}));
 }
 return Object.freeze(out);
}
function compare(a,b,r){return [a!==b,a===b,a<b,a>b,a<=b,a>=b][r];}
export function evaluateLocalEvent(layers,trigger,variables){
 if(!Array.isArray(layers)||layers.length>4096||!name(trigger)||!Array.isArray(variables)||variables.length>256)fail();
 const state=new Map();
 for(const v of variables){if(!v||!name(v.name)||state.has(v.name)||typeof v.value!=='number'||!bounded(v.value))fail();state.set(v.name,v.value);}
 return Object.freeze(layers.filter(l=>l.trigger===trigger).map(l=>{
  let status=l.eligible?'ready':'blocked';
  if(l.eligible){
   let unknown=false,negative=false;
   for(const c of l.conditions){const a=state.get(c.variable);if(a===undefined||(c.kind==='conditionInt'&&!Number.isSafeInteger(a))||(c.kind==='conditionBool'&&a!==0&&a!==1)){unknown=true;continue;}if(!compare(a,c.value,c.relation))negative=true;}
   if(unknown)status='unresolved';else if(negative)status='condition-false';
  }
  return Object.freeze({line:l.line,path:l.path,status});
 }));
}
export async function prepareLocalEventAudio(cfgName,bytes,encoding,files,dependencies,trigger,variables,isCurrent=()=>true){
 const layers=buildLocalEventLayers(bytes,encoding,dependencies),evaluation=evaluateLocalEvent(layers,trigger,variables);
 // Refuse partial playback if any layer for this event is unresolved or unsupported.
 if(evaluation.some(l=>l.status==='blocked'||l.status==='unresolved'))fail();
 const active=evaluation.filter(l=>l.status==='ready');
 if(!active.length||active.length>MAX_EVENT_LAYERS)fail();
 const wanted=new Set(active.map(l=>dependencies.root+'/'+l.path)),cfgPath=dependencies.root+'/'+cfgName;
 const selected=files.filter(f=>f.path===cfgPath||wanted.has(f.path));
 if(selected.filter(f=>wanted.has(f.path)).reduce((n,f)=>n+f.size,0)>MAX_EVENT_BYTES)fail();
 const captured=new Map();
 const fresh=await resolveLocalOmsiDependencies(cfgName,bytes,encoding,selected.map(f=>({...f,read:async()=>{const b=await f.read();if(wanted.has(f.path))captured.set(f.path,b);return b;}})),isCurrent);
 if(!isCurrent())fail();
 const current=buildLocalEventLayers(bytes,encoding,fresh);
 const chosen=active.map(a=>current.find(l=>l.line===a.line));
 if(chosen.some(l=>!l?.eligible))fail();
 const total=chosen.reduce((n,l)=>n+l.volume,0),scale=.25/Math.max(1,total);
 return Object.freeze(chosen.map(l=>{const b=captured.get(dependencies.root+'/'+l.path);if(!b)fail();return Object.freeze({line:l.line,path:l.path,bytes:b,monitorGain:l.volume*scale});}));
}
