// F4.07A.6: one-shot synthetic snapshot read, never a real filesystem boundary.
import {createHash} from 'node:crypto';
import {inspectRuntimeReadPlan} from './negresco-core/runtime-read-policy.mjs';
import {buildFixtureIndex} from './negresco-reader/index.mjs';
export const CONTROLLED_READ_SCHEMA='negresco.controlled-read-fixture.v1';
const refuse=()=>{throw Error('NEGRESCO_CONTROLLED_READ_REFUSED');};
const sha=v=>createHash('sha256').update(v).digest('hex');
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function snapshot(entries,limits){
 if(!Array.isArray(entries)||entries.length>limits.maxEntries||Reflect.ownKeys(entries).length!==entries.length+1)refuse();
 const copies=[];let total=0;
 for(let i=0;i<entries.length;i++){
  const d=Object.getOwnPropertyDescriptor(entries,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  const e=exact(d.value,['path','kind','bytes']);
  if(typeof e.path!=='string'||e.path.length>240||!['file','directory'].includes(e.kind))refuse();
  if(e.kind==='file'){
   if(!Buffer.isBuffer(e.bytes)||Object.getPrototypeOf(e.bytes)!==Buffer.prototype||
    !(e.bytes.buffer instanceof ArrayBuffer)||e.bytes.length>limits.maxFileBytes||e.bytes.length>limits.maxTotalBytes-total)refuse();
   const bytes=Buffer.from(e.bytes);total+=bytes.length;copies.push({path:e.path,kind:e.kind,bytes});
  }else{if(e.bytes!==null)refuse();copies.push({path:e.path,kind:e.kind,bytes:null});}
 }
 const index=buildFixtureIndex({scope:'synthetic-fixture',entries:copies,limits:{maxEntries:limits.maxEntries,
  maxNodes:4096,maxDepth:limits.maxDepth,maxBytes:limits.maxTotalBytes,maxEntryBytes:limits.maxFileBytes}});
 return {index,byPath:new Map(copies.map(e=>[e.path,e]))};
}
function validateSelection(plan,index){
 const lookup=new Map(index.entries.map(e=>[e.path,e]));
 for(const r of plan.requests){
  const e=lookup.get(r.path);
  if(!e||e.kind!=='file'||(r.operation==='read-bytes'&&e.size>r.maxBytes))refuse();
 }
}
const authority=()=>({filesystemOpened:false,realReadsPerformed:false,nativeIsolationVerified:false,
 sameHandleIdentityVerified:false,osMutationDetectionVerified:false,productionAdmissionAvailable:false,
 transportConnected:false,releaseAuthorized:false,operationsEnabled:false});
export function createControlledFixtureRead(input){
 try{
  const c=exact(input,['scope','platform','requests','limits','entries']);
  const plan=inspectRuntimeReadPlan({scope:c.scope,platform:c.platform,requests:c.requests,limits:c.limits});
  const selected= snapshot(c.entries,plan.limits).index;
  validateSelection(plan,selected);
  // Only metadata/digests retained from the first snapshot, no caller buffers.
  const indexDigest=selected.indexDigest,planDigest=plan.planDigest;
  let state='ready',readBytes=0,completedRequests=0;
  function status(){return Object.freeze({schema:CONTROLLED_READ_SCHEMA,scope:'synthetic-fixture',state,platform:plan.platform,
   planDigest,indexDigest,requests:plan.requests.length,reservedBytes:plan.reservedBytes,readBytes,completedRequests,
   sourceBuffersRetained:false,...authority()});}
  function execute(observedEntries){
   if(state!=='ready')refuse();
   state='checking';
   try{
    const current=snapshot(observedEntries,plan.limits);
    if(current.index.indexDigest!==indexDigest)refuse();
    validateSelection(plan,current.index);
    const meta=new Map(current.index.entries.map(e=>[e.path,e]));
    let used=0;
    const results=plan.requests.map(r=>{
     const e=meta.get(r.path),bytes=current.byPath.get(r.path).bytes;
     if(sha(bytes)!==e.contentDigest||bytes.length!==e.size)refuse();
     const reading=r.operation==='read-bytes';
     if(reading){
      if(bytes.length>r.maxBytes||bytes.length>plan.reservedBytes-used||bytes.length>plan.limits.maxTotalBytes-used)refuse();
      used+=bytes.length;
     }
     return Object.freeze({path:r.path,operation:r.operation,size:e.size,contentDigest:e.contentDigest,
      contentBase64:reading?bytes.toString('base64'):null});
    });
    const body={schema:CONTROLLED_READ_SCHEMA,scope:'synthetic-fixture',platform:plan.platform,planDigest,indexDigest,
     reservedBytes:plan.reservedBytes,readBytes:used,results:Object.freeze(results),snapshotContentMatched:true,
     metadataDerivedFromSyntheticBytes:true,sourceBuffersRetained:false,...authority()};
    const receipt=Object.freeze({...body,readDigest:sha(JSON.stringify(body))});
    readBytes=used;completedRequests=results.length;state='completed';return receipt;
   }catch{state='refused';refuse();}
  }
  function close(){if(state!=='ready')return false;state='closed';return true;}
  return Object.freeze({execute,status,close});
 }catch{refuse();}
}
