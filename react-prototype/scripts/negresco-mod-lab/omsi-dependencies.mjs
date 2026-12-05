// F4.05A.2: package-level projection of the existing bounded Reader graph.
import {createHash} from 'node:crypto';
import {indexVariantRows} from './omsi-variant-index.mjs';
import {scopedInventory as inventoryFixtureOmsiMod} from './omsi-evidence-scope.mjs';
import {inspectFixtureDependencyGraphWithPolicy} from '../negresco-reader/dependency-graph.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_DEPENDENCIES_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function array(v,max){
 if(!Array.isArray(v)||v.length>max||Reflect.ownKeys(v).length!==v.length+1)refuse();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!Object.hasOwn(d,'value'))refuse();return d.value;});
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
export function analyzeFixtureOmsiDependencies(input){
 try{
  const x=exact(input,['scope','packagePath','files','encoding','textureRoots','limits']);
  const l=exact(x.limits,['maxReferences','maxReportBytes']);
  if(x.scope!=='synthetic-fixture'||typeof x.packagePath!=='string'||x.packagePath.length>240||
   !int(l.maxReferences,0,4096)||!int(l.maxReportBytes,1,2*1024*1024))refuse();
  let totalBytes=0;
  const files=array(x.files,256).map(v=>{
   const f=exact(v,['path','bytes','cfgKind']);
   if(typeof f.path!=='string'||!Buffer.isBuffer(f.bytes)||f.bytes.length>16*1024*1024-totalBytes)refuse();
   totalBytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
  });
  const inv=inventoryFixtureOmsiMod({scope:x.scope,entries:files.map(f=>({path:f.path,kind:'file',bytes:f.bytes})),maxReportBytes:2*1024*1024});
  const pkg=inv.packages.find(p=>p.path===x.packagePath&&p.kind==='vehicle');
  if(!pkg||!pkg.vehicleDefinitions.length||pkg.vehicleDefinitions.length>32)refuse();
  const graph=inspectFixtureDependencyGraphWithPolicy({scope:x.scope,roots:pkg.vehicleDefinitions,files,encoding:x.encoding,textureRoots:x.textureRoots,
   limits:{maxBytes:16*1024*1024,maxEntries:256,maxReferences:l.maxReferences,maxReportBytes:4*1024*1024}});
  const inventory=new Map(inv.files.map(f=>[f.path,f]));
  const adj=new Map(graph.nodes.map(n=>[n.path,new Set()]));
  for(const e of graph.edges)if(e.status==='matched')adj.get(e.from).add(e.target);
  const usage=new Map(graph.nodes.map(n=>[n.path,[]]));
  for(const root of graph.roots){
   const seen=new Set([root]),q=[root];
   for(let i=0;i<q.length;i++){
    usage.get(q[i]).push(root);
    for(const target of adj.get(q[i]))if(!seen.has(target)){seen.add(target);q.push(target);}
   }
  }
  const location=path=>inventory.get(path).group===pkg.path?'selected-package':inventory.get(path).group===null?'ungrouped':'other-package';
  const nodes=graph.nodes.map(n=>({path:n.path,format:n.format,status:n.status,roleHint:inventory.get(n.path).roleHint,
   sha256:inventory.get(n.path).sha256,location:location(n.path),affectedVariants:usage.get(n.path),sharedByVariants:usage.get(n.path).length>1}))
   .sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  const edges=graph.edges.map((e,index)=>({index,from:e.from,reference:e.reference,target:e.target,role:e.role,status:e.status,
   candidates:e.candidates,position:e.position,affectedVariants:usage.get(e.from),targetLocation:e.status==='matched'?location(e.target):null,
   semanticDependencyVerified:false}));
  const nodeIndex=indexVariantRows(graph.roots,nodes),edgeIndex=indexVariantRows(graph.roots,edges);
  const variants=graph.roots.map(path=>{
   const reachable=nodeIndex.get(path),refs=edgeIndex.get(path);
   return {path,reachableFiles:reachable.length,sharedFiles:reachable.filter(n=>n.sharedByVariants).length,
    discoveredReferences:refs.length,unmatchedReferences:refs.filter(e=>e.status!=='matched').length,
    unreadableFiles:reachable.filter(n=>n.status==='invalid-or-unsupported').length,
    indexedOnlyFiles:reachable.filter(n=>n.status==='indexed-only').length,compatibilityVerified:false};
  });
  const body={schema:'negresco.omsi-dependencies-fixture.v1',scope:x.scope,packagePath:pkg.path,inventoryDigest:inv.inventoryDigest,graphDigest:graph.digest,
   summary:{variants:variants.length,reachableFiles:nodes.length,sharedFiles:nodes.filter(n=>n.sharedByVariants).length,
    matchedReferences:graph.counts.matched,unmatchedReferences:graph.counts.unmatched,unreadableFiles:graph.counts.unreadable,
    indexedOnlyFiles:graph.counts.indexedOnly,externalPackageFiles:nodes.filter(n=>n.location==='other-package').length,
    ungroupedReachableFiles:nodes.filter(n=>n.location==='ungrouped').length},
   variants,nodes,edges,cycles:graph.cycles,unreachedSelectedFiles:graph.unreferencedFiles.filter(p=>inventory.get(p).group===pkg.path),
   allDependenciesKnown:false,fullAnalysisComplete:false,compatibilityVerified:false,runtimeImpactVerified:false,
   realReadsPerformed:false,scriptsExecuted:false,operationsEnabled:false};
  const report={...body,analysisDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
