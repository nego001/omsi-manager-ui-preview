// F4.05A.9: bounded consolidation of independently derived synthetic evidence.
import {createHash} from 'node:crypto';
import {indexVariantRows} from './omsi-variant-index.mjs';
import {withFixtureEvidenceScope} from './omsi-evidence-scope.mjs';
import {scopedInventory as inventoryFixtureOmsiMod} from './omsi-evidence-scope.mjs';
import {scopedDependencies as analyzeFixtureOmsiDependencies} from './omsi-evidence-scope.mjs';
import {scopedCrossScripts as analyzeFixtureOmsiCrossScripts} from './omsi-evidence-scope.mjs';
import {diagnoseFixtureOmsiMod} from './omsi-diagnostics.mjs';
import {analyzeFixtureOmsiAssets} from './omsi-assets.mjs';
import {inspectFixtureOmsiPhysics} from './omsi-physics.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_UNIFIED_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
const MAX_REPORT=2*1024*1024;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function array(v,max){
 if(!Array.isArray(v)||v.length>max||Reflect.ownKeys(v).length!==v.length+1)refuse();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!Object.hasOwn(d,'value')||!d.enumerable)refuse();return d.value;});
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function verifyDigest(report,key){
 const {[key]:digest,...body}=report;
 if(typeof digest!=='string'||digest!==hash(body)||report.scope!=='synthetic-fixture'||report.operationsEnabled!==false||report.realReadsPerformed!==false)refuse();
 return digest;
}
export function analyzeFixtureOmsiUnified(input){return profileFixtureOmsiUnified(input).value;}
export function profileFixtureOmsiUnified(input){return withFixtureEvidenceScope(()=>derive(input));}
function derive(input){
 try{
  const x=exact(input,['scope','packagePath','files','encoding','textureRoots','thresholds','ranges','limits']);
  const l=exact(x.limits,['maxDependencies','maxScriptReferences','maxScriptFindings','maxDiagnostics','maxAssetFindings','maxDeclarations','maxPoints','maxPhysicsFindings','maxReviewItems','maxReportBytes']);
  const bounds={maxDependencies:4096,maxScriptReferences:8192,maxScriptFindings:8192,maxDiagnostics:8192,maxAssetFindings:8192,maxDeclarations:8192,maxPoints:8192,maxPhysicsFindings:8192,maxReviewItems:24576};
  if(x.scope!=='synthetic-fixture'||!['utf-8','windows-1252'].includes(x.encoding)||!int(l.maxReportBytes,1,MAX_REPORT)||
   Object.entries(bounds).some(([k,max])=>!int(l[k],0,max)))refuse();
  const thresholds=exact(x.thresholds,['triangles','texturePixels','audioStoredBytes']);
  const ranges=array(x.ranges,128).map(v=>exact(v,['kind','name','min','max']));
  const textureRoots=array(x.textureRoots,16);if(textureRoots.some(v=>typeof v!=='string'))refuse();
  let bytes=0;
  const files=array(x.files,256).map(v=>{
   const f=exact(v,['path','bytes','cfgKind']);
   if(typeof f.path!=='string'||!Buffer.isBuffer(f.bytes)||f.bytes.length>16*1024*1024-bytes)refuse();
   bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
  }).sort((a,b)=>order(a.path,b.path));
  const common={scope:x.scope,packagePath:x.packagePath,files,encoding:x.encoding,textureRoots};
  const depLimits={maxReferences:l.maxDependencies,maxReportBytes:MAX_REPORT};
  const scriptLimits={maxDependencies:l.maxDependencies,maxScriptReferences:l.maxScriptReferences,maxScriptFindings:l.maxScriptFindings,maxReportBytes:MAX_REPORT};
  const inventory=inventoryFixtureOmsiMod({scope:x.scope,entries:files.map(f=>({path:f.path,kind:'file',bytes:f.bytes})),maxReportBytes:MAX_REPORT});
  const dependencies=analyzeFixtureOmsiDependencies({...common,limits:depLimits});
  const scripts=analyzeFixtureOmsiCrossScripts({...common,limits:scriptLimits});
  const diagnostics=diagnoseFixtureOmsiMod({...common,limits:{...scriptLimits,maxDiagnostics:l.maxDiagnostics}});
  const assets=analyzeFixtureOmsiAssets({...common,thresholds,limits:{maxDependencies:l.maxDependencies,maxFindings:l.maxAssetFindings,maxReportBytes:MAX_REPORT}});
  const physics=inspectFixtureOmsiPhysics({...common,ranges,limits:{maxDependencies:l.maxDependencies,maxDeclarations:l.maxDeclarations,maxPoints:l.maxPoints,maxFindings:l.maxPhysicsFindings,maxReportBytes:MAX_REPORT}});
  const sections={inventory,dependencies,scripts,diagnostics,assets,physics};
  const digests=Object.fromEntries(Object.entries(sections).map(([k,v])=>[k,verifyDigest(v,k==='inventory'?'inventoryDigest':'analysisDigest')]));
  if(dependencies.inventoryDigest!==digests.inventory||assets.inventoryDigest!==digests.inventory||
   [scripts,diagnostics,assets,physics].some(s=>s.dependencyDigest!==digests.dependencies)||diagnostics.crossScriptDigest!==digests.scripts)refuse();
  const roots=dependencies.variants.map(v=>v.path);
  for(const s of [scripts,diagnostics,assets,physics])if(JSON.stringify(s.variants.map(v=>v.path))!==JSON.stringify(roots))refuse();
  const known=new Set(roots),sourcePaths=new Set(inventory.files.map(f=>f.path));
  const reviewItems=[];
  function add(section,index,code,severity,paths,affectedVariants){
   if(reviewItems.length>=l.maxReviewItems||paths.some(p=>!sourcePaths.has(p))||affectedVariants.some(p=>!known.has(p)))refuse();
   const body={section,index,code,severity,paths:[...new Set(paths)].sort(order),affectedVariants:[...new Set(affectedVariants)].sort(order),sectionDigest:digests[section]};
   reviewItems.push({...body,id:hash(body),automaticFixAvailable:false,runtimeImpactVerified:false});
  }
  diagnostics.diagnostics.forEach((d,i)=>add('diagnostics',i,d.code,d.severity,d.origins.map(o=>o.path),d.affectedVariants));
  assets.findings.forEach((f,i)=>add('assets',i,f.code,'review',f.paths,f.affectedVariants));
  physics.findings.forEach((f,i)=>add('physics',i,f.code,'review',[f.path],f.affectedVariants));
  const reviewIndex=indexVariantRows(roots,reviewItems);
  const variants=roots.map((path,i)=>({path,dependencySummary:dependencies.variants[i],scriptStatus:scripts.variants[i].status,
   diagnosticCount:diagnostics.variants[i].diagnosticCount,assetSummary:assets.variants[i],numericSummary:physics.variants[i],
   reviewItemCount:reviewIndex.get(path).length,compatibilityVerified:false}));
  const summary={variants:roots.length,inventory:inventory.summary,dependencies:dependencies.summary,scripts:scripts.summary,
   diagnostics:diagnostics.summary,assets:assets.summary,physics:physics.summary,reviewItems:reviewItems.length,
   unassignedReviewItems:reviewItems.filter(f=>f.affectedVariants.length===0).length};
  const body={schema:'negresco.omsi-unified-fixture.v1',scope:x.scope,packagePath:x.packagePath,digests,summary,variants,reviewItems,sections,
   coverage:{inventory:'supplied-files-only',dependencies:'recognized-reference-subset',scripts:'static-subset',diagnostics:'rule-based-review',
    assets:'structural-metadata-and-estimates',physics:'numeric-declaration-subset',revision:'separate-two-snapshot-analysis'},
   reviewCountPolicy:'section-observations-not-unique-root-causes',compatibilityScore:null,fullAnalysisComplete:false,compatibilityVerified:false,
   runtimeImpactVerified:false,runtimeMemoryVerified:false,physicsSimulated:false,scriptsExecuted:false,realReadsPerformed:false,
   automaticFixPerformed:false,operationsEnabled:false};
  const report={...body,analysisDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
