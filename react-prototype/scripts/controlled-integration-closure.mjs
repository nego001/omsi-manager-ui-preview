// F4.07A.10: synthetic integration closure, never a native qualification.
import {createHash} from 'node:crypto';
import {runControlledSecurityAudit} from './controlled-security-audit.mjs';
import {runControlledFixtureAnalysis} from './controlled-analysis.mjs';
import {createFixtureBenchmarkWorkload} from './negresco-mod-lab/omsi-benchmark.mjs';
const refuse=()=>{throw Error('NEGRESCO_CONTROLLED_INTEGRATION_CLOSURE_REFUSED');};
const hash=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const validRevision=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const platforms=['linux','win32'],sizes=['small','medium','large'];
const pinned=['1ee25e332906a51068b13505b509108e6f8fbc870ea80043a4a18f3945cd9a82','5b08d2cbda653d5e150b9a945399fc6d0a77253887f46bf17038e8bf5224155c','8eed209def0a26d755d176a5bfe6adc4aef6362c7025cabebbae72c6b61942d5'];
const counts=[14,61,157],bytes=[416,1824,4892];
const historicalDigest='9f2a6325c397c950fc4f2c11e08b663bddc3aa5b369aff1631c9f9ad4715d22a';
export const MAX_CLOSURE_BUNDLE_BYTES=32768;
const authority=()=>({sourceAuthenticityVerified:false,ciProvenanceIndependentlyVerified:false,nativeIsolationVerified:false,
 productionAdmissionAvailable:false,transportConnected:false,filesystemOpened:false,realReadsPerformed:false,
 releaseAuthorized:false,operationsEnabled:false});
function blocked(r){for(const k of ['nativeIsolationVerified','productionAdmissionAvailable','transportConnected','realReadsPerformed','releaseAuthorized','operationsEnabled'])if(r[k]!==false)refuse();}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function build(platform,revision,historicalSnapshot){
 if(!platforms.includes(platform)||!validRevision(revision))refuse();
 const audit=runControlledSecurityAudit({scope:'synthetic-fixture',platform,historicalSnapshot});blocked(audit);
 if(audit.events.length!==6||audit.events[0].evidenceDigest!==historicalDigest||
 audit.nativeStatus.windows!=='both-attempts-inconclusive'||audit.nativeStatus.linux!=='restrictions-observed-identity-gate-unresolved')refuse();
 const workloads=sizes.map((size,i)=>{
  const {scope,files,...analysis}=createFixtureBenchmarkWorkload(size,'unified-analysis').request.input;
  const r=runControlledFixtureAnalysis({scope,platform,selectedFiles:files,observedFiles:files.map(f=>({...f,bytes:Buffer.from(f.bytes)})),analysis});
  blocked(r);
  if(r.wireSha256!==pinned[i]||r.read.files!==counts[i]||r.read.readBytes!==bytes[i]||
   r.inventoryBoundToRead!==true||r.reportRecomputed!==true||r.sourceAuthenticityVerified!==false)refuse();
  if(i===0&&(audit.events[3].evidenceDigest!==r.read.readDigest||audit.events[4].evidenceDigest!==r.integrationDigest))refuse();
  return {size,files:r.read.files,readBytes:r.read.readBytes,indexDigest:r.read.indexDigest,
   planDigest:r.read.planDigest,readDigest:r.read.readDigest,reportDigest:r.reportDigest,wireSha256:r.wireSha256,integrationDigest:r.integrationDigest};
 });
 const body={schema:'negresco.controlled-integration-bundle-fixture.v1',scope:'synthetic-fixture',revision,platform,audit,workloads,...authority()};
 const result=freeze({...body,bundleDigest:hash(body)});
 if(Buffer.byteLength(JSON.stringify(result),'utf8')>MAX_CLOSURE_BUNDLE_BYTES)refuse();
 return result;
}
export function collectControlledIntegrationBundle(input){
 try{const q=exact(input,['platform','revision','historicalSnapshot']);return build(q.platform,q.revision,q.historicalSnapshot);}
 catch{refuse();}
}
export function reconcileControlledIntegrationWires(input){
 try{
  const q=exact(input,['revision','historicalSnapshot','linuxWire','windowsWire']);
  if(!validRevision(q.revision))refuse();
  for(const wire of [q.linuxWire,q.windowsWire])
   if(typeof wire!=='string'||wire.length===0||wire.length>MAX_CLOSURE_BUNDLE_BYTES||Buffer.byteLength(wire,'utf8')>MAX_CLOSURE_BUNDLE_BYTES)refuse();
  // Recompute expected bundles before exact comparison; submitted wires never parsed.
  const a=build('linux',q.revision,q.historicalSnapshot),b=build('win32',q.revision,q.historicalSnapshot);
  if(JSON.stringify(a)!==q.linuxWire||JSON.stringify(b)!==q.windowsWire)refuse();
  if(JSON.stringify(a.audit.summary)!==JSON.stringify(b.audit.summary)||
   JSON.stringify(a.audit.nativeStatus)!==JSON.stringify(b.audit.nativeStatus)||
   a.audit.events.some((e,i)=>e.stage!==b.audit.events[i].stage||e.outcome!==b.audit.events[i].outcome||
     (i<3&&e.digest!==b.audit.events[i].digest)))refuse();
  const workloads=a.workloads.map((v,i)=>{
   const w=b.workloads[i];
   for(const k of ['size','files','readBytes','indexDigest','reportDigest','wireSha256'])if(v[k]!==w[k])refuse();
   return {size:v.size,filesPerPlatform:v.files,readBytesPerPlatform:v.readBytes,indexDigest:v.indexDigest,reportDigest:v.reportDigest,wireSha256:v.wireSha256};
  });
  const body={schema:'negresco.controlled-integration-closure-fixture.v1',scope:'synthetic-fixture',revision:q.revision,
   historicalRevision:a.audit.historicalRevision,historicalNativeEvidenceOnly:true,
   platforms:[a,b].map(v=>({platform:v.platform,bundleDigest:v.bundleDigest,auditDigest:v.audit.auditDigest,head:v.audit.head})),
   workloads,summary:{platforms:2,matchedWorkloads:3,matchedAuditStageOutcomes:6,matchedAuditPrefixHashes:3,
    fileOccurrences:2*counts.reduce((x,y)=>x+y,0),operationalDenials:24,fixtureExchanges:10,ipcAuditRecords:34,
    adversarialRefusals:30,adversarialDenials:2,positiveControls:32},
   nativeStatus:a.audit.nativeStatus,syntheticIntegrationEvidenceReconciled:true,
   testExecutionIndependentlyVerified:false,persistentAuditVerified:false,cryptographicallyAuthenticated:false,...authority()};
  return freeze({...body,closureDigest:hash(body)});
 }catch{refuse();}
}
