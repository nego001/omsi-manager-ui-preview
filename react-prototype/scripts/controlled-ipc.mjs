// F4.07A.5: disconnected synchronous adapter; no Electron transport or native authority.
import {createHash} from 'node:crypto';
import {createOperationalAdmissionController} from './operational-admission.mjs';
import {createOfflineAdmissionGateway,FIXTURE_ADMISSION_WIRE} from './negresco-ipc-lab/fixture-admission.mjs';
import {decodeFixtureRequest,verifyFixtureResponse} from './negresco-ipc-lab/fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './negresco-ipc-lab/fixture-session.mjs';
export const MAX_CONTROLLED_EXCHANGES=32;
const refuse=()=>{throw Error('NEGRESCO_CONTROLLED_IPC_REFUSED');};
const hash=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
export function createControlledOfflineIpc(){
 if(arguments.length!==0)refuse();
 const admission=createOperationalAdmissionController(),gateway=createOfflineAdmissionGateway();
 let state='open',accepted=0,rejected=0,tick=0;
 let lab,session;
 try{lab=gateway.admit(FIXTURE_ADMISSION_WIRE).lab;session=lab.open(0);}
 catch{gateway.close();admission.close();refuse();}
 const authority=()=>({productionAdmissionAvailable:false,transportConnected:false,runtimeConnected:false,
  nativeIsolationVerified:false,filesystemOpened:false,realReadsPerformed:false,releaseAuthorized:false,operationsEnabled:false});
 function status(){
  const s=lab.status(),a=admission.status();
  return Object.freeze({schema:'negresco.controlled-ipc-fixture.v1',scope:'synthetic-fixture',state,accepted,rejected,
   maxExchanges:MAX_CONTROLLED_EXCHANGES,logicalTick:tick,activeSessions:s.active,pending:s.queue.pending,
   admissionAttempts:a.attempts,invalidOperationalRequests:a.invalidRequests,...authority()});
 }
 function terminate(reason){
  if(state!=='open')return false;
  state=reason;
  try{gateway.close();}finally{admission.close();}
  session=null;
  return true;
 }
 function invalid(){
  if(rejected<Number.MAX_SAFE_INTEGER)rejected++;
  refuse();
 }
 function exchange(wire){
  if(state!=='open')refuse();
  let q;
  try{q=decodeFixtureRequest(wire);}catch{invalid();}
  // Internal logical time, never provided by renderer/message. A fresh rate window
  // per synchronous request; this is not a real-time rate limiting assertion.
  const sequence=accepted+1;
  try{
   tick+=10;
   const request=encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',
    sessionId:session.sessionId,sequence,requestWire:wire});
   const frame=session.prepare(request);
   const queued=lab.enqueue({sessionId:session.sessionId,frame,priority:'normal'},tick);
   const done=lab.drainOne(tick);
   if(!done||done.ticket!==queued.ticket||done.sessionId!==session.sessionId||done.state!=='completed'||
    done.operationsEnabled!==false||done.response?.operationsEnabled!==false||
    done.response.sessionId!==session.sessionId||done.response.sequence!==sequence)refuse();
   const verified=verifyFixtureResponse(wire,done.response.responseWire);
   if(verified.requestId!==q.requestId||verified.operationsEnabled!==false||verified.runtimeConnected!==false)refuse();
   const body={schema:'negresco.controlled-ipc-fixture.v1',scope:'synthetic-fixture',sequence,
    response:verified,responseWire:done.response.responseWire,fixtureAuthenticationChecked:true,
    osSenderIdentityVerified:false,...authority()};
   const receipt=Object.freeze({...body,receiptDigest:hash(body)});
   accepted++;
   if(accepted===MAX_CONTROLLED_EXCHANGES)terminate('exhausted');
   return receipt;
  }catch{
   terminate('refused');invalid();
  }
 }
 function requestOperational(wire){
  if(state!=='open')refuse();
  try{return admission.request(wire);}catch{invalid();}
 }
 function inspect(){
  const a=gateway.inspect();
  if(a.verification.cryptographicallyAuthenticated!==false||a.report.operationsEnabled!==false)refuse();
  // Only verified metadata; never expose the lab, session ID or authenticated frames.
  return Object.freeze({status:status(),audit:a.report,verification:a.verification,...authority()});
 }
 function close(){return terminate('closed');}
 return Object.freeze({exchange,requestOperational,status,inspect,close});
}
