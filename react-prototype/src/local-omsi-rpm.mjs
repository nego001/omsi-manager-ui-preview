// R04.3 — conservative preview of real selected loop layer parameters, not the OMSI runtime.
import {inspectLocalOmsiCfg} from './local-omsi-cfg.mjs';
import {resolveLocalOmsiDependencies} from './local-omsi-dependencies.mjs';
export const MAX_RPM_LAYERS=4,MAX_RPM_AUDIO_BYTES=16*1024*1024;
const fail=()=>{throw Error('LOCAL_OMSI_RPM_REFUSED');};
const number=s=>typeof s==='string'&&/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null;
export function buildLocalRpmLayers(cfgBytes,encoding,dependencies){
 const cfg=inspectLocalOmsiCfg(cfgBytes,encoding),lines=cfg.sourceText.split(/\r?\n/),rows=new Map(dependencies.rows.map(r=>[r.line,r]));
 const grouped=new Map();
 for(let i=0;i<cfg.directives.length;i++){
  const d=cfg.directives[i],values=lines.slice(d.line,(cfg.directives[i+1]?.line??lines.length+1)-1).map(s=>s.trim()).filter(Boolean);
  const list=grouped.get(d.layerLine)??[];list.push({...d,values});grouped.set(d.layerLine,list);
 }
 return Object.freeze(cfg.layers.filter(l=>l.kind==='loopsound').map(l=>{
  const row=rows.get(l.line),curves=[],reasons=[];let curve=null;
  if(!l.pitch||l.volume===null||l.extraLines||l.referenceStatus!=='declared-relative')reasons.push('unverified-loop');
  if(row?.status!=='matched-pcm16'||row.path!==l.path||!row.audio)reasons.push('unverified-audio');
  if(row?.declaredRateDiffers)reasons.push('sample-rate-mismatch');
  if(grouped.has(null))reasons.push('global-directive-unverified');
  for(const d of grouped.get(l.line)??[]){
   if(d.tag==='loopsound')continue;
   if(d.tag!=='pnt'){if(curve&&!curve.points.length)reasons.push('empty-curve');curve=null;}
   if(d.tag==='volcurve'){
    if(d.values.length!==1||d.values[0]!==l.pitch?.variable){reasons.push('unsupported-curve-variable');continue;}
    curve={points:[]};curves.push(curve);
   }else if(d.tag==='pnt'){
    const x=number(d.values[0]),y=number(d.values[1]);
    if(!curve||d.values.length!==2||x===null||y===null||Math.abs(x)>1e9||y<0||y>16||(curve.points.length&&x<=curve.points.at(-1).x)){reasons.push('invalid-curve-point');continue;}
    curve.points.push(Object.freeze({x,y}));
   }else if(!['3d','dir','viewpoint'].includes(d.tag))reasons.push('unsupported-directive:'+d.tag);
  }
  if(curve&&!curve.points.length)reasons.push('empty-curve');
  const frozen=Object.freeze(curves.map(c=>Object.freeze(c.points)));
  return Object.freeze({line:l.line,path:l.path,volume:l.volume,pitch:l.pitch,audio:row?.audio??null,curves:frozen,reasons:Object.freeze([...new Set(reasons)]),eligible:reasons.length===0});
 }));
}
function interpolate(points,x){
 if(x<=points[0].x)return points[0].y;
 if(x>=points.at(-1).x)return points.at(-1).y;
 let lo=0,hi=points.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].x<=x)lo=mid;else hi=mid;}
 const a=points[lo],b=points[hi];return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
}
export function evaluateLocalRpmLayers(layers,rpm){
 if(!Array.isArray(layers)||layers.length>MAX_RPM_LAYERS||!Number.isFinite(rpm)||rpm<0||rpm>5000||layers.some(l=>!l.eligible||!l.pitch||!l.audio)||new Set(layers.map(l=>l.pitch.variable)).size>1)fail();
 const raw=layers.map(l=>{
  const rate=l.pitch.sampleRate*rpm/l.pitch.reference/l.audio.rate;
  let gain=l.volume;for(const c of l.curves)gain*=interpolate(c,rpm);
  const supported=Number.isFinite(rate)&&rate>=.125&&rate<=4&&Number.isFinite(gain)&&gain>=0&&gain<=256;
  return {line:l.line,rate:supported?rate:null,gain:supported?gain:0};
 });
 const total=raw.reduce((n,l)=>n+l.gain,0),scale=total>1?1/total:1;
 return Object.freeze(raw.map(l=>Object.freeze({...l,monitorGain:l.gain*scale*.25})));
}
export async function prepareLocalRpmAudio(name,bytes,encoding,files,dependencies,lines,isCurrent=()=>true){
 const layers=buildLocalRpmLayers(bytes,encoding,dependencies),chosen=lines.map(line=>layers.find(l=>l.line===line));
 if(!Array.isArray(lines)||lines.length<1||lines.length>MAX_RPM_LAYERS||new Set(lines).size!==lines.length||chosen.some(l=>!l?.eligible))fail();
 evaluateLocalRpmLayers(chosen,1200);
 const wanted=new Set(chosen.map(l=>dependencies.root+'/'+l.path)),cfgPath=dependencies.root+'/'+name;
 const selected=files.filter(f=>f.path===cfgPath||wanted.has(f.path));
 if(selected.filter(f=>wanted.has(f.path)).reduce((n,f)=>n+f.size,0)>MAX_RPM_AUDIO_BYTES)fail();
 const captured=new Map(),verified=await resolveLocalOmsiDependencies(name,bytes,encoding,selected.map(f=>({...f,read:async()=>{const b=await f.read();if(wanted.has(f.path))captured.set(f.path,b);return b;}})),isCurrent);
 if(!isCurrent())fail();
 const fresh=buildLocalRpmLayers(bytes,encoding,verified),result=[];
 for(const l of chosen){const f=fresh.find(x=>x.line===l.line),audio=captured.get(dependencies.root+'/'+l.path);if(!f?.eligible||!audio)fail();result.push(Object.freeze({layer:f,bytes:audio}));}
 return Object.freeze(result);
}
