// F4.05A.4: synthetic per-variant symbol scope; no script execution.
import {createHash} from 'node:crypto';
import {indexVariantRows} from './omsi-variant-index.mjs';
import {scopedDependencies as analyzeFixtureOmsiDependencies} from './omsi-evidence-scope.mjs';
import {analyzeFixtureOmsiScripts} from './omsi-script.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_CROSS_SCRIPT_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const roles=Object.freeze({script:'script',variables:'numeric-list','string-variables':'string-list',constants:'constants'});
const order=(a,b)=>a<b?-1:a>b?1:0;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
export function analyzeFixtureOmsiCrossScripts(input){
 try{
  const x=exact(input,['scope','packagePath','files','encoding','textureRoots','limits']);
  const l=exact(x.limits,['maxDependencies','maxScriptReferences','maxScriptFindings','maxReportBytes']);
  if(x.scope!=='synthetic-fixture'||!int(l.maxDependencies,0,4096)||!int(l.maxScriptReferences,0,8192)||
   !int(l.maxScriptFindings,0,8192)||!int(l.maxReportBytes,1,2*1024*1024)||
   !Array.isArray(x.files)||x.files.length>256||Reflect.ownKeys(x.files).length!==x.files.length+1)refuse();
  let bytes=0;
  const files=Array.from({length:x.files.length},(_,i)=>{
   const d=Object.getOwnPropertyDescriptor(x.files,String(i));if(!d||!Object.hasOwn(d,'value'))refuse();
   const f=exact(d.value,['path','bytes','cfgKind']);
   if(typeof f.path!=='string'||!Buffer.isBuffer(f.bytes)||f.bytes.length>16*1024*1024-bytes)refuse();
   bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
  });
  const deps=analyzeFixtureOmsiDependencies({scope:x.scope,packagePath:x.packagePath,files,encoding:x.encoding,textureRoots:x.textureRoots,
   limits:{maxReferences:l.maxDependencies,maxReportBytes:2*1024*1024}});
  const byPath=new Map(files.map(f=>[f.path,f]));
  const nodeByPath=new Map(deps.nodes.map(n=>[n.path,n]));
  const variants=[],aggregated=new Map();let references=0,findings=0,reportBytes=0;
  function addFinding(v,entry){
   if(findings>=l.maxScriptFindings)refuse();
   findings++;v.findings.push(entry);
   const key=JSON.stringify(entry);
   if(!aggregated.has(key))aggregated.set(key,{...entry,affectedVariants:[]});
   aggregated.get(key).affectedVariants.push(v.path);
  }
  const edgeIndex=indexVariantRows(deps.variants.map(v=>v.path),deps.edges);
  for(const root of deps.variants){
   const v={path:root.path,status:'not-analyzed',sources:[],missingInputs:[],roleConflicts:[],references:[],macroCalls:[],findings:[],
    scriptDigest:null,allDeclarationsKnown:false,compatibilityVerified:false};
   const selected=new Map();
   for(const e of edgeIndex.get(v.path)){
    if(!Object.hasOwn(roles,e.role))continue;
    if(e.status!=='matched'){
     v.missingInputs.push({from:e.from,reference:e.reference,target:e.target,role:e.role,status:e.status,position:e.position});
     continue;
    }
    if(!selected.has(e.target))selected.set(e.target,new Set());
    selected.get(e.target).add(roles[e.role]);
   }
   for(const [path,kinds] of [...selected].sort(([a],[b])=>order(a,b))){
    const list=[...kinds].sort(order);
    if(list.length!==1){v.roleConflicts.push({path,kinds:list});continue;}
    v.sources.push({path,kind:list[0],sha256:nodeByPath.get(path).sha256});
   }
   if(v.roleConflicts.length){v.status='conflicting-source-roles';}
   else if(!v.sources.some(f=>f.kind==='script')){v.status='no-matched-script';}
   else{
    let report;
    try{
     // Per-variant parser ceiling is fixed; cumulative budgets are independently enforced below.
     report=analyzeFixtureOmsiScripts({scope:x.scope,encoding:x.encoding,files:v.sources.map(s=>({path:s.path,kind:s.kind,bytes:byPath.get(s.path).bytes})),
      limits:{maxReferences:8192,maxFindings:8192,maxReportBytes:2*1024*1024}});
    }catch(e){
     if(e?.message!=='NEGRESCO_OMSI_SCRIPT_REFUSED')throw e;
     v.status='script-subset-refused';
    }
    if(report){
     v.status=v.missingInputs.length?'analyzed-with-missing-inputs':'analyzed-subset';
     v.scriptDigest=report.analysisDigest;
     if(report.references.length>l.maxScriptReferences-references)refuse();
     references+=report.references.length;
     v.references=report.references;
     for(const f of report.findings)addFinding(v,f);
     for(const ref of report.references.filter(r=>r.kind==='macro')){
      const candidates=report.blocks.filter(b=>b.path===ref.path&&b.startLine<=ref.line&&(b.endLine===null||b.endLine>=ref.line));
      const caller=candidates.length===1&&candidates[0].kind==='macro'&&candidates[0].endLine!==null?
       {name:candidates[0].name,path:ref.path,line:candidates[0].startLine}:null;
      v.macroCalls.push({from:ref.path,line:ref.line,column:ref.column,caller,targetName:ref.name,status:ref.status,
       declaredAt:ref.declaredAt,executionVerified:false});
     }
    }
   }
   reportBytes+=Buffer.byteLength(JSON.stringify(v),'utf8');if(reportBytes>l.maxReportBytes)refuse();
   variants.push(v);
  }
  const body={schema:'negresco.omsi-cross-script-fixture.v1',scope:x.scope,packagePath:x.packagePath,dependencyDigest:deps.analysisDigest,
   summary:{variants:variants.length,analyzedVariants:variants.filter(v=>v.scriptDigest!==null).length,missingInputs:variants.reduce((a,v)=>a+v.missingInputs.length,0),
    roleConflicts:variants.reduce((a,v)=>a+v.roleConflicts.length,0),references,findings,uniqueFindings:aggregated.size,
    macroCalls:variants.reduce((a,v)=>a+v.macroCalls.length,0)},variants,findings:[...aggregated.values()],
   completeGrammarVerified:false,allDeclarationsKnown:false,runtimeImpactVerified:false,compatibilityVerified:false,
   scriptsExecuted:false,realReadsPerformed:false,operationsEnabled:false};
  const report={...body,analysisDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
