// F4.05A.6: compare bounded synthetic revisions, never certify a repair.
import {createHash} from 'node:crypto';
import {withFixtureEvidenceScope} from './omsi-evidence-scope.mjs';
import {diagnoseFixtureOmsiMod} from './omsi-diagnostics.mjs';
import {scopedDependencies as analyzeFixtureOmsiDependencies} from './omsi-evidence-scope.mjs';
import {scopedCrossScripts as analyzeFixtureOmsiCrossScripts} from './omsi-evidence-scope.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_REVISION_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function snapshot(v){
 if(!Array.isArray(v)||v.length>256||Reflect.ownKeys(v).length!==v.length+1)refuse();
 let bytes=0;
 return Array.from({length:v.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!Object.hasOwn(d,'value'))refuse();
  const f=exact(d.value,['path','bytes','cfgKind']);
  if(typeof f.path!=='string'||!Buffer.isBuffer(f.bytes)||f.bytes.length>16*1024*1024-bytes)refuse();
  bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
 }).sort((a,b)=>order(a.path,b.path));
}
function group(rows,key,value){
 const m=new Map();
 for(const row of rows){const k=key(row);if(!m.has(k))m.set(k,[]);m.get(k).push(value(row));}
 for(const a of m.values())a.sort((x,y)=>order(JSON.stringify(x),JSON.stringify(y)));
 return m;
}
const fingerprint=d=>JSON.stringify({code:d.code,paths:d.origins.map(o=>o.path),detail:d.detail});
export function compareFixtureOmsiRevisions(input){return profileFixtureOmsiRevisions(input).value;}
export function profileFixtureOmsiRevisions(input){return withFixtureEvidenceScope(()=>derive(input));}
function derive(input){
 try{
  const x=exact(input,['scope','packagePath','before','after','encoding','textureRoots','limits']);
  const l=exact(x.limits,['maxDependencies','maxScriptReferences','maxScriptFindings','maxDiagnostics','maxChanges','maxReportBytes']);
  if(x.scope!=='synthetic-fixture'||!int(l.maxDependencies,0,4096)||!int(l.maxScriptReferences,0,8192)||
   !int(l.maxScriptFindings,0,8192)||!int(l.maxDiagnostics,0,8192)||!int(l.maxChanges,0,8192)||!int(l.maxReportBytes,1,2*1024*1024))refuse();
  const before=snapshot(x.before),after=snapshot(x.after);
  function analyze(files){
   const common={scope:x.scope,packagePath:x.packagePath,files,encoding:x.encoding,textureRoots:x.textureRoots};
   const d=diagnoseFixtureOmsiMod({...common,limits:{maxDependencies:l.maxDependencies,maxScriptReferences:l.maxScriptReferences,maxScriptFindings:l.maxScriptFindings,maxDiagnostics:l.maxDiagnostics,maxReportBytes:2*1024*1024}});
   const g=analyzeFixtureOmsiDependencies({...common,limits:{maxReferences:l.maxDependencies,maxReportBytes:2*1024*1024}});
   const s=analyzeFixtureOmsiCrossScripts({...common,limits:{maxDependencies:l.maxDependencies,maxScriptReferences:l.maxScriptReferences,maxScriptFindings:l.maxScriptFindings,maxReportBytes:2*1024*1024}});
   if(d.dependencyDigest!==g.analysisDigest||d.crossScriptDigest!==s.analysisDigest||s.dependencyDigest!==g.analysisDigest)refuse();
   return {d,g,s};
  }
  const a=analyze(before),b=analyze(after);
  let changes=0,changeBytes=0;
  function diff(m,n){
   const out=[];
   for(const key of [...new Set([...m.keys(),...n.keys()])].sort(order)){
    const old=m.get(key)??null,next=n.get(key)??null;
    if(JSON.stringify(old)===JSON.stringify(next))continue;
    const row={key,status:old===null?'added':next===null?'removed':'changed',before:old,after:next};
    changes++;changeBytes+=Buffer.byteLength(JSON.stringify(row),'utf8');
    if(changes>l.maxChanges||changeBytes>l.maxReportBytes)refuse();
    out.push(row);
   }return out;
  }
  const fileMap=fs=>new Map(fs.map(f=>[f.path,{sha256:createHash('sha256').update(f.bytes).digest('hex'),size:f.bytes.length,cfgKind:f.cfgKind}]));
  const fileChanges=diff(fileMap(before),fileMap(after));
  const edgeMap=g=>group(g.edges,e=>JSON.stringify([e.from,e.role,e.reference]),e=>({target:e.target,status:e.status,candidates:e.candidates,affectedVariants:e.affectedVariants}));
  const dependencyChanges=diff(edgeMap(a.g),edgeMap(b.g));
  const symbolMap=s=>group(s.variants.flatMap(v=>v.references.map(r=>({variant:v.path,...r}))),
   r=>JSON.stringify([r.variant,r.path,r.namespace,r.name]),r=>({status:r.status,declaredAt:r.declaredAt}));
  const symbolChanges=diff(symbolMap(a.s),symbolMap(b.s));
  const variantMap=d=>new Map(d.variants.map(v=>[v.path,{scriptStatus:v.scriptStatus,diagnosticCount:v.diagnosticCount}]));
  const variantChanges=diff(variantMap(a.d),variantMap(b.d));
  const diagnosticMap=d=>new Map(d.diagnostics.map(v=>[fingerprint(v),v]));
  const da=diagnosticMap(a.d),db=diagnosticMap(b.d),diagnostics=[];
  for(const key of [...new Set([...da.keys(),...db.keys()])].sort(order)){
   const old=da.get(key),next=db.get(key);
   const view=v=>v?{id:v.id,severity:v.severity,origins:v.origins,affectedVariants:v.affectedVariants,evidence:v.evidence}:null;
   const prev=view(old),curr=view(next);
   const status=!old?'newly-detected':!next?'not-detected-after':JSON.stringify(prev)===JSON.stringify(curr)?'persistent':'persistent-evidence-changed';
   const row={identity:hash(JSON.parse(key)),code:(old??next).code,detail:(old??next).detail,status,before:prev,after:curr,repairVerified:false};
   if(status!=='persistent')changes++;
   changeBytes+=Buffer.byteLength(JSON.stringify(row),'utf8');
   if(changes>l.maxChanges||changeBytes>l.maxReportBytes)refuse();
   diagnostics.push(row);
  }
  const count=(rows,status)=>rows.filter(v=>v.status===status).length;
  const body={schema:'negresco.omsi-revision-fixture.v1',scope:x.scope,packagePath:x.packagePath,
   beforeDigest:a.d.analysisDigest,afterDigest:b.d.analysisDigest,
   summary:{changes,filesAdded:count(fileChanges,'added'),filesRemoved:count(fileChanges,'removed'),filesChanged:count(fileChanges,'changed'),
    dependencyChanges:dependencyChanges.length,symbolChanges:symbolChanges.length,variantChanges:variantChanges.length,
    newlyDetected:count(diagnostics,'newly-detected'),notDetectedAfter:count(diagnostics,'not-detected-after'),
    persistent:count(diagnostics,'persistent'),persistentEvidenceChanged:count(diagnostics,'persistent-evidence-changed')},
   fileChanges,dependencyChanges,symbolChanges,variantChanges,diagnostics,
   comparisonPolicy:'exact-path-and-static-finding-detail',sameAnalysisPolicy:true,
   realReadsPerformed:false,repairVerified:false,regressionRuntimeVerified:false,compatibilityVerified:false,automaticFixPerformed:false,operationsEnabled:false};
  const report={...body,comparisonDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
