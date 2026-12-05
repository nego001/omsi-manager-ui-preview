// F4.05A.10: offline-only admission and re-derivation of canonical reports.
import {createHash} from 'node:crypto';
import {analyzeFixtureOmsiUnified} from './omsi-unified.mjs';
import {compareFixtureOmsiRevisions} from './omsi-revision.mjs';
export const MOD_ADMISSION_SCHEMA='negresco.omsi-admission-fixture.v1';
export const MAX_REPORT_WIRE_BYTES=2*1024*1024;
const refuse=()=>{throw Error('NEGRESCO_OMSI_ADMISSION_REFUSED');};
const sha=v=>createHash('sha256').update(v,'utf8').digest('hex');
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function boundary(){
 return {scope:'synthetic-fixture',productionAdmissionAvailable:false,transportConnected:false,nativeIsolationVerified:false,
  realReadsPerformed:false,operationsEnabled:false,releaseAuthorized:false};
}
function derive(request){
 const q=exact(request,['schema','scope','operation','input']);
 if(q.schema!==MOD_ADMISSION_SCHEMA||q.scope!=='synthetic-fixture'||!['unified-analysis','revision-comparison'].includes(q.operation))refuse();
 const report=q.operation==='unified-analysis'?analyzeFixtureOmsiUnified(q.input):compareFixtureOmsiRevisions(q.input);
 const kind=q.operation==='unified-analysis'?'analysisDigest':'comparisonDigest';
 if(report.scope!==q.scope||report.operationsEnabled!==false||report.realReadsPerformed!==false||report.compatibilityVerified!==false)refuse();
 const {[kind]:digest,...body}=report;
 if(digest!==sha(JSON.stringify(body)))refuse();
 const wire=JSON.stringify(report);
 if(Buffer.byteLength(wire,'utf8')>MAX_REPORT_WIRE_BYTES)refuse();
 return {operation:q.operation,report,wire,digest};
}
export function runFixtureModAnalysis(request){
 try{
  const r=derive(request);
  return Object.freeze({...boundary(),schema:MOD_ADMISSION_SCHEMA,operation:r.operation,report:r.report,reportWire:r.wire,
   reportDigest:r.digest,wireSha256:sha(r.wire)});
 }catch{refuse();}
}
export function verifyFixtureModAnalysis(request,reportWire){
 try{
  // No caller JSON parsing or coercion. Only exact equality to locally re-derived wire.
  if(typeof reportWire!=='string'||reportWire.length>MAX_REPORT_WIRE_BYTES||
   Buffer.byteLength(reportWire,'utf8')>MAX_REPORT_WIRE_BYTES||reportWire.length===0)refuse();
  const r=derive(request);
  if(r.wire!==reportWire)refuse();
  return Object.freeze({...boundary(),schema:MOD_ADMISSION_SCHEMA,operation:r.operation,
   reportDigest:r.digest,wireSha256:sha(r.wire),matchesRecomputedFixture:true,cryptographicallyAuthenticated:false,
   sourceAuthenticityVerified:false,compatibilityVerified:false});
 }catch{refuse();}
}
