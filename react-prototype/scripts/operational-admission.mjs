// F4.07A.4: deny-only operational admission contract.
// No transport, filesystem, native bridge, privileged callback, or grant path.
import {createHash} from 'node:crypto';
export const OPERATIONAL_ADMISSION_SCHEMA='negresco.operational-admission.v1';
export const MAX_OPERATIONAL_REQUEST_BYTES=256;
const operations=Object.freeze(['connect-ipc','select-root','read-metadata','read-bytes','analyze-real-mod','compare-real-revisions']);
const platforms=Object.freeze(['linux','win32']);
const gates=Object.freeze(['native-windows-network-explicit-denial','native-linux-renderer-identity-and-sandbox','independent-evidence-authentication','runtime-root-handle-policy','authenticated-operational-transport','explicit-release-authorization']);
const wireRequests=new Map();
for(const platform of platforms)for(const operation of operations){
 const wire=JSON.stringify({schema:OPERATIONAL_ADMISSION_SCHEMA,scope:'operational-request',platform,operation});
 wireRequests.set(wire,Object.freeze({platform,operation}));
}
const sha=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const refuse=()=>{throw Error('NEGRESCO_OPERATIONAL_ADMISSION_REFUSED');};
export function createOperationalAdmissionController(){
 // No evidence/configuration argument can introduce a grant.
 if(arguments.length!==0)refuse();
 let state='blocked',attempts=0,invalid=0;
 function status(){
  return Object.freeze({schema:OPERATIONAL_ADMISSION_SCHEMA,state,attempts,invalidRequests:invalid,pendingGates:gates,
   nativeIsolationVerified:false,productionAdmissionAvailable:false,transportConnected:false,filesystemOpened:false,
   realReadsPerformed:false,releaseAuthorized:false,operationsEnabled:false});
 }
 function request(wire){
  if(state!=='blocked')refuse();
  if(attempts<Number.MAX_SAFE_INTEGER)attempts++;
  // Canonical literal allowlist: no JSON parser, coercion, evidence claims or raw paths.
  const parsed=typeof wire==='string'&&wire.length<=MAX_OPERATIONAL_REQUEST_BYTES?wireRequests.get(wire):undefined;
  if(!parsed){
   if(invalid<Number.MAX_SAFE_INTEGER)invalid++;
   refuse();
  }
  const body={schema:OPERATIONAL_ADMISSION_SCHEMA,decision:'deny',reason:'native-and-operational-gates-unresolved',
   platform:parsed.platform,operation:parsed.operation,pendingGates:gates,
   authorityIssued:false,nativeIsolationVerified:false,productionAdmissionAvailable:false,transportConnected:false,
   filesystemOpened:false,realReadsPerformed:false,releaseAuthorized:false,operationsEnabled:false};
  return Object.freeze({...body,decisionDigest:sha(body)});
 }
 function close(){
  if(state==='closed')return false;
  state='closed';return true;
 }
 return Object.freeze({request,status,close});
}
