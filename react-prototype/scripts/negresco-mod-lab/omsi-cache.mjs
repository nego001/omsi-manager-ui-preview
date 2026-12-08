// F4.06A.3: explicitly owned, in-memory LRU of successful synthetic admission receipts.
// The independent verification API never uses this cache.
import {createHash} from 'node:crypto';
import {MOD_ADMISSION_SCHEMA,runFixtureModAnalysis} from './omsi-admission.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_CACHE_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max&&!Object.is(v,-0);
const sha=v=>createHash('sha256').update(v).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
const MAX_INPUT=16*1024*1024,MAX_RETAINED=16*1024*1024;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function array(v,max){
 if(!Array.isArray(v)||v.length>max||Reflect.ownKeys(v).length!==v.length+1)refuse();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();return d.value;});
}
function string(v,max){if(typeof v!=='string'||v.length>max)refuse();return v;}
function snapshot(v){
 let bytes=0;
 const files=array(v,256).map(row=>{
  const f=exact(row,['path','bytes','cfgKind']);
  string(f.path,240);
  if(![null,'model','sound'].includes(f.cfgKind)||!Buffer.isBuffer(f.bytes)||f.bytes.length>MAX_INPUT-bytes)refuse();
  bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
 }).sort((a,b)=>order(a.path,b.path));
 return {files,manifest:files.map(f=>({path:f.path,cfgKind:f.cfgKind,size:f.bytes.length,sha256:sha(f.bytes)}))};
}
function normalize(request){
 const q=exact(request,['schema','scope','operation','input']);
 if(q.schema!==MOD_ADMISSION_SCHEMA||q.scope!=='synthetic-fixture'||!['unified-analysis','revision-comparison'].includes(q.operation))refuse();
 const unified=q.operation==='unified-analysis';
 const x=exact(q.input,['scope','packagePath','encoding','textureRoots','limits',...(unified?['files','thresholds','ranges']:['before','after'])]);
 if(x.scope!==q.scope||!['utf-8','windows-1252'].includes(x.encoding))refuse();
 string(x.packagePath,240);
 const textureRoots=array(x.textureRoots,16).map(v=>string(v,240));
 const bounds={maxDependencies:4096,maxScriptReferences:8192,maxScriptFindings:8192,maxDiagnostics:8192,maxReportBytes:2097152,
  ...(unified?{maxAssetFindings:8192,maxDeclarations:8192,maxPoints:8192,maxPhysicsFindings:8192,maxReviewItems:24576}:{maxChanges:8192})};
 const limits=exact(x.limits,Object.keys(bounds));
 for(const [k,max] of Object.entries(bounds))if(!int(limits[k],k==='maxReportBytes'?1:0,max))refuse();
 const common={scope:x.scope,packagePath:x.packagePath,encoding:x.encoding,textureRoots,limits};
 const key={version:'negresco.omsi.cache-key.v1',schema:q.schema,operation:q.operation,...common};
 let input;
 if(unified){
  const thresholds=exact(x.thresholds,['triangles','texturePixels','audioStoredBytes']);
  if(!int(thresholds.triangles,0,500000)||!int(thresholds.texturePixels,1,67108864)||!int(thresholds.audioStoredBytes,1,MAX_INPUT))refuse();
  const ranges=array(x.ranges,128).map(v=>{
   const r=exact(v,['kind','name','min','max']);
   if(!['constant','curve-x','curve-y'].includes(r.kind)||typeof r.name!=='string'||!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(r.name)||
    ![r.min,r.max].every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e12&&!Object.is(n,-0))||r.min>r.max)refuse();
   return r;
  });
  const {files,manifest}=snapshot(x.files);
  Object.assign(key,{thresholds,ranges,files:manifest});input={...common,thresholds,ranges,files};
 }else{
  const a=snapshot(x.before),b=snapshot(x.after);
  Object.assign(key,{before:a.manifest,after:b.manifest});input={...common,before:a.files,after:b.files};
 }
 return {key:sha(JSON.stringify(key)),request:{schema:q.schema,scope:q.scope,operation:q.operation,input}};
}
export function createFixtureModCache(config){
 try{
  const c=exact(config,['scope','maxEntries','maxRetainedBytes']);
  if(c.scope!=='synthetic-fixture'||!int(c.maxEntries,1,32)||!int(c.maxRetainedBytes,1,MAX_RETAINED))refuse();
  const entries=new Map();
  let retainedBytes=0,closed=false;
  const counts={hits:0,misses:0,evictions:0,oversized:0,refused:0};
  const bump=k=>{if(counts[k]<Number.MAX_SAFE_INTEGER)counts[k]++;};
  function analyze(request){
   try{
    if(closed)refuse();
    const n=normalize(request);
    if(entries.has(n.key)){
     const e=entries.get(n.key);entries.delete(n.key);entries.set(n.key,e);bump('hits');return e.receipt;
    }
    bump('misses');
    const receipt=runFixtureModAnalysis(n.request);
    // Charge serialized receipt (including report and wire) plus key, not measured heap.
    const charge=Buffer.byteLength(JSON.stringify(receipt),'utf8')+Buffer.byteLength(n.key,'utf8');
    if(charge>c.maxRetainedBytes){bump('oversized');return receipt;}
    while(entries.size>=c.maxEntries||retainedBytes+charge>c.maxRetainedBytes){
     const k=entries.keys().next().value,e=entries.get(k);
     retainedBytes-=e.charge;entries.delete(k);bump('evictions');
    }
    entries.set(n.key,{receipt,charge});retainedBytes+=charge;return receipt;
   }catch{bump('refused');refuse();}
  }
  function clear(){if(closed)refuse();const count=entries.size;entries.clear();retainedBytes=0;return count;}
  function close(){if(closed)return false;clear();closed=true;return true;}
  function status(){
   return Object.freeze({schema:'negresco.omsi-cache-fixture.v1',scope:c.scope,state:closed?'closed':'open',entries:entries.size,retainedBytes,
    maxEntries:c.maxEntries,maxRetainedBytes:c.maxRetainedBytes,...counts,accountingPolicy:'serialized-receipt-plus-key-not-heap',
    persistentStorage:false,sourceBuffersRetained:false,actualHeapBoundVerified:false,realReadsPerformed:false,operationsEnabled:false});
  }
  return Object.freeze({analyze,clear,close,status});
 }catch{refuse();}
}
