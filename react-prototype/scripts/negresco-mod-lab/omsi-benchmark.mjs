// F4.06A.1: real measurements of bounded synthetic analysis, not runtime/game benchmarks.
import {createHash} from 'node:crypto';
import {runFixtureModAnalysis,MOD_ADMISSION_SCHEMA} from './omsi-admission.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_BENCHMARK_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const scales=Object.freeze({small:[1,8],medium:[8,48],large:[24,128]});
const operations=['unified-analysis','revision-comparison'];
const prefix='Vehicles/Benchmark/';
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function list(v,allowed){
 if(!Array.isArray(v)||v.length<1||v.length>allowed.length||Reflect.ownKeys(v).length!==v.length+1)refuse();
 const values=Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!Object.hasOwn(d,'value')||!allowed.includes(d.value))refuse();return d.value;});
 if(new Set(values).size!==values.length)refuse();
 return values;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function wav(){
 const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(44100,24);b.writeUInt32LE(176400,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);return b;
}
export function createFixtureBenchmarkWorkload(size,operation){
 if(!Object.hasOwn(scales,size)||typeof size!=='string'||!operations.includes(operation))refuse();
 const [variants,extras]=scales[size];
 const file=(path,data,cfgKind=null)=>({path:prefix+path,bytes:Buffer.from(data),cfgKind});
 const files=Array.from({length:variants},(_,i)=>file('bus'+String(i).padStart(2,'0')+'.bus',
 '[sound]\nSound/a.cfg\n[script]\n1\nScript/main.osc\n[varnamelist]\n1\nScript/vars.txt\n[constfile]\n1\nScript/engine.txt'));
 files.push(file('Sound/a.cfg','[sound]\nengine.wav','sound'),file('Sound/engine.wav',wav()),
 file('Script/main.osc','{frame}\n(L.L.rpm) (C.L.limit) > {if} 0 (S.L.rpm) {endif}\n{end}'),
 file('Script/vars.txt','rpm'),file('Script/engine.txt','[const]\nlimit\n2000\n[newcurve]\ncurve\n[pnt]\n0\n0\n[pnt]\n1\n1'));
 for(let i=0;i<extras;i++)files.push(file('Notes/n'+String(i).padStart(3,'0')+'.txt','fixture-note-'+i+'\n'));
 const common={scope:'synthetic-fixture',packagePath:'Vehicles/Benchmark',encoding:'utf-8',textureRoots:[]};
 const limits={maxDependencies:4096,maxScriptReferences:8192,maxScriptFindings:8192,maxDiagnostics:8192,maxReportBytes:2*1024*1024};
 const input=operation==='unified-analysis'?
 {...common,files,thresholds:{triangles:100000,texturePixels:4194304,audioStoredBytes:1048576},ranges:[],
  limits:{...limits,maxAssetFindings:8192,maxDeclarations:8192,maxPoints:8192,maxPhysicsFindings:8192,maxReviewItems:24576}}:
 {...common,before:files,after:files.map(f=>f.path.endsWith('/vars.txt')?file('Script/vars.txt','speed'):{...f,bytes:Buffer.from(f.bytes)}),limits:{...limits,maxChanges:8192}};
 const metadata={size,operation,variants,filesPerSnapshot:files.length,snapshots:operation==='unified-analysis'?1:2,
  beforeBytes:files.reduce((s,f)=>s+f.bytes.length,0),afterBytes:operation==='revision-comparison'?input.after.reduce((s,f)=>s+f.bytes.length,0):null};
 return {request:{schema:MOD_ADMISSION_SCHEMA,scope:'synthetic-fixture',operation,input},metadata};
}
export function summarizeFixtureBenchmarkSamples(values){
 if(!Array.isArray(values)||values.length<1||values.length>10||values.some(v=>!int(v,0,Number.MAX_SAFE_INTEGER)))refuse();
 const s=[...values].sort((a,b)=>a-b),n=s.length;
 return Object.freeze({min:s[0],median:n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2,p95:s[Math.ceil(.95*n)-1],max:s[n-1]});
}
function memory(){
 const m=process.memoryUsage();return {rssBytes:m.rss,heapUsedBytes:m.heapUsed,externalBytes:m.external,arrayBuffersBytes:m.arrayBuffers};
}
export function runFixtureBenchmarks(config){
 try{
  const c=exact(config,['scope','sizes','operations','iterations','warmups','revision']);
  if(c.scope!=='synthetic-fixture'||!int(c.iterations,1,10)||!int(c.warmups,0,3)||
   !(c.revision===null||(typeof c.revision==='string'&&/^[a-f0-9]{40}$/.test(c.revision))))refuse();
  const sizes=list(c.sizes,Object.keys(scales)),ops=list(c.operations,operations),cases=[];
  for(const size of sizes)for(const operation of ops){
   const {request,metadata}=createFixtureBenchmarkWorkload(size,operation);
   const baseline=runFixtureModAnalysis(request),expected=baseline.wireSha256;
   const assertResult=r=>{if(r.wireSha256!==expected||r.reportDigest!==baseline.reportDigest||r.operationsEnabled!==false)refuse();};
   for(let i=0;i<c.warmups;i++)assertResult(runFixtureModAnalysis(request));
   const samples=[];
   for(let i=0;i<c.iterations;i++){
    const before=memory(),cpu=process.cpuUsage(),start=process.hrtime.bigint();
    const result=runFixtureModAnalysis(request);
    const elapsedNs=Number(process.hrtime.bigint()-start),used=process.cpuUsage(cpu),after=memory();
    assertResult(result);
    if(!int(elapsedNs,0,Number.MAX_SAFE_INTEGER))refuse();
    samples.push({elapsedNs,cpuUserUs:used.user,cpuSystemUs:used.system,memoryBefore:before,memoryAfter:after});
   }
   cases.push({...metadata,resultDigest:baseline.reportDigest,wireSha256:expected,reportBytes:Buffer.byteLength(baseline.reportWire,'utf8'),
    samples,elapsedNs:summarizeFixtureBenchmarkSamples(samples.map(s=>s.elapsedNs)),
    cpuUserUs:summarizeFixtureBenchmarkSamples(samples.map(s=>s.cpuUserUs)),
    cpuSystemUs:summarizeFixtureBenchmarkSamples(samples.map(s=>s.cpuSystemUs))});
  }
  const body={schema:'negresco.omsi-benchmark-fixture.v1',scope:c.scope,revision:c.revision,
   environment:{platform:process.platform,arch:process.arch,node:process.version},iterations:c.iterations,warmups:c.warmups,
   measurementPolicy:'sequential-process-hrtime-cpuusage-memory-snapshots',cases,
   outputEquivalenceVerified:true,peakMemoryMeasured:false,gameFpsMeasured:false,nativeIsolationVerified:false,
   realReadsPerformed:false,performanceImprovementVerified:false,operationsEnabled:false};
  return freeze({...body,benchmarkDigest:hash(body)});
 }catch{refuse();}
}
