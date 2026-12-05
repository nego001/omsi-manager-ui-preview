// R04.2 — only browser-selected file objects, never filesystem path opens.
import {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES} from './local-pcm-wav.mjs';
import {inspectLocalOmsiCfg,MAX_LOCAL_CFG_BYTES} from './local-omsi-cfg.mjs';
export const MAX_FOLDER_ENTRIES=4096,MAX_DEPENDENCY_READ_BYTES=128*1024*1024;
const fail=()=>{throw Error('LOCAL_OMSI_DEPENDENCIES_REFUSED');};
const safe=p=>typeof p==='string'&&p.length<=1024&&!/[\\:*?"<>|\x00-\x1f\x7f]/u.test(p)&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[. ]$/.test(s));
export async function resolveLocalOmsiDependencies(cfgName,cfgBytes,encoding,files,isCurrent=()=>true){
 const report=inspectLocalOmsiCfg(cfgBytes,encoding);
 if(!safe(cfgName)||cfgName.includes('/')||!/\.cfg$/i.test(cfgName)||!Array.isArray(files)||files.length<1||files.length>MAX_FOLDER_ENTRIES)fail();
 const entries=new Map(),folded=new Map();let root=null;
 for(const f of files){
  if(!f||!safe(f.path)||!Number.isSafeInteger(f.size)||f.size<0||typeof f.read!=='function')fail();
  const parts=f.path.split('/');if(parts.length<2||parts.length>33)fail();
  if(root===null)root=parts[0];else if(root!==parts[0])fail();
  const path=parts.slice(1).join('/');
  if(entries.has(path))fail();
  entries.set(path,f);const lower=path.toLowerCase(),list=folded.get(lower)??[];list.push(path);folded.set(lower,list);
 }
 let readBytes=0;
 async function read(f,limit){
  if(!isCurrent())fail();
  if(f.size>limit||readBytes+f.size>MAX_DEPENDENCY_READ_BYTES)fail();
  readBytes+=f.size;
  const b=await f.read();if(!isCurrent()||!(b instanceof ArrayBuffer)||b.byteLength!==f.size)fail();return b;
 }
 const cfg=entries.get(cfgName);
 if(!cfg||folded.get(cfgName.toLowerCase())?.length!==1||cfg.size!==cfgBytes.byteLength)fail();
 const actual=new Uint8Array(await read(cfg,MAX_LOCAL_CFG_BYTES)),expected=new Uint8Array(cfgBytes);
 if(actual.some((x,i)=>x!==expected[i]))fail();
 const results=new Map(),matched=new Set(),rows=[];
 for(const l of report.layers){
  if(!isCurrent())fail();
  let item;
  if(l.referenceStatus!=='declared-relative')item={status:'unsafe-or-invalid',candidate:null,audio:null};
  else if(results.has(l.path))item=results.get(l.path);
  else{
   const candidates=folded.get(l.path.toLowerCase())??[],f=entries.get(l.path);
   if(candidates.length>1)item={status:'ambiguous-case',candidate:null,audio:null};
   else if(!f)item={status:candidates.length?'case-mismatch':'missing',candidate:candidates[0]??null,audio:null};
   else{
    matched.add(l.path);
    if(f.size>MAX_LOCAL_WAV_BYTES||readBytes+f.size>MAX_DEPENDENCY_READ_BYTES)item={status:'budget-refused',candidate:l.path,audio:null};
    else{
     let b=null;
     try{b=await read(f,MAX_LOCAL_WAV_BYTES);}catch{if(!isCurrent())fail();item={status:'read-failed',candidate:l.path,audio:null};}
     if(b){try{const m=inspectLocalPcmWav(b);item={status:'matched-pcm16',candidate:l.path,audio:Object.freeze({channels:m.channels,rate:m.rate,frames:m.frames,durationSeconds:m.durationSeconds})};}catch{item={status:'invalid-or-unsupported-wav',candidate:l.path,audio:null};}}
    }
   }
   item=Object.freeze(item);results.set(l.path,item);
  }
  rows.push(Object.freeze({line:l.line,path:l.path,...item,declaredRateDiffers:item.audio!==null&&l.pitch!==null&&item.audio.rate!==l.pitch.sampleRate}));
 }
 const counts={};for(const row of rows)counts[row.status]=(counts[row.status]??0)+1;
 const unmatchedWavs=[...entries.keys()].filter(p=>/\.wav$/i.test(p)&&!matched.has(p)).sort();
 return Object.freeze({root,cfgIdentityVerified:true,entryCount:entries.size,readBytes,rows:Object.freeze(rows),counts:Object.freeze(counts),unmatchedWavs:Object.freeze(unmatchedWavs),allReferencesMatched:rows.length>0&&rows.every(r=>r.status==='matched-pcm16'),simulatorCompatibilityVerified:false,sourceModified:false});
}
