// F4.07A.7: compose the controlled synthetic reader with the existing unified analyzer.
import {createHash} from 'node:crypto';
import {createControlledFixtureRead,CONTROLLED_READ_SCHEMA} from './controlled-read.mjs';
import {runFixtureModAnalysis,verifyFixtureModAnalysis,MOD_ADMISSION_SCHEMA} from './negresco-mod-lab/omsi-admission.mjs';
const refuse=()=>{throw Error('NEGRESCO_CONTROLLED_ANALYSIS_REFUSED');};
const sha=v=>createHash('sha256').update(v).digest('hex');
const MAX=16*1024*1024;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function rows(v,max){
 if(!Array.isArray(v)||v.length>max||Reflect.ownKeys(v).length!==v.length+1)refuse();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();return d.value;});
}
const order=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
function normalize(v){
 let bytes=0;
 const files=rows(v,256).map(row=>{
  const f=exact(row,['path','bytes','cfgKind']);
  if(typeof f.path!=='string'||f.path.length>240||!Buffer.isBuffer(f.bytes)||Object.getPrototypeOf(f.bytes)!==Buffer.prototype||
    !(f.bytes.buffer instanceof ArrayBuffer)||f.bytes.length>MAX-bytes||![null,'model','sound'].includes(f.cfgKind))refuse();
  bytes+=f.bytes.length;
  return {...f,bytes:Buffer.from(f.bytes)};
 }).sort(order);
 if(!files.length||new Set(files.map(f=>f.path)).size!==files.length)refuse();
 return files;
}
function metadata(files){return files.map(f=>({path:f.path,cfgKind:f.cfgKind}));}
function entries(files){return files.map(f=>({path:f.path,kind:'file',bytes:f.bytes}));}
const authority=()=>({filesystemOpened:false,realReadsPerformed:false,nativeIsolationVerified:false,productionAdmissionAvailable:false,
 transportConnected:false,sourceAuthenticityVerified:false,compatibilityVerified:false,releaseAuthorized:false,operationsEnabled:false});
export function runControlledFixtureAnalysis(input){
 try{
  const q=exact(input,['scope','platform','selectedFiles','observedFiles','analysis']);
  if(q.scope!=='synthetic-fixture'||!['linux','win32'].includes(q.platform))refuse();
  const a=exact(q.analysis,['packagePath','encoding','textureRoots','thresholds','ranges','limits']);
  const selected=normalize(q.selectedFiles),observed=normalize(q.observedFiles),manifest=metadata(selected);
  if(JSON.stringify(manifest)!==JSON.stringify(metadata(observed)))refuse();
  // cfgKind is caller-declared parser context, not authenticated source metadata.
  const manifestDigest=sha(JSON.stringify(manifest));
  const reader=createControlledFixtureRead({scope:q.scope,platform:q.platform,entries:entries(selected),
   requests:selected.map(f=>({path:f.path,operation:'read-bytes',maxBytes:Math.max(1,f.bytes.length)})),
   limits:{maxEntries:256,maxTotalBytes:MAX,maxFileBytes:MAX,maxDepth:32}});
  const read=reader.execute(entries(observed));
  const {readDigest,...readBody}=read;
  if(read.schema!==CONTROLLED_READ_SCHEMA||read.scope!==q.scope||read.platform!==q.platform||
   read.snapshotContentMatched!==true||read.filesystemOpened!==false||read.operationsEnabled!==false||
   read.realReadsPerformed!==false||sha(JSON.stringify(readBody))!==readDigest||
   reader.status().state!=='completed'||read.results.length!==manifest.length)refuse();
  let decoded=0;
  const files=read.results.map((v,i)=>{
   if(v.path!==manifest[i].path||v.operation!=='read-bytes'||typeof v.contentBase64!=='string')refuse();
   const bytes=Buffer.from(v.contentBase64,'base64');
   if(bytes.toString('base64')!==v.contentBase64||bytes.length!==v.size||sha(bytes)!==v.contentDigest||bytes.length>MAX-decoded)refuse();
   decoded+=bytes.length;
   return {path:v.path,cfgKind:manifest[i].cfgKind,bytes};
  });
  if(decoded!==read.readBytes)refuse();
  const request={schema:MOD_ADMISSION_SCHEMA,scope:q.scope,operation:'unified-analysis',input:{scope:q.scope,...a,files}};
  const result=runFixtureModAnalysis(request);
  const verification=verifyFixtureModAnalysis(request,result.reportWire);
  if(verification.matchesRecomputedFixture!==true||verification.wireSha256!==result.wireSha256||
   result.operationsEnabled!==false||result.realReadsPerformed!==false||result.report.compatibilityVerified!==false)refuse();
  const inventory=result.report.sections.inventory.files;
  if(inventory.length!==read.results.length||inventory.some((f,i)=>f.path!==read.results[i].path||f.sha256!==read.results[i].contentDigest||f.size!==read.results[i].size))refuse();
  const body={schema:'negresco.controlled-analysis-fixture.v1',scope:q.scope,platform:q.platform,
   read:{planDigest:read.planDigest,indexDigest:read.indexDigest,readDigest,readBytes:decoded,files:files.length},
   manifestDigest,reportDigest:result.reportDigest,wireSha256:result.wireSha256,
   report:result.report,reportWire:result.reportWire,
   snapshotContentMatched:true,inventoryBoundToRead:true,reportRecomputed:true,
   callerParserContextAuthenticated:false,sourceBuffersReturned:false,...authority()};
  Object.freeze(body.read);
  return Object.freeze({...body,integrationDigest:sha(JSON.stringify(body))});
 }catch{refuse();}
}
