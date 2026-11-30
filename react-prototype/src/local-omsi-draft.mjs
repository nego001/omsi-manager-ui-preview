// R04.4 — text-only numeric parameter draft. No disk writes or script evaluation.
import {inspectLocalOmsiCfg,MAX_LOCAL_CFG_BYTES} from './local-omsi-cfg.mjs';
const fail=()=>{throw Error('LOCAL_OMSI_DRAFT_REFUSED');};
const number=s=>typeof s==='string'&&/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null;
const ident=s=>/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(s);
const bounds=(n,min,max,int=false)=>n!==null&&Number.isFinite(n)&&n>=min&&n<=max&&(!int||Number.isSafeInteger(n));
export function inspectLocalOmsiEditFields(bytes,encoding){
 const report=inspectLocalOmsiCfg(bytes,encoding),lines=report.sourceText.split(/\r?\n/),fields=[],curves=[];
 let curve=null,layer=null,layerValid=false;
 for(let i=0;i<report.directives.length;i++){
  const d=report.directives[i],end=(report.directives[i+1]?.line??lines.length+1)-1;
  const values=[];for(let j=d.line;j<end;j++)if(lines[j].trim())values.push({line:j+1,text:lines[j].trim()});
  const add=(index,kind,min,max,int=false,group=null)=>{
   const x=values[index],value=number(x?.text);if(!bounds(value,min,max,int))return false;
   fields.push(Object.freeze({line:x.line,layerLine:layer,kind,value,min,max,integer:int,group}));return true;
  };
  if(d.tag!=='pnt')curve=null;
  if(d.tag==='sound'||d.tag==='loopsound'){
   layer=d.line;const l=report.layers.find(x=>x.line===layer);
   layerValid=Boolean(l&&l.referenceStatus==='declared-relative'&&!l.extraLines&&l.volume!==null&&(d.tag!=='loopsound'||l.pitch));
   if(!layerValid)continue;
   if(d.tag==='loopsound'){add(1,'sample-rate',100,384000,true);add(3,'pitch-reference',Number.MIN_VALUE,1e9);}
   add(d.tag==='sound'?1:4,'volume',0,16);continue;
  }
  if(layer===null||!layerValid)continue;
  if(d.tag==='volcurve'&&values.length===1&&ident(values[0].text)){curve={id:d.line,points:[],valid:true};curves.push(curve);}
  else if(d.tag==='pnt'&&curve){
   const x=number(values[0]?.text),y=number(values[1]?.text);
   if(values.length!==2||!bounds(x,-1e9,1e9)||!bounds(y,0,16)||(curve.points.length&&x<=curve.points.at(-1).x)){curve.valid=false;continue;}
   curve.points.push({x,y,xLine:values[0].line,yLine:values[1].line});add(0,'curve-x',-1e9,1e9,false,curve.id);add(1,'curve-y',0,16,false,curve.id);
  }else if(['conditionSingle','conditionInt','conditionBool'].includes(d.tag)){
   const bool=d.tag==='conditionBool',int=d.tag!=='conditionSingle';
   if(values.length!==(bool?2:3)||!ident(values[0].text)||!bounds(number(values[1].text),bool?0:-1e9,bool?1:1e9,int)||(!bool&&!bounds(number(values[2].text),0,5,true)))continue;
   add(1,'condition-value',bool?0:-1e9,bool?1:1e9,int);
   if(!bool)add(2,'condition-relation',0,5,true);
  }
 }
 const invalid=new Set(curves.filter(c=>!c.valid||!c.points.length).map(c=>c.id));
 return Object.freeze({sourceText:report.sourceText,layers:report.layers,fields:Object.freeze(fields.filter(f=>!invalid.has(f.group))),curves:Object.freeze(curves.filter(c=>!invalid.has(c.id)).map(c=>Object.freeze({id:c.id,points:Object.freeze(c.points.map(Object.freeze))})))});
}
export function draftLocalOmsiCfg(bytes,encoding,patches){
 const model=inspectLocalOmsiEditFields(bytes,encoding),fields=new Map(model.fields.map(f=>[f.line,f]));
 if(!Array.isArray(patches)||patches.length<1||patches.length>512)fail();
 const changes=new Map();
 for(const p of patches){
  if(!p||!Number.isSafeInteger(p.line)||changes.has(p.line)||!fields.has(p.line))fail();
  const f=fields.get(p.line),n=number(p.value);
  if(!bounds(n,f.min,f.max,f.integer)||p.value.length>64)fail();
  changes.set(p.line,{value:n,text:p.value});
 }
 for(const c of model.curves){
  let last=-Infinity;for(const p of c.points){const x=changes.get(p.xLine)?.value??p.x;if(x<=last)fail();last=x;}
 }
 // Preserve original line separators, whitespace and all non-target text.
 const parts=model.sourceText.split(/(\r?\n)/);
 for(const [line,p] of changes){
  const i=(line-1)*2;parts[i]=parts[i].replace(/^(\s*)\S+(\s*)$/,(_,a,b)=>a+p.text+b);
 }
 const text=parts.join('');
 if(new TextEncoder().encode(text).byteLength>MAX_LOCAL_CFG_BYTES)fail();
 // Validate a UTF-8 text representation; no legacy byte re-encoding or export in this stage.
 const verification=inspectLocalOmsiEditFields(new TextEncoder().encode(text).buffer,'utf-8');
 const resultFields=new Map(verification.fields.map(f=>[f.line,f]));
 for(const [line,p] of changes)if(resultFields.get(line)?.value!==p.value)fail();
 return Object.freeze({text,changes:Object.freeze([...changes].map(([line,p])=>Object.freeze({line,kind:fields.get(line).kind,before:fields.get(line).value,after:p.value}))),sourceModified:false,exportAuthorized:false,simulatorCompatibilityVerified:false});
}
