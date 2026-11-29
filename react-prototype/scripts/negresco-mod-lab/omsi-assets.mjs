// F4.05A.7: bounded static asset metrics; no allocation of decoded data or runtime benchmarks.
import {createHash} from 'node:crypto';
import {scopedInventory as inventoryFixtureOmsiMod} from './omsi-evidence-scope.mjs';
import {scopedDependencies as analyzeFixtureOmsiDependencies} from './omsi-evidence-scope.mjs';
import {inspectFixtureO3d} from '../negresco-reader/o3d.mjs';
import {inspectFixtureTexture} from '../negresco-reader/texture.mjs';
import {inspectFixtureAudio} from '../negresco-reader/audio.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_ASSETS_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
const textures=new Set(['dds','png','bmp','tga','jpg','jpeg']),audio=new Set(['wav','ogg','opus','mp3']);
const category=ext=>ext==='o3d'?'model':textures.has(ext)?'texture':audio.has(ext)?'audio':null;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function totals(rows){
 const parsed=rows.filter(a=>a.status==='parsed-subset');
 const sum=(key)=>parsed.reduce((n,a)=>n+(a.metrics[key]??0),0);
 return {assets:rows.length,parsed:parsed.length,unreadable:rows.length-parsed.length,storedBytes:rows.reduce((n,a)=>n+a.size,0),
  vertices:sum('vertices'),triangles:sum('triangles'),geometryBufferEstimateBytes:sum('geometryBufferEstimateBytes'),
  rgba8EstimateBytes:sum('rgba8EstimateBytes'),ddsBlockPayloadBytes:sum('ddsBlockPayloadBytes'),
  pcm16EstimateBytes:sum('pcm16EstimateBytes'),knownMetricsOnly:true};
}
export function analyzeFixtureOmsiAssets(input){
 try{
  const x=exact(input,['scope','packagePath','files','encoding','textureRoots','limits','thresholds']);
  const l=exact(x.limits,['maxDependencies','maxFindings','maxReportBytes']);
  const t=exact(x.thresholds,['triangles','texturePixels','audioStoredBytes']);
  if(x.scope!=='synthetic-fixture'||!int(l.maxDependencies,0,4096)||!int(l.maxFindings,0,8192)||!int(l.maxReportBytes,1,2*1024*1024)||
   !int(t.triangles,0,500000)||!int(t.texturePixels,1,67108864)||!int(t.audioStoredBytes,1,16*1024*1024)||
   !Array.isArray(x.files)||x.files.length>256||Reflect.ownKeys(x.files).length!==x.files.length+1)refuse();
  let bytes=0;
  const files=Array.from({length:x.files.length},(_,i)=>{
   const d=Object.getOwnPropertyDescriptor(x.files,String(i));if(!d||!Object.hasOwn(d,'value'))refuse();
   const f=exact(d.value,['path','bytes','cfgKind']);
   if(typeof f.path!=='string'||!Buffer.isBuffer(f.bytes)||f.bytes.length>16*1024*1024-bytes)refuse();
   bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
  });
  const inv=inventoryFixtureOmsiMod({scope:x.scope,entries:files.map(f=>({path:f.path,kind:'file',bytes:f.bytes})),maxReportBytes:2*1024*1024});
  const deps=analyzeFixtureOmsiDependencies({scope:x.scope,packagePath:x.packagePath,files,encoding:x.encoding,textureRoots:x.textureRoots,
   limits:{maxReferences:l.maxDependencies,maxReportBytes:2*1024*1024}});
  if(deps.inventoryDigest!==inv.inventoryDigest)refuse();
  const byPath=new Map(files.map(f=>[f.path,f])),reachable=new Map(deps.nodes.map(n=>[n.path,n]));
  const assets=[],findings=[],duplicateMap=new Map();
  function finding(code,paths,detail,variants){
   if(findings.length>=l.maxFindings)refuse();
   findings.push({code,paths,detail,affectedVariants:variants,kind:'review-only',automaticFixAvailable:false,runtimeImpactVerified:false});
  }
  for(const f of inv.files){
   const type=category(f.extension),node=reachable.get(f.path);
   if(!type||(!node&&f.group!==x.packagePath))continue;
   const a={path:f.path,sha256:f.sha256,size:f.size,category:type,format:f.extension,
    affectedVariants:node?.affectedVariants??[],reachability:node?'matched-graph':'not-reached',status:'invalid-or-unsupported',metrics:null};
   const base={scope:x.scope,path:f.path,bytes:byPath.get(f.path).bytes};let p;
   try{
    if(type==='model')p=inspectFixtureO3d({...base,limits:{maxBytes:16*1024*1024,maxVertices:250000,maxTriangles:500000,maxMaterials:4096,maxTextureBytes:240}});
    else if(type==='texture')p=inspectFixtureTexture({...base,limits:{maxBytes:16*1024*1024,maxDimension:16384,maxPixels:67108864,maxChunks:4096,maxMipmaps:15}});
    else p=inspectFixtureAudio({...base,limits:{maxBytes:16*1024*1024,maxChunks:4096,maxChannels:8,maxSampleRate:384000,maxSamples:2**32}});
   }catch(e){
    if(!['READER_FIXTURE_O3D_REFUSED','READER_FIXTURE_TEXTURE_REFUSED','READER_FIXTURE_AUDIO_REFUSED'].includes(e?.message))throw e;
   }
   if(p){
    if(p.source.path!==f.path||p.source.contentDigest!==f.sha256)refuse();
    a.status='parsed-subset';
    if(type==='model'){
     a.metrics={vertices:p.vertexCount,triangles:p.triangleCount,materials:p.materialCount,indexBits:p.indexBits,
      repeatedIndexTriangles:p.repeatedIndexTriangleCount,geometryBufferEstimateBytes:p.vertexCount*32+p.triangleCount*3*p.indexBits/8};
     if(p.triangleCount>t.triangles)finding('TRIANGLE_THRESHOLD_EXCEEDED',[f.path],{observed:p.triangleCount,threshold:t.triangles},a.affectedVariants);
    }else if(type==='texture'){
     let pixels=0,w=p.width,h=p.height;
     for(let i=0;i<p.mipmapCount;i++){pixels+=w*h;w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));}
     a.metrics={width:p.width,height:p.height,mipmaps:p.mipmapCount,compression:p.compression,
      rgba8EstimateBytes:pixels*4,ddsBlockPayloadBytes:p.format==='dds'?p.levels.reduce((s,v)=>s+v.length,0):null};
     if(p.width*p.height>t.texturePixels)finding('TEXTURE_PIXEL_THRESHOLD_EXCEEDED',[f.path],{observed:p.width*p.height,threshold:t.texturePixels},a.affectedVariants);
    }else{
     a.metrics={codec:p.codec,channels:p.channels,sampleRate:p.sampleRate,sampleCount:p.sampleCount,durationSeconds:p.durationSeconds,
      durationBasis:p.durationBasis,pcm16EstimateBytes:p.sampleCount*p.channels*2};
    }
   }else finding('ASSET_SUBSET_UNREADABLE',[f.path],{category:type},a.affectedVariants);
   // Disk-size observation remains valid even for unreadable audio.
   if(type==='audio'&&f.size>t.audioStoredBytes)finding('AUDIO_STORED_BYTES_THRESHOLD_EXCEEDED',[f.path],{observed:f.size,threshold:t.audioStoredBytes},a.affectedVariants);
   const key=type+':'+f.sha256;
   if(!duplicateMap.has(key))duplicateMap.set(key,[]);
   duplicateMap.get(key).push(a);assets.push(a);
  }
  const duplicates=[];
  for(const group of duplicateMap.values())if(group.length>1){
   const paths=group.map(a=>a.path),affectedVariants=[...new Set(group.flatMap(a=>a.affectedVariants))].sort(order);
   const d={category:group[0].category,sha256:group[0].sha256,paths,storedBytesAcrossCopies:group.reduce((s,a)=>s+a.size,0),
    repeatedContentBytes:group[0].size*(group.length-1),affectedVariants,safeToDeleteVerified:false};
   duplicates.push(d);finding('IDENTICAL_ASSET_CONTENT',paths,{sha256:d.sha256,repeatedContentBytes:d.repeatedContentBytes},affectedVariants);
  }
  const variants=deps.variants.map(v=>({path:v.path,...totals(assets.filter(a=>a.affectedVariants.includes(v.path))),runtimeMemoryVerified:false}));
  const body={schema:'negresco.omsi-assets-fixture.v1',scope:x.scope,packagePath:x.packagePath,inventoryDigest:inv.inventoryDigest,dependencyDigest:deps.analysisDigest,
   thresholds:t,summary:{...totals(assets),duplicateGroups:duplicates.length,findings:findings.length,unreachedAssets:assets.filter(a=>a.reachability==='not-reached').length},
   assets,duplicates,variants,findings,estimatePolicy:'geometry-32-byte-vertex-and-triangle-indices; texture-RGBA8-per-declared-level; audio-hypothetical-PCM16',
   fullAnalysisComplete:false,runtimeMemoryVerified:false,fpsMeasured:false,compatibilityVerified:false,safeDeletionVerified:false,
   realReadsPerformed:false,automaticFixPerformed:false,operationsEnabled:false};
  const report={...body,analysisDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
