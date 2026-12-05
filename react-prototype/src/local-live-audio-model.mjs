// R05.5E.1 — declared parameter model, never audio playback or simulator control.
import {inspectLocalOmsiCfg} from './local-omsi-cfg.mjs';
export const MAX_LIVE_LAYERS=128;
const ident=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(s);
const n=s=>typeof s==='string'&&/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null;
const bounded=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function compileLiveAudioCfg(bytes,encoding='windows-1252'){
 const cfg=inspectLocalOmsiCfg(bytes,encoding);
 if(cfg.layers.length>MAX_LIVE_LAYERS)throw Error('LIVE_AUDIO_LAYER_LIMIT');
 const lines=cfg.sourceText.split(/\r?\n/),groups=new Map();
 for(let i=0;i<cfg.directives.length;i++){
  const d=cfg.directives[i],values=lines.slice(d.line,(cfg.directives[i+1]?.line??lines.length+1)-1).map(x=>x.trim()).filter(Boolean);
  const g=groups.get(d.layerLine)??[];g.push({tag:d.tag,values});groups.set(d.layerLine,g);
 }
 const layers=cfg.layers.map(l=>{
  const reasons=[],curves=[],conditions=[];let curve=null,trigger=null;
  if(l.referenceStatus!=='declared-relative'||l.volume===null||l.extraLines||(l.kind==='loopsound'&&!l.pitch))reasons.push('invalid-layer');
  if(groups.has(null))reasons.push('global-directive-unverified');
  for(const d of groups.get(l.line)??[]){
   const v=d.values;
   if(d.tag!=='pnt')curve=null;
   if(d.tag==='sound'||d.tag==='loopsound')continue;
   if(d.tag==='volcurve'){
    if(v.length!==1||!ident(v[0])){reasons.push('invalid-curve');continue;}
    curve={variable:v[0],points:[]};curves.push(curve);
   }else if(d.tag==='pnt'){
    const x=n(v[0]),y=n(v[1]);
    if(!curve||v.length!==2||!bounded(x,-1e9,1e9)||!bounded(y,0,16)||(curve.points.length&&x<=curve.points.at(-1).x)){reasons.push('invalid-point');continue;}
    curve.points.push({x,y});
   }else if(['conditionSingle','conditionInt','conditionBool'].includes(d.tag)){
    const bool=d.tag==='conditionBool',value=n(v[1]),relation=bool?1:n(v[2]);
    if(v.length!==(bool?2:3)||!ident(v[0])||!bounded(value,-1e9,1e9)||(d.tag!=='conditionSingle'&&!Number.isSafeInteger(value))||(bool&&value!==0&&value!==1)||!Number.isInteger(relation)||relation<0||relation>5){reasons.push('invalid-condition');continue;}
    conditions.push({kind:d.tag,variable:v[0],value,relation});
   }else if(d.tag==='trigger'){
    if(trigger!==null||v.length!==1||!ident(v[0]))reasons.push('invalid-trigger');else trigger=v[0];
   }else if(d.tag==='noloop'&&v.length===0){if(l.kind==='loopsound')reasons.push('unsupported-noloop');}
   else if(!['3d','dir','viewpoint'].includes(d.tag))reasons.push('unsupported-directive:'+d.tag);
  }
  if(curves.some(c=>!c.points.length))reasons.push('empty-curve');
  return {line:l.line,path:l.path,kind:l.kind,baseGain:l.volume,pitch:l.pitch,curves,conditions,trigger,reasons:[...new Set(reasons)]};
 });
 return {layers,variables:[...new Set(layers.flatMap(l=>[...(l.pitch?[l.pitch.variable]:[]),...l.curves.map(c=>c.variable),...l.conditions.map(c=>c.variable)]))].sort()};
}
function interpolate(p,x){
 if(x<=p[0].x)return p[0].y;if(x>=p.at(-1).x)return p.at(-1).y;
 let a=0,b=p.length-1;while(b-a>1){const m=(a+b)>>1;if(p[m].x<=x)a=m;else b=m;}
 return p[a].y+(p[b].y-p[a].y)*(x-p[a].x)/(p[b].x-p[a].x);
}
const compare=(a,b,r)=>[a!==b,a===b,a<b,a>b,a<=b,a>=b][r];
export function evaluateLiveAudio(model,snapshot,expectedBus){
 const latest=snapshot?.latest;
 const context=snapshot?.status!=='receiving'||!latest?.active?'unavailable':latest.busFile!==expectedBus?'bus-mismatch':'declared-label-match';
 const vars=latest?.custom??{};
 const get=k=>Object.hasOwn(vars,k)&&bounded(vars[k],-1e9,1e9)?vars[k]:null;
 const rows=model.layers.map(l=>{
  const missing=[],invalid=[];let gain=null,pitchRatio=null,condition=null;
  let status=context!=='declared-label-match'?context:l.reasons.length?'unsupported':'estimated';
  if(status==='estimated'){
   let pass=true,unknown=false;
   for(const c of l.conditions){const v=get(c.variable);if(v===null){missing.push(c.variable);unknown=true;continue;}
    if((c.kind==='conditionInt'&&!Number.isSafeInteger(v))||(c.kind==='conditionBool'&&v!==0&&v!==1)){invalid.push(c.variable);unknown=true;continue;}
    if(!compare(v,c.value,c.relation))pass=false;
   }
   condition=unknown?null:pass;
   let g=l.baseGain;
   for(const c of l.curves){const v=get(c.variable);if(v===null){missing.push(c.variable);continue;}g*=interpolate(c.points,v);}
   if(!bounded(g,0,256))invalid.push('gain-range');
   if(l.pitch){const v=get(l.pitch.variable);if(v===null)missing.push(l.pitch.variable);else{const ratio=v/l.pitch.reference;if(bounded(ratio,0,64))pitchRatio=ratio;else invalid.push('pitch-range');}}
   if(missing.length||invalid.length){status='unresolved';pitchRatio=null;}
   else {gain=pass?g:0;status=l.trigger?'trigger-not-observed':!pass?'condition-false':l.kind==='sound'?'playback-unverified':'estimated';}
  }
  return {line:l.line,path:l.path,status,condition,estimatedGain:gain,pitchRatio,trigger:l.trigger,missing:[...new Set(missing)],invalid:[...new Set(invalid)],reasons:l.reasons};
 });
 return {context,expectedBus,variables:model.variables,rows,runtimeAttested:false,vehicleIdentityVerified:false,audioMeasured:false,sourceModified:false};
}
