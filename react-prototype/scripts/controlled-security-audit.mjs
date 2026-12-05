// F4.07A.9: fixed integrated synthetic audit, no native qualification or real IPC.
import {createHash} from 'node:crypto';
import {reconcileNativeRefusalSnapshot} from './native-refusal-reconciliation.mjs';
import {createOperationalAdmissionController,OPERATIONAL_ADMISSION_SCHEMA} from './operational-admission.mjs';
import {createControlledOfflineIpc} from './controlled-ipc.mjs';
import {createControlledFixtureRead} from './controlled-read.mjs';
import {runControlledFixtureAnalysis} from './controlled-analysis.mjs';
import {runControlledAdversarialSuite,verifyControlledFixtureAnalysisWire} from './controlled-adversarial.mjs';
import {SCHEMA,encodeFixtureRequest} from './negresco-ipc-lab/fixture-protocol.mjs';
import {createFixtureBenchmarkWorkload} from './negresco-mod-lab/omsi-benchmark.mjs';
const refuse=()=>{throw Error('NEGRESCO_CONTROLLED_SECURITY_AUDIT_REFUSED');};
const hash=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const ZERO='0'.repeat(64),MAX=16*1024*1024;
export const MAX_SECURITY_AUDIT_WIRE_BYTES=16384;
const baseline='1ee25e332906a51068b13505b509108e6f8fbc870ea80043a4a18f3945cd9a82';
const stages=['historical-native-refusals','operational-denials','authenticated-fixture-session','controlled-snapshot','unified-analysis','adversarial-contracts'];
const operations=['connect-ipc','select-root','read-metadata','read-bytes','analyze-real-mod','compare-real-revisions'];
const authority=()=>({nativeIsolationVerified:false,productionAdmissionAvailable:false,transportConnected:false,realReadsPerformed:false,releaseAuthorized:false,operationsEnabled:false});
function blocked(v){if(Object.keys(authority()).some(k=>v[k]!==false))refuse();}
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const o={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();o[k]=d.value;}return o;
}
function sealed(v,key){
 const {[key]:digest,...body}=v;
 if(!hex(digest)||digest!==hash(body))refuse();return digest;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
const op=(platform,operation)=>JSON.stringify({schema:OPERATIONAL_ADMISSION_SCHEMA,scope:'operational-request',platform,operation});
export function runControlledSecurityAudit(input){
 try{
  const q=exact(input,['scope','platform','historicalSnapshot']);
  if(q.scope!=='synthetic-fixture'||!['linux','win32'].includes(q.platform))refuse();
  const events=[];let head=ZERO;
  function record(stage,outcome,evidence){
   if(stages[events.length]!==stage||!hex(evidence))refuse();
   const e={sequence:events.length+1,stage,outcome,evidenceDigest:evidence,previous:head};
   head=hash(e);events.push({...e,digest:head});
  }
  const native=reconcileNativeRefusalSnapshot(q.historicalSnapshot);blocked(native);
  if(native.originalGatesWaived!==false||native.windows.original.originalGatePassed!==false||native.linux.rendererIdentityCertified!==false)refuse();
  record(stages[0],'blocked',sealed(native,'reconciliationDigest'));
  const controller=createOperationalAdmissionController();
  const denials=[];
  try{
   for(const platform of ['linux','win32'])for(const operation of operations){
    const d=controller.request(op(platform,operation));blocked(d);
    if(d.decision!=='deny'||d.authorityIssued!==false||d.platform!==platform||d.operation!==operation)refuse();
    denials.push(sealed(d,'decisionDigest'));
   }
  }finally{controller.close();}
  if(controller.status().state!=='closed'||controller.status().attempts!==12)refuse();
  record(stages[1],'denied',hash(denials));
  const c=createControlledOfflineIpc(),receipts=[];
  try{
   for(const [i,scenario] of ['missing','network','cpu','quarantine','complete'].entries()){
    const w=encodeFixtureRequest({schema:SCHEMA,scope:q.scope,direction:'request',requestId:(i+1).toString(16).padStart(32,'0'),kind:'diagnostic.preview',payload:{scenario}});
    const r=c.exchange(w);blocked(r);
    if(r.sequence!==i+1||r.fixtureAuthenticationChecked!==true||r.osSenderIdentityVerified!==false||r.response.payload.verified!==0)refuse();
    receipts.push(sealed(r,'receiptDigest'));
   }
  }finally{c.close();}
  const ipc=c.inspect();blocked(ipc);
  if(ipc.status.state!=='closed'||ipc.status.activeSessions!==0||ipc.status.pending!==0||
    ipc.verification.verifiedRecords!==17||ipc.verification.cryptographicallyAuthenticated!==false||ipc.audit.dropped!==0||
    ipc.audit.head!==ipc.verification.head||ipc.audit.events.at(-1)?.action!=='close')refuse();
  record(stages[2],'fixture-verified',hash({receipts,auditHead:ipc.verification.head,records:ipc.verification.verifiedRecords}));
  const {scope,files,...analysis}=createFixtureBenchmarkWorkload('small','unified-analysis').request.input;
  const observed=files.map(f=>({...f,bytes:Buffer.from(f.bytes)}));
  const entries=a=>a.map(f=>({path:f.path,kind:'file',bytes:f.bytes}));
  const reader=createControlledFixtureRead({scope,platform:q.platform,entries:entries(files),
   requests:files.map(f=>({path:f.path,operation:'read-bytes',maxBytes:Math.max(1,f.bytes.length)})),
   limits:{maxEntries:256,maxTotalBytes:MAX,maxFileBytes:MAX,maxDepth:32}});
  const read=reader.execute(entries(observed));blocked(read);
  if(reader.status().state!=='completed'||read.snapshotContentMatched!==true||read.results.length!==14||read.readBytes!==416)refuse();
  record(stages[3],'fixture-verified',sealed(read,'readDigest'));
  const cfg={scope,platform:q.platform,selectedFiles:files,observedFiles:observed,analysis};
  const result=runControlledFixtureAnalysis(cfg);blocked(result);
  if(result.read.readDigest!==read.readDigest||result.read.indexDigest!==read.indexDigest||result.read.planDigest!==read.planDigest||
   result.wireSha256!==baseline||result.inventoryBoundToRead!==true||result.reportRecomputed!==true)refuse();
  const verification=verifyControlledFixtureAnalysisWire(cfg,JSON.stringify(result));blocked(verification);
  if(verification.exactRecomputedMatch!==true||verification.integrationDigest!==result.integrationDigest)refuse();
  record(stages[4],'fixture-verified',sealed(result,'integrationDigest'));
  const suite=runControlledAdversarialSuite(q.platform);blocked(suite);
  if(suite.baselineWireSha256!==baseline||suite.results.length!==16||suite.refused!==15||suite.denied!==1||
   suite.positiveControlsPassed!==16||suite.results.some(x=>x.positiveControlPassed!==true))refuse();
  record(stages[5],'fixture-verified',sealed(suite,'suiteDigest'));
  const body={schema:'negresco.controlled-security-audit-fixture.v1',scope:q.scope,platform:q.platform,
   historicalRevision:native.revision,historicalNativeEvidenceOnly:true,
   events,head,summary:{stages:events.length,operationalDenials:denials.length,fixtureExchanges:receipts.length,
    ipcAuditRecords:ipc.verification.verifiedRecords,files:read.results.length,readBytes:read.readBytes,
    reportWireSha256:result.wireSha256,adversarialRefusals:suite.refused,adversarialDenials:suite.denied,positiveControls:suite.positiveControlsPassed},
   nativeStatus:{windows:native.windows.status,linux:native.linux.status},snapshotReadBoundToAnalysis:true,
   sourceAuthenticityVerified:false,cryptographicallyAuthenticated:false,osSenderIdentityVerified:false,
   persistentAuditVerified:false,realAttackSimulationPerformed:false,filesystemOpened:false,...authority()};
  const audit=freeze({...body,auditDigest:hash(body)});
  if(Buffer.byteLength(JSON.stringify(audit),'utf8')>MAX_SECURITY_AUDIT_WIRE_BYTES)refuse();
  return audit;
 }catch{refuse();}
}
export function verifyControlledSecurityAuditWire(input,wire){
 try{
  if(typeof wire!=='string'||wire.length<1||wire.length>MAX_SECURITY_AUDIT_WIRE_BYTES||
   Buffer.byteLength(wire,'utf8')>MAX_SECURITY_AUDIT_WIRE_BYTES)refuse();
  const a=runControlledSecurityAudit(input);
  if(JSON.stringify(a)!==wire)refuse();
  return Object.freeze({schema:'negresco.controlled-security-audit-verification-fixture.v1',auditDigest:a.auditDigest,
   head:a.head,verifiedStages:a.events.length,exactRecomputedMatch:true,sourceAuthenticityVerified:false,
   cryptographicallyAuthenticated:false,persistentAuditVerified:false,...authority()});
 }catch{refuse();}
}
