// F4.06A.2: bounded synchronous transaction-local reuse of derived evidence.
// Only fixed internal analyzers can populate the cache. No persistent or caller-supplied entries.
import {createHash} from 'node:crypto';
import {inventoryFixtureOmsiMod} from './omsi-inventory.mjs';
import {analyzeFixtureOmsiDependencies} from './omsi-dependencies.mjs';
import {analyzeFixtureOmsiCrossScripts} from './omsi-cross-script.mjs';
let active=null;
const MAX_ENTRIES=16,MAX_BYTES=16*1024*1024;
export const MAX_SCOPE_RETAINED_BYTES=16*1024*1024;
const kinds=['inventory','dependencies','scripts'];
const invalid=()=>{throw Error('not-cacheable');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)invalid();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))invalid();out[k]=d.value;}return out;
}
function array(v,max){
 if(!Array.isArray(v)||v.length>max||Reflect.ownKeys(v).length!==v.length+1)invalid();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value'))invalid();return d.value;});
}
const text=v=>{if(typeof v!=='string'||v.length>1024)invalid();return v;};
const integer=v=>{if(!Number.isSafeInteger(v)||Object.is(v,-0))invalid();return v;};
const sha=b=>createHash('sha256').update(b).digest('hex');
function normalize(kind,input){
 const inv=kind==='inventory',q=exact(input,inv?['scope','entries','maxReportBytes']:['scope','packagePath','files','encoding','textureRoots','limits']);
 if(q.scope!=='synthetic-fixture')invalid();
 const key={kind,scope:q.scope};let bytes=0;
 const rows=array(inv?q.entries:q.files,256).map(v=>{
  const f=exact(v,inv?['path','kind','bytes']:['path','bytes','cfgKind']);
  text(f.path);
  if(inv){if(!['file','directory'].includes(f.kind))invalid();}
  else if(f.cfgKind!==null)text(f.cfgKind);
  if(inv&&f.kind==='directory'){if(f.bytes!==null)invalid();return f;}
  if(!Buffer.isBuffer(f.bytes)||f.bytes.length>MAX_BYTES-bytes)invalid();
  bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
 });
 key.rows=rows.map(f=>({...f,bytes:f.bytes===null?null:{length:f.bytes.length,sha256:sha(f.bytes)}}));
 let snapshot;
 if(inv){key.maxReportBytes=integer(q.maxReportBytes);snapshot={scope:q.scope,entries:rows,maxReportBytes:q.maxReportBytes};}
 else{
  key.packagePath=text(q.packagePath);key.encoding=text(q.encoding);key.textureRoots=array(q.textureRoots,16).map(text);
  const limits=exact(q.limits,kind==='dependencies'?['maxReferences','maxReportBytes']:['maxDependencies','maxScriptReferences','maxScriptFindings','maxReportBytes']);
  for(const v of Object.values(limits))integer(v);
  key.limits=limits;snapshot={scope:q.scope,packagePath:q.packagePath,encoding:q.encoding,textureRoots:key.textureRoots,files:rows,limits};
 }
 return {key:sha(JSON.stringify(key)),snapshot};
}
function reuse(kind,input,derive){
 const scope=active;if(!scope)return derive(input);
 const stats=scope.stats[kind];let n;
 try{n=normalize(kind,input);}catch{stats.bypasses++;return derive(input);}
 if(scope.cache.has(n.key)){stats.hits++;return scope.cache.get(n.key);}
 stats.computations++;
 const value=derive(n.snapshot);
 if(scope.cache.size<MAX_ENTRIES){
  const charge=Buffer.byteLength(JSON.stringify(value),'utf8')+64;
  if(charge<=scope.maxRetainedBytes-scope.retainedBytes){scope.cache.set(n.key,value);scope.retainedBytes+=charge;}
  else scope.retentionRefusals++;
 }else scope.retentionRefusals++;
 return value;
}
export function scopedInventory(input){return reuse('inventory',input,inventoryFixtureOmsiMod);}
export function scopedDependencies(input){return reuse('dependencies',input,analyzeFixtureOmsiDependencies);}
export function scopedCrossScripts(input){return reuse('scripts',input,analyzeFixtureOmsiCrossScripts);}
export function withFixtureEvidenceScope(callback,policy={maxRetainedBytes:MAX_SCOPE_RETAINED_BYTES}){
 if(typeof callback!=='function')invalid();
 const p=exact(policy,['maxRetainedBytes']);
 if(!Number.isSafeInteger(p.maxRetainedBytes)||p.maxRetainedBytes<0||p.maxRetainedBytes>MAX_SCOPE_RETAINED_BYTES)invalid();
 const previous=active;
 const scope={cache:new Map(),maxRetainedBytes:p.maxRetainedBytes,retainedBytes:0,retentionRefusals:0,stats:Object.fromEntries(kinds.map(k=>[k,{hits:0,computations:0,bypasses:0}]))};
 active=scope;
 try{
  const value=callback();
  const stats=Object.freeze(Object.fromEntries(kinds.map(k=>[k,Object.freeze({...scope.stats[k]})])));
  return Object.freeze({value,stats,retainedEntries:scope.cache.size,maxEntries:MAX_ENTRIES,retainedBytes:scope.retainedBytes,maxRetainedBytes:scope.maxRetainedBytes,retentionRefusals:scope.retentionRefusals,accountingPolicy:'serialized-evidence-plus-key-not-heap',actualHeapBoundVerified:false});
 }finally{scope.cache.clear();active=previous;}
}
