// R05.5B — selected vehicle dependency graph, no OSC execution or filesystem path opens.
import {inspectLocalOmsiCfg,MAX_LOCAL_CFG_BYTES} from './local-omsi-cfg.mjs';
export const MAX_VEHICLE_MAP_ENTRIES=4096,MAX_VEHICLE_MAP_READ_BYTES=8*1024*1024,MAX_VEHICLE_MAP_ROWS=8192;
const fail=()=>{throw Error('LOCAL_VEHICLE_MAP_REFUSED');};
const safe=p=>typeof p==='string'&&p.length>0&&p.length<=1024&&!/[\\:*?"<>|\x00-\x1f\x7f]/u.test(p)&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[. ]$/.test(s));
const ident=s=>/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(s);
const counted=new Map([['script','.osc'],['varnamelist','.txt'],['stringvarnamelist','.txt'],['constfile','.txt']]);
function decode(b,encoding){
 if(!(b instanceof ArrayBuffer)||b.byteLength<1||b.byteLength>MAX_LOCAL_CFG_BYTES||!['utf-8','windows-1252'].includes(encoding))fail();
 const s=new TextDecoder(encoding,{fatal:true}).decode(b);
 if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/u.test(s)||/\r(?!\n)/.test(s))fail();
 const lines=s.split(/\r?\n/);if(lines.length>16384||lines.some(x=>x.length>2048))fail();return lines;
}
export function inspectVehicleBus(bytes,encoding='windows-1252'){
 const lines=decode(bytes,encoding),blocks=[];let current=null;
 for(let i=0;i<lines.length;i++){
  const s=lines[i].trim(),m=/^\[([A-Za-z0-9_]{1,80})\]$/.exec(s);
  if(m){if(blocks.length>=4096)fail();current={tag:m[1],line:i+1,values:[]};blocks.push(current);}
  else if(current&&s)current.values.push({text:s,line:i+1});
 }
 if(!blocks.length)fail();
 const refs=[],issues=[];
 for(const b of blocks){
  const sound=b.tag==='sound'||b.tag==='sound_ai',ext=sound?'.cfg':counted.get(b.tag);if(!ext)continue;
  const count=sound?1:/^(0|[1-9]\d{0,3})$/.test(b.values[0]?.text??'')?Number(b.values[0].text):null;
  const values=sound?b.values:b.values.slice(1);
  if(count===null||count>512||values.length<count){issues.push(Object.freeze({line:b.line,code:'invalid-reference-count'}));continue;}
  if(values.length>count)issues.push(Object.freeze({line:b.line,code:'extra-lines-uninterpreted'}));
  for(const v of values.slice(0,count)){
   const p=v.text.replace(/\\/g,'/');refs.push(Object.freeze({kind:b.tag,line:v.line,path:p,valid:safe(p)&&p.toLowerCase().endsWith(ext)}));
   if(refs.length>MAX_VEHICLE_MAP_ROWS)fail();
  }
 }
 return Object.freeze({refs:Object.freeze(refs),issues:Object.freeze(issues),sourceModified:false,scriptsExecuted:false});
}
export async function mapLocalVehicleAudio(busPath,encoding,files,isCurrent=()=>true){
 if(!safe(busPath)||!/\.bus$/i.test(busPath)||!Array.isArray(files)||!files.length||files.length>MAX_VEHICLE_MAP_ENTRIES||typeof isCurrent!=='function'||!isCurrent())fail();
 const entries=new Map(),folded=new Map();let root=null,readBytes=0;
 for(const f of files){
  if(!f||!safe(f.path)||!Number.isSafeInteger(f.size)||f.size<0||typeof f.read!=='function')fail();
  const parts=f.path.split('/');if(parts.length<2||parts.length>33)fail();if(root===null)root=parts[0];else if(root!==parts[0])fail();
  const p=parts.slice(1).join('/');if(entries.has(p))fail();entries.set(p,f);
  const key=p.toLowerCase(),list=folded.get(key)??[];list.push(p);folded.set(key,list);
 }
 function resolve(p){
  if(!safe(p))return {status:'unsafe-or-invalid',candidate:null};
  const hits=folded.get(p.toLowerCase())??[];
  if(hits.length>1)return {status:'ambiguous-case',candidate:null};
  if(!entries.has(p))return {status:hits.length?'case-mismatch':'missing',candidate:hits[0]??null};
  return {status:'present-unread',candidate:p};
 }
 const cache=new Map();
 async function read(p){
  if(!isCurrent())fail();if(cache.has(p))return cache.get(p);
  const f=entries.get(p);if(!f||f.size>MAX_LOCAL_CFG_BYTES||readBytes+f.size>MAX_VEHICLE_MAP_READ_BYTES)return {status:'budget-refused',bytes:null};
  readBytes+=f.size;let b;try{b=await f.read();}catch{}if(!isCurrent())fail();
  const result=b instanceof ArrayBuffer&&b.byteLength===f.size?{status:'read',bytes:b}:{status:'read-failed',bytes:null};cache.set(p,result);return result;
 }
 const busLocation=resolve(busPath);if(busLocation.status!=='present-unread')fail();
 const bus=await read(busPath);if(!bus.bytes)fail();
 const parsed=inspectVehicleBus(bus.bytes,encoding),rows=[],variables=new Set(),soundReports=[];
 const relative=(parent,p)=>parent.includes('/')?parent.slice(0,parent.lastIndexOf('/')+1)+p:p;
 function append(row){if(rows.length>=MAX_VEHICLE_MAP_ROWS)fail();rows.push(Object.freeze(row));}
 for(const ref of parsed.refs){
  if(!isCurrent())fail();
  const p=relative(busPath,ref.path),resolution=ref.valid?resolve(p):{status:'unsafe-or-invalid',candidate:null};
  let status=resolution.status;
  if(status==='present-unread'&&['sound','sound_ai','varnamelist'].includes(ref.kind)){
   const value=await read(p);status=value.status;
   if(value.bytes){
    try{
     if(ref.kind==='varnamelist'){
      for(const line of decode(value.bytes,encoding)){const v=line.trim();if(ident(v))variables.add(v);}
      status='parsed';
     }else{soundReports.push({path:p,report:inspectLocalOmsiCfg(value.bytes,encoding)});status='parsed';}
    }catch{status='invalid-text';}
   }
  }
  append({parent:busPath,line:ref.line,kind:ref.kind,path:ref.path,...resolution,status});
 }
 const foldedVariables=new Set([...variables].map(v=>v.toLowerCase()));
 for(const {path,report} of soundReports){
  if(!isCurrent())fail();
  for(const layer of report.layers){
   const resolution=layer.referenceStatus==='declared-relative'?resolve(relative(path,layer.path)):{status:'unsafe-or-invalid',candidate:null};
   append({parent:path,line:layer.referenceLine??layer.line,kind:'wav',path:layer.path,...resolution});
   if(layer.pitch){const v=layer.pitch.variable;append({parent:path,line:layer.line,kind:'pitch-variable',path:v,status:variables.has(v)?'listed':foldedVariables.has(v.toLowerCase())?'variable-case-mismatch':'not-in-read-varlists',candidate:null});}
  }
  const lines=report.sourceText.split(/\r?\n/);
  for(const d of report.directives){
   if(!['trigger','volcurve','conditionSingle','conditionInt','conditionBool'].includes(d.tag)||d.valueCount<1)continue;
   const v=lines[d.line]?.trim();if(!v||!ident(v))continue;
   const trigger=d.tag==='trigger';
   append({parent:path,line:d.line,kind:trigger?'trigger-name':'curve-condition-variable',path:v,status:trigger?'declared-not-executed':variables.has(v)?'listed':foldedVariables.has(v.toLowerCase())?'variable-case-mismatch':'not-in-read-varlists',candidate:null});
  }
 }
 if(!isCurrent())fail();
 return Object.freeze({root,busPath,entryCount:entries.size,readBytes,listedVariables:variables.size,rows:Object.freeze(rows),issues:parsed.issues,sourceModified:false,scriptsExecuted:false,wavContentVerified:false,simulatorCompatibilityVerified:false});
}
