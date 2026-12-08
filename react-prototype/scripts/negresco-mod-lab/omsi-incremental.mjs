// F4.06A.4: opt-in, per-file successful asset parser evidence across synthetic revisions.
// Graph, diagnostics, script and numerical projections still derive from the full snapshot.
import {createHash} from 'node:crypto';
import {MOD_ADMISSION_SCHEMA,runFixtureModAnalysis} from './omsi-admission.mjs';
import {inspectFixtureO3d} from '../negresco-reader/o3d.mjs';
import {inspectFixtureTexture} from '../negresco-reader/texture.mjs';
import {inspectFixtureAudio} from '../negresco-reader/audio.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_INCREMENTAL_REFUSED');};
const MAX_BYTES=16*1024*1024;
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const sha=v=>createHash('sha256').update(v).digest('hex');
let active=null;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
const counters=()=>({hits:0,computations:0,evictions:0,oversized:0,parserRefusals:0});
function derive(type,base){
 if(type==='model')return inspectFixtureO3d({...base,limits:{maxBytes:MAX_BYTES,maxVertices:250000,maxTriangles:500000,maxMaterials:4096,maxTextureBytes:240}});
 if(type==='texture')return inspectFixtureTexture({...base,limits:{maxBytes:MAX_BYTES,maxDimension:16384,maxPixels:67108864,maxChunks:4096,maxMipmaps:15}});
 if(type==='audio')return inspectFixtureAudio({...base,limits:{maxBytes:MAX_BYTES,maxChunks:4096,maxChannels:8,maxSampleRate:384000,maxSamples:2**32}});
 refuse();
}
export function inspectIncrementalFixtureAsset(type,base){
 const stage=active;
 if(!stage)return derive(type,base);
 const f=exact(base,['scope','path','bytes']);
 if(f.scope!=='synthetic-fixture'||typeof f.path!=='string'||f.path.length>240||!Buffer.isBuffer(f.bytes)||f.bytes.length>MAX_BYTES||
  !['model','texture','audio'].includes(type))refuse();
 const bytes=Buffer.from(f.bytes),digest=sha(bytes);
 const key=sha(JSON.stringify(['asset-parser-policy-v1',type,f.path,bytes.length,digest]));
 if(stage.entries.has(key)){
  const e=stage.entries.get(key);stage.entries.delete(key);stage.entries.set(key,e);stage.stats.hits++;return e.value;
 }
 stage.stats.computations++;
 let value;
 try{value=derive(type,{...f,bytes});}catch(e){stage.stats.parserRefusals++;throw e;}
 if(value.scope!==f.scope||value.source.path!==f.path||value.source.contentDigest!==digest||value.operationsEnabled!==false||value.realReadsPerformed!==false)refuse();
 freeze(value);
 const charge=Buffer.byteLength(JSON.stringify(value),'utf8')+64;
 if(charge>stage.maxRetainedBytes){stage.stats.oversized++;return value;}
 while(stage.entries.size>=stage.maxEntries||stage.retainedBytes+charge>stage.maxRetainedBytes){
  const k=stage.entries.keys().next().value;
  stage.retainedBytes-=stage.entries.get(k).charge;stage.entries.delete(k);stage.stats.evictions++;
 }
 stage.entries.set(key,{value,charge});stage.retainedBytes+=charge;return value;
}
export function createFixtureIncrementalAnalyzer(config){
 try{
  const c=exact(config,['scope','maxEntries','maxRetainedBytes']);
  if(c.scope!=='synthetic-fixture'||!int(c.maxEntries,1,256)||!int(c.maxRetainedBytes,1,MAX_BYTES))refuse();
  let entries=new Map(),retainedBytes=0,closed=false,busy=false,completed=0,refused=0,lastStats=null;
  function analyze(request){
   if(closed||busy||active!==null)refuse();
   busy=true;
   const stage={entries:new Map(entries),retainedBytes,maxEntries:c.maxEntries,maxRetainedBytes:c.maxRetainedBytes,stats:counters()};
   try{
    const q=exact(request,['schema','scope','operation','input']);
    if(q.schema!==MOD_ADMISSION_SCHEMA||q.scope!==c.scope||q.operation!=='unified-analysis')refuse();
    active=stage;
    const receipt=runFixtureModAnalysis(q);
    // Successful whole analysis commits staged cache metadata. A refusal leaves prior entries intact.
    entries=stage.entries;retainedBytes=stage.retainedBytes;lastStats=Object.freeze({...stage.stats});
    if(completed<Number.MAX_SAFE_INTEGER)completed++;
    return Object.freeze({receipt,stats:lastStats,retainedEntries:entries.size,retainedBytes,
     graphRecomputed:true,partialReuse:true,realReadsPerformed:false,operationsEnabled:false});
   }catch{if(refused<Number.MAX_SAFE_INTEGER)refused++;refuse();}
   finally{active=null;busy=false;}
  }
  function clear(){if(closed||busy)refuse();const n=entries.size;entries.clear();retainedBytes=0;return n;}
  function close(){if(closed)return false;clear();closed=true;return true;}
  function status(){return Object.freeze({schema:'negresco.omsi-incremental-fixture.v1',scope:c.scope,state:closed?'closed':'open',
   entries:entries.size,retainedBytes,maxEntries:c.maxEntries,maxRetainedBytes:c.maxRetainedBytes,completed,refused,lastStats,
   reusePolicy:'exact-path-category-content-and-fixed-parser-policy',accountingPolicy:'serialized-parser-report-plus-key-not-heap',
   graphRecomputed:true,sourceBuffersRetained:false,actualHeapBoundVerified:false,fullIncrementalAnalysis:false,
   realReadsPerformed:false,operationsEnabled:false});}
  return Object.freeze({analyze,clear,close,status});
 }catch{refuse();}
}
