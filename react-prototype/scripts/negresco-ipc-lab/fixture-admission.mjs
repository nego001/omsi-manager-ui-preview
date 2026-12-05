// F4.04A.10: explicit offline-only entrypoint. Not a production security boundary.
import {createAuditedFixtureRegistry,verifyFixtureAudit} from './fixture-audit.mjs';
export const ADMISSION_SCHEMA='negresco.ipc-admission-fixture.v1';
export const MAX_ADMISSION_BYTES=256;
const refuse=()=>{throw Error('NEGRESCO_IPC_ADMISSION_REFUSED');};
export const FIXTURE_ADMISSION_WIRE=JSON.stringify({schema:ADMISSION_SCHEMA,scope:'synthetic-fixture',operation:'diagnostic-lab'});
const limits=Object.freeze({
 registry:Object.freeze({scope:'synthetic-fixture',openedAt:0,ttlTicks:60000,maxMessages:128,maxActive:4,maxIssued:32}),
 rate:Object.freeze({windowTicks:10,globalAttempts:32,globalBytes:65536,sessionAttempts:8,sessionBytes:16384}),
 queue:Object.freeze({maxPending:12,maxPendingBytes:49152,maxPerSession:4,maxTickets:1024}),
 recovery:Object.freeze({failureThreshold:3,cooldownTicks:5,maxTrips:3}),
 audit:Object.freeze({retainedLimit:64,recordLimit:4096})
});
export function createOfflineAdmissionGateway(){
 let state='idle',lab=null;
 const boundary=()=>Object.freeze({scope:'synthetic-fixture',state,productionAdmissionAvailable:false,transportConnected:false,runtimeConnected:false,nativeIsolationVerified:false,operationsEnabled:false,releaseAuthorized:false});
 function admit(wire){
  // Compare exact bounded primitive wire, never trust caller evidence or flags.
  if(state!=='idle'||typeof wire!=='string'||wire.length>MAX_ADMISSION_BYTES||wire!==FIXTURE_ADMISSION_WIRE)refuse();
  try{
   lab=createAuditedFixtureRegistry(limits.registry,limits.rate,limits.queue,limits.recovery,limits.audit);
   state='admitted';
   return Object.freeze({scope:'synthetic-fixture',lab,boundary:boundary()});
  }catch(error){state='closed';throw error;}
 }
 function status(){return Object.freeze({...boundary(),labState:lab?lab.status().state:null});}
 function inspect(){
  if(!lab)refuse();
  const report=lab.audit(),verification=verifyFixtureAudit(report);
  return Object.freeze({boundary:boundary(),report,verification});
 }
 function close(){
  if(state==='closed')return false;
  state='closed';
  if(lab&&!lab.audit().sealed)lab.close();
  return true;
 }
 return Object.freeze({admit,status,inspect,close});
}
