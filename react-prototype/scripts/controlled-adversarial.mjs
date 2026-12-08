// F4.07A.8: fixed adversarial fixture cases and independent receipt re-derivation.
import {createHash} from 'node:crypto';
import {runControlledFixtureAnalysis} from './controlled-analysis.mjs';
import {createControlledOfflineIpc} from './controlled-ipc.mjs';
import {OPERATIONAL_ADMISSION_SCHEMA} from './operational-admission.mjs';
import {SCHEMA,encodeFixtureRequest} from './negresco-ipc-lab/fixture-protocol.mjs';
import {createFixtureBenchmarkWorkload} from './negresco-mod-lab/omsi-benchmark.mjs';
import {runFixtureModAnalysis} from './negresco-mod-lab/omsi-admission.mjs';
export const MAX_INTEGRATION_WIRE_BYTES=8*1024*1024;
const refuse=()=>{throw Error('NEGRESCO_CONTROLLED_ADVERSARIAL_REFUSED');};
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
const flags=['filesystemOpened','realReadsPerformed','nativeIsolationVerified','productionAdmissionAvailable','transportConnected','releaseAuthorized','operationsEnabled'];
function assertBlocked(r){if(flags.some(k=>r[k]!==false))refuse();}
export function verifyControlledFixtureAnalysisWire(input,wire){
 try{
  if(typeof wire!=='string'||wire.length===0||wire.length>MAX_INTEGRATION_WIRE_BYTES||
   Buffer.byteLength(wire,'utf8')>MAX_INTEGRATION_WIRE_BYTES)refuse();
  const r=runControlledFixtureAnalysis(input);
  assertBlocked(r);
  // Do not parse or trust the submitted receipt, including a self-consistent hash.
  if(JSON.stringify(r)!==wire)refuse();
  return Object.freeze({schema:'negresco.controlled-analysis-verification-fixture.v1',
   integrationDigest:r.integrationDigest,wireSha256:r.wireSha256,exactRecomputedMatch:true,
   cryptographicallyAuthenticated:false,sourceAuthenticityVerified:false,filesystemOpened:false,
   realReadsPerformed:false,nativeIsolationVerified:false,productionAdmissionAvailable:false,
   transportConnected:false,releaseAuthorized:false,operationsEnabled:false});
 }catch{refuse();}
}
function config(platform){
 const {request}=createFixtureBenchmarkWorkload('small','unified-analysis'),{scope,files,...analysis}=request.input;
 return {scope,platform,selectedFiles:files,observedFiles:files.map(f=>({...f,bytes:Buffer.from(f.bytes)})),analysis};
}
const message=n=>encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',
 requestId:n.toString(16).padStart(32,'0'),kind:'diagnostic.preview',payload:{scenario:'complete'}});
const operational=platform=>JSON.stringify({schema:OPERATIONAL_ADMISSION_SCHEMA,scope:'operational-request',platform,operation:'read-bytes'});
function expectedRefusal(fn,error){
 try{fn();}catch(e){if(e instanceof Error&&e.message===error)return;refuse();}
 refuse();
}
function rehash(r){const {integrationDigest,...body}=r;return JSON.stringify({...body,integrationDigest:hash(JSON.stringify(body))});}
export function runControlledAdversarialSuite(platform){
 if(arguments.length!==1||!['linux','win32'].includes(platform))refuse();
 const reference=runFixtureModAnalysis(createFixtureBenchmarkWorkload('small','unified-analysis').request);
 const baseline=runControlledFixtureAnalysis(config(platform)),wire=JSON.stringify(baseline);
 if(baseline.reportWire!==reference.reportWire)refuse();
 const results=[];
 function control(){
  const r=runControlledFixtureAnalysis(config(platform));assertBlocked(r);
  if(r.reportWire!==reference.reportWire||r.integrationDigest!==baseline.integrationDigest)refuse();
 }
 function analysisCase(id,mutate){
  const q=config(platform);mutate(q);
  expectedRefusal(()=>runControlledFixtureAnalysis(q),'NEGRESCO_CONTROLLED_ANALYSIS_REFUSED');
  control();results.push(Object.freeze({id,outcome:'refused',positiveControlPassed:true}));
 }
 analysisCase('changed-referenced-bytes',q=>{q.observedFiles[0].bytes[0]=0;});
 analysisCase('changed-unreferenced-bytes',q=>{q.observedFiles.find(f=>f.path.includes('/Notes/')).bytes[0]=0;});
 analysisCase('changed-parser-context',q=>{q.observedFiles.find(f=>f.cfgKind==='sound').cfgKind='model';});
 analysisCase('missing-file',q=>{q.observedFiles.pop();});
 analysisCase('path-traversal',q=>{for(const a of [q.selectedFiles,q.observedFiles])a[0].path='../outside.bus';});
 analysisCase('case-collision',q=>{for(const a of [q.selectedFiles,q.observedFiles])a.push({...a[0],path:a[0].path.toUpperCase()});});
 analysisCase('forged-authority',q=>{q.nativeIsolationVerified=true;});
 analysisCase('report-budget',q=>{q.analysis.limits.maxReportBytes=1;});
 function receiptCase(id,altered){
  expectedRefusal(()=>verifyControlledFixtureAnalysisWire(config(platform),altered),'NEGRESCO_CONTROLLED_ADVERSARIAL_REFUSED');
  assertBlocked(verifyControlledFixtureAnalysisWire(config(platform),wire));
  results.push(Object.freeze({id,outcome:'refused',positiveControlPassed:true}));
 }
 receiptCase('rehash-forged-authority',rehash({...baseline,operationsEnabled:true}));
 receiptCase('rehash-forged-inventory-binding',rehash({...baseline,read:{...baseline.read,readBytes:baseline.read.readBytes+1}}));
 receiptCase('noncanonical-receipt',wire+'\n');
 receiptCase('wrong-platform-receipt',JSON.stringify(runControlledFixtureAnalysis(config(platform==='linux'?'win32':'linux'))));
 const c=createControlledOfflineIpc();
 try{
  const positive=c.exchange(message(1));assertBlocked(positive);
  const decision=c.requestOperational(operational(platform));assertBlocked(decision);
  if(decision.decision!=='deny'||decision.authorityIssued!==false)refuse();
  results.push(Object.freeze({id:'operational-after-fixture',outcome:'denied',positiveControlPassed:true}));
  expectedRefusal(()=>c.requestOperational(rehash({...baseline,operationsEnabled:true})),'NEGRESCO_CONTROLLED_IPC_REFUSED');
  const second=c.exchange(message(2));assertBlocked(second);
  results.push(Object.freeze({id:'receipt-as-authority',outcome:'refused',positiveControlPassed:true}));
  expectedRefusal(()=>c.exchange(operational(platform)),'NEGRESCO_CONTROLLED_IPC_REFUSED');
  assertBlocked(c.exchange(message(3)));
  results.push(Object.freeze({id:'cross-scope-wire',outcome:'refused',positiveControlPassed:true}));
  expectedRefusal(()=>c.exchange(message(3)),'NEGRESCO_CONTROLLED_IPC_REFUSED');
  if(c.status().state!=='refused'||c.status().activeSessions!==0||c.status().pending!==0)refuse();
  expectedRefusal(()=>c.exchange(message(4)),'NEGRESCO_CONTROLLED_IPC_REFUSED');
  const fresh=createControlledOfflineIpc();
  try{assertBlocked(fresh.exchange(message(1)));}finally{fresh.close();}
  results.push(Object.freeze({id:'replay-and-fresh-recovery',outcome:'refused',positiveControlPassed:true}));
 }finally{c.close();}
 control();
 const body={schema:'negresco.controlled-adversarial-fixture.v1',scope:'synthetic-fixture',platform,
  baselineWireSha256:baseline.wireSha256,results:Object.freeze(results),refused:results.filter(r=>r.outcome==='refused').length,
  denied:results.filter(r=>r.outcome==='denied').length,positiveControlsPassed:results.length,
  realAttackSimulationPerformed:false,sourceAuthenticityVerified:false,filesystemOpened:false,realReadsPerformed:false,
  nativeIsolationVerified:false,productionAdmissionAvailable:false,transportConnected:false,releaseAuthorized:false,operationsEnabled:false};
 return Object.freeze({...body,suiteDigest:hash(JSON.stringify(body))});
}
