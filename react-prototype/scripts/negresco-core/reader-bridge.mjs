// F3.11b: controlled Core/Reader adapter. No production IPC, persistence or authority.
import {createFixtureBudget} from './budget.mjs';
import {createFixtureQueue} from './queue.mjs';
import {createFixtureSnapshot,projectFixtureSnapshot,MODULES} from './snapshot.mjs';
import {createAdaptiveFixtureQueue,sampleFixtureHost} from './adaptive-resource.mjs';
import {createFixtureDatabaseLab} from './database.mjs';
import {inspectFixtureEvidenceFusionWithGraph,createFixtureIncrementalFusionSession} from '../negresco-reader/evidence-fusion.mjs';
import {createHash} from 'node:crypto';
const fail=()=>{throw Error('CORE_FIXTURE_READER_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function record(o,keys){
 if(!o||Object.getPrototypeOf(o)!==Object.prototype||Reflect.ownKeys(o).length!==keys.length)fail();
 const r={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(o,k);if(!d||!Object.hasOwn(d,'value')||!d.enumerable)fail();r[k]=d.value;}return r;
}
function seq(a,max){
 if(!Array.isArray(a)||a.length>max||Reflect.ownKeys(a).length!==a.length+1)fail();
 return Array.from({length:a.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(a,String(i));if(!d||!Object.hasOwn(d,'value'))fail();return d.value;});
}
export function createFixtureReaderBridge(options){return createBridge(options,null);}
// Separate opt-in fixture composition; original bridge contract is unchanged.
export function createIntegratedIncrementalReaderLab(options,probe=sampleFixtureHost){
 if(typeof probe!=='function')fail();return createBridge(options,probe);
}
function createBridge(options,probe){
 const o=record(options,['scope','maxJobs']);
 if(o.scope!=='synthetic-fixture'||!int(o.maxJobs,1,128))fail();
 let active=null,closed=false,count=0;
 let issued=new WeakSet(),graphEvidence=new WeakMap();
 const incremental=probe!==null;
 const session=incremental?createFixtureIncrementalFusionSession():null;
 const history=incremental?createFixtureDatabaseLab():null;
 if(history){try{history.open(3);}catch{history.dispose();session.dispose();fail();}}
 function status(){return Object.freeze({scope:o.scope,active:active!==null,closed,acceptedJobs:count,operationsEnabled:false,productionIntegrated:false,
  ...(incremental?{history:closed?null:history.status(),adaptive:active?.queue?.snapshot()??null,
   publicationV4Connected:false,conclusiveCacheConnected:false}: {})});}
 function cancel(){
  if(!active||active.cancelled||active.deadline)return false;
  active.cancelled=true;active.budget.cancel();active.queue.close();return true;
 }
 async function analyze(request){
  if(closed||active||count>=o.maxJobs)fail();
  const x=record(request,['scope','roots','files','encoding','textureRoots','limits','budget']);
  const l=record(x.limits,['maxBytes','maxEntries','maxReferences','maxGraphBytes','maxFindings','maxReportBytes']);
  const b=record(x.budget,['bytes','entries','steps','depth','durationMs']);
  if(x.scope!==o.scope||!int(l.maxBytes,1,16*1024*1024)||!int(l.maxEntries,1,256)||
   !int(l.maxReferences,0,4096)||!int(l.maxGraphBytes,1,4*1024*1024)||!int(l.maxFindings,0,8192)||
   !int(l.maxReportBytes,1,4*1024*1024)||!['utf-8','windows-1252'].includes(x.encoding))fail();
  if(!int(b.bytes,1,2**40)||!int(b.entries,1,1000000)||!int(b.steps,1,100000000)||!int(b.depth,0,128)||!int(b.durationMs,1,3600000))fail();
  const roots=seq(x.roots,32),textureRoots=seq(x.textureRoots,16);
  if(!roots.length||[...roots,...textureRoots].some(p=>typeof p!=='string'||p.length>240))fail();
  let bytes=0,depth=Math.max(0,...[...roots,...textureRoots].filter(Boolean).map(p=>p.split('/').length));
  const files=seq(x.files,l.maxEntries).map(raw=>{
   const f=record(raw,['path','bytes','cfgKind']);
   if(typeof f.path!=='string'||f.path.length>240||!Buffer.isBuffer(f.bytes)||f.bytes.length>l.maxBytes-bytes)fail();
   bytes+=f.bytes.length;depth=Math.max(depth,f.path.split('/').length);
   // Copy only after budget preflight below.
   return f;
  });
  const budget=createFixtureBudget({scope:o.scope,...b});
  const queue=incremental?createAdaptiveFixtureQueue({scope:o.scope,maxParallelism:1,maxMemoryMiB:64,reserveCpuSlots:1,reserveMemoryMiB:128,workUnits:1,maxJobs:1},probe):
   createFixtureQueue({scope:o.scope,parallelism:1,memoryUnits:1,workUnits:1,maxJobs:1});
  const job={budget,queue,cancelled:false,deadline:false};active=job;count++;
  const deny=state=>Object.freeze({scope:o.scope,state,report:null,operationsEnabled:false,productionIntegrated:false});
  let result=null,retained=null,metrics=null,persistInput=null,timer=null,accepted=false;
  try{
   const handle=budget.openModule('structure');
   // Reserve conservative logical graph/finding work units, not CPU instructions.
   handle.consume({bytes,entries:files.length,steps:1+files.length+l.maxReferences+l.maxFindings,depth});
   handle.checkpoint();
   const owned=files.map(f=>({...f,bytes:Buffer.from(f.bytes)}));
   if(incremental)timer=setTimeout(()=>{if(!job.cancelled){job.deadline=true;queue.close();}},b.durationMs);
   const outcome=await queue.enqueue({id:'reader-fusion',priority:'high',memoryUnits:incremental?64:1,workUnits:1},({signal})=>{
    if(signal.aborted||job.cancelled)fail();
    handle.checkpoint();
    const input={scope:o.scope,roots,files:owned,encoding:x.encoding,textureRoots,limits:l};
    const run=incremental?session.analyze(input):inspectFixtureEvidenceFusionWithGraph(input);
    const {report:fusion,graph}=run;metrics=run.metrics??null;
    if(hash(graph)!==fusion.graphEvidenceDigest)fail();
    // Keep only a privately owned graph copy, bounded by the original graph cap.
    retained={graph:JSON.parse(JSON.stringify(graph)),encoding:x.encoding};
    handle.checkpoint();
    // Never manufacture game identity or module completion from partial reader evidence.
    const coreInput={scope:o.scope,sourceDigest:fusion.graphDigest,gate:'fixture-incomplete',
     observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'3.11.1',sourceDigest:fusion.graphDigest,state:'incomplete',evidence:[]}))};
    const snapshot=createFixtureSnapshot(coreInput);persistInput=coreInput;
    const projections=Object.freeze(Object.fromEntries(['library','diagnostics','planner','studio'].map(sector=>[sector,projectFixtureSnapshot(coreInput,sector)])));
    const body={schemaVersion:1,scope:o.scope,readerRuleVersion:'3.11.1',fusion,snapshot,projections,
     cacheEligible:false,persistencePerformed:incremental,realSecurityGateVerified:false,realReadsPerformed:false,operationsEnabled:false,productionIntegrated:false};
    const candidate=Object.freeze({...body,bridgeDigest:hash(body)});
    if(Buffer.byteLength(JSON.stringify(candidate),'utf8')>l.maxReportBytes)fail();
    handle.checkpoint();result=candidate;
   });
   if(job.deadline)return deny('budget-refused');
   if(job.cancelled||outcome.state==='cancelled')return deny('cancelled');
   if(outcome.state!=='completed'||!result||budget.snapshot().state!=='active')return deny(budget.snapshot().state==='expired'?'budget-refused':'failed');
   if(!retained)fail();
   // This historical store permits incomplete snapshots. The V4 conclusive
   // publication store deliberately does NOT, and is never called here.
   if(incremental){
    if(result.snapshot.status!=='incomplete'||result.cacheEligible!==false||!metrics)fail();
    history.putBatch([persistInput]);
   }
   issued.add(result);graphEvidence.set(result,retained);accepted=true;
   return Object.freeze({scope:o.scope,state:'fixture-report-ready',report:result,operationsEnabled:false,productionIntegrated:false,
    ...(incremental?{metrics,historySnapshotPersisted:true,fullReportPersisted:false}: {})});
  }catch{return deny(job.cancelled?'cancelled':['exhausted','expired'].includes(budget.snapshot().state)?'budget-refused':'failed');}
  finally{clearTimeout(timer);budget.close();queue.close();if(session&&!accepted)session.clear();active=null;}
 }
 // Only reports issued by this live bridge are accepted; a matching public hash
 // alone is not an authentication token. No untrusted getters or serialized reports.
 function verify(report){
  if(closed||!report||!issued.has(report))return false;
  const {bridgeDigest,...body}=report;
  const {evidenceDigest,...fusionBody}=report.fusion;
  return bridgeDigest===hash(body)&&evidenceDigest===hash(fusionBody)&&
    report.snapshot.sourceDigest===report.fusion.graphDigest&&
    Object.values(report.projections).every(p=>p.snapshotId===report.snapshot.snapshotId&&p.operationsEnabled===false);
 }
 function project(report,request){
  if(!verify(report))fail();
  const q=record(request,['sector','offset','limit']);
  if(!['library','diagnostics','planner','studio'].includes(q.sector))fail();
  if(q.sector==='diagnostics'){
   if(!int(q.offset,0,report.fusion.findings.length)||!int(q.limit,1,64))fail();
  }else if(q.offset!==0||q.limit!==0)fail();
  const common={schemaVersion:1,scope:o.scope,sector:q.sector,bridgeDigest:report.bridgeDigest,
   evidenceDigest:report.fusion.evidenceDigest,core:report.projections[q.sector],operationsEnabled:false,productionIntegrated:false};
  if(q.sector==='diagnostics'){
   const total=report.fusion.findings.length,end=Math.min(total,q.offset+q.limit);
   return Object.freeze({...common,summary:report.fusion.summary,findings:Object.freeze(report.fusion.findings.slice(q.offset,end)),
    total,offset:q.offset,nextOffset:end<total?end:null});
  }
  if(q.sector==='library')return Object.freeze({...common,summary:report.fusion.summary});
  return Object.freeze(common);
 }
 // Compare only two reports issued by this live bridge. Never use old
 // evidence as a substitute for reparsing changed bytes.
 function compare(previous,current){
  if(!verify(previous)||!verify(current))fail();
  const a=previous.fusion,b=current.fusion;
  const old=new Map(a.sources.map(x=>[x.path,x])),fresh=new Map(b.sources.map(x=>[x.path,x]));
  const sources=[];
  for(const path of [...new Set([...old.keys(),...fresh.keys()])].sort()){
   const before=old.get(path)??null,after=fresh.get(path)??null;
   const state=!before?'added':!after?'removed':
    before.sha256!==after.sha256||before.cfgKind!==after.cfgKind?'changed':'unchanged';
   if(state!=='unchanged')sources.push(Object.freeze({path,state,before,after}));
  }
  const oldFindings=new Map(a.findings.map(f=>[f.id,f])),newFindings=new Map(b.findings.map(f=>[f.id,f]));
  const findings=[];
  for(const id of [...new Set([...oldFindings.keys(),...newFindings.keys()])].sort()){
   const before=oldFindings.get(id)??null,after=newFindings.get(id)??null;
   const state=!before?'added':!after?'no-longer-observed':hash(before)!==hash(after)?'changed':'unchanged';
   if(state!=='unchanged')findings.push(Object.freeze({id,state,
    beforeDigest:before?hash(before):null,afterDigest:after?hash(after):null}));
  }
  const graphChanged=a.graphDigest!==b.graphDigest,evidenceChanged=a.evidenceDigest!==b.evidenceDigest;
  const body={schemaVersion:1,scope:o.scope,previousBridgeDigest:previous.bridgeDigest,currentBridgeDigest:current.bridgeDigest,
   previousSnapshotId:previous.snapshot.snapshotId,currentSnapshotId:current.snapshot.snapshotId,
   graphChanged,evidenceChanged,rootsChanged:hash(a.roots)!==hash(b.roots),
   sources:Object.freeze(sources),findings:Object.freeze(findings),
   previousEvidenceCurrent:!graphChanged&&!evidenceChanged&&previous.bridgeDigest===current.bridgeDigest,
   comparisonOfReparsedFixtureBytes:!incremental,incrementalAnalysisPerformed:false,
   fullAnalysisComplete:false,gameCompatibilityVerified:false,sourceAuthenticityVerified:false,
   operationsEnabled:false,productionIntegrated:false};
  const result=Object.freeze({...body,comparisonDigest:hash(body)});
  if(Buffer.byteLength(JSON.stringify(result),'utf8')>4*1024*1024)fail();
  return result;
 }
 // Conservative impact plan over two FULL independently parsed fixture graphs.
 // Not a partial parser, runtime dependency proof, or authorization to reuse.
 function planImpact(previous,current){
  const delta=compare(previous,current),a=graphEvidence.get(previous),b=graphEvidence.get(current);
  if(!a||!b||hash(a.graph)!==previous.fusion.graphEvidenceDigest||
   hash(b.graph)!==current.fusion.graphEvidenceDigest)fail();
  const graphs=[a.graph,b.graph],roots=[...new Set(graphs.flatMap(g=>g.roots))].sort();
  const nodes=[...new Set(graphs.flatMap(g=>g.nodes.map(n=>n.path)))].sort();
  const reverse=new Map(),seeds=new Set(delta.sources.map(x=>x.path));
  function link(target,dependent){
   if(typeof target!=='string')return;
   const key=target.toLowerCase(),list=reverse.get(key)??new Set();
   list.add(dependent);reverse.set(key,list);
  }
  function outgoing(g){
   const result=new Map(g.nodes.map(n=>[n.path,[]]));
   for(const e of g.edges){
    result.get(e.from).push(e);
    link(e.target,e.from);for(const c of e.candidates??[])link(c,e.from);
   }
   return new Map(g.nodes.map(n=>[n.path,hash({node:n,edges:result.get(n.path)})]));
  }
  const left=outgoing(a.graph),right=outgoing(b.graph);
  for(const path of nodes)if(left.get(path)!==right.get(path))seeds.add(path);
  // Same-stem PMD/PMG checks in fusion are associations rather than graph edges.
  for(const g of graphs){
   const paths=new Set(g.nodes.map(n=>n.path));
   for(const n of g.nodes)if(n.format==='pmd'){
    const companion=n.path.slice(0,-4)+'.pmg';
    if(paths.has(companion)){link(companion,n.path);link(n.path,companion);}
   }
  }
  const changedFindings=new Set(delta.findings.map(f=>f.id));
  for(const r of [previous,current])for(const f of r.fusion.findings)if(changedFindings.has(f.id)){
   for(const origin of f.origins)seeds.add(origin.path);
   for(const root of f.affectedFixtureRoots)seeds.add(root);
  }
  const contextChanged=a.encoding!==b.encoding||delta.rootsChanged||
   hash(a.graph.textureRoots)!==hash(b.graph.textureRoots);
  const opaque=graphs.some(g=>g.nodes.some(n=>n.status!=='parsed-subset')||
   g.edges.some(e=>e.status==='search-policy-unresolved'||(e.status==='missing'&&e.target===null)));
  const reasons=[];
  if(contextChanged)reasons.push('analysis-context-changed');
  if(opaque&&!delta.previousEvidenceCurrent)reasons.push('opaque-or-unresolved-evidence');
  if(!delta.previousEvidenceCurrent&&!seeds.size&&!contextChanged)reasons.push('unexplained-evidence-change');
  const fullReview=reasons.length>0;
  const visited=new Set(seeds),pending=[...seeds];
  for(let i=0;i<pending.length;i++){
   for(const dependent of reverse.get(pending[i].toLowerCase())??[]){
    if(!visited.has(dependent)){visited.add(dependent);pending.push(dependent);}
   }
  }
  const impactedPaths=Object.freeze(nodes.filter(n=>fullReview||visited.has(n)));
  const affectedRoots=Object.freeze(roots.filter(n=>fullReview||visited.has(n)));
  const body={schemaVersion:1,scope:o.scope,comparisonDigest:delta.comparisonDigest,
   previousSnapshotId:previous.snapshot.snapshotId,currentSnapshotId:current.snapshot.snapshotId,
   review:delta.previousEvidenceCurrent?'equivalent-fixture':fullReview?'full-review':'targeted-candidate-review',
   reasons:Object.freeze(reasons),changedSources:Object.freeze(delta.sources.map(x=>x.path)),
   impactedPaths,affectedRoots,unaffectedRootsNotCertified:true,
   incrementalAnalysisPerformed:false,reuseAuthorized:false,allDependenciesKnown:false,
   realReadsPerformed:false,operationsEnabled:false,productionIntegrated:false};
  const result=Object.freeze({...body,impactDigest:hash(body)});
  if(Buffer.byteLength(JSON.stringify(result),'utf8')>4*1024*1024)fail();
  return result;
 }
 function refresh(){if(!incremental||!active||active.cancelled||active.deadline)fail();return active.queue.refresh();}
 function reopen(){
  if(!incremental||closed||active)fail();
  // In-memory memo and live report custody are never restored from disk.
  session.clear();issued=new WeakSet();graphEvidence=new WeakMap();
  history.close();return history.open(3);
 }
 function historicalSnapshot(id){if(!incremental||closed||active)fail();return history.select(id);}
 function historicalSource(digest){if(!incremental||closed||active)fail();return history.historyBySource(digest);}
 function dispose(){
  if(active)fail();if(closed)return false;
  session?.dispose();history?.dispose();closed=true;return true;
 }
 return Object.freeze({analyze,cancel,status,verify,project,compare,planImpact,dispose,
  ...(incremental?{refresh,reopen,historicalSnapshot,historicalSource}:{})});
}
