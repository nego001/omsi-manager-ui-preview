// F4.04A.8: bounded metadata-only audit of the offline fixture.
import {createHash} from 'node:crypto';
import {createRecoverableFixtureRegistry} from './fixture-recovery.mjs';
export const AUDIT_SCHEMA='negresco.ipc-audit-fixture.v1';
export const MAX_RETAINED_EVENTS=1024;
export const MAX_RECORDED_EVENTS=65536;
const ZERO='0'.repeat(64);
const refuse=()=>{throw Error('NEGRESCO_IPC_AUDIT_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const digestOk=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const actions=['open','prepare','enqueue','drain','cancel','revoke','advance','close'];
const outcomes=['ok','refused','empty','completed','no-change','internal-error'];
const states=['open','closed','clock-refused','internal-refused'];
function exact(v,keys){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}
 return out;
}
const hash=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const keys=['sequence','tick','action','outcome','session','ticket','active','pending','registryState','previous'];
function canonicalEvent(value){
 const e=exact(value,keys);
 if(!int(e.sequence,1,MAX_RECORDED_EVENTS)||!int(e.tick,0,Number.MAX_SAFE_INTEGER)||
 !actions.includes(e.action)||!outcomes.includes(e.outcome)||
 !(e.session===null||int(e.session,1,256))||!(e.ticket===null||int(e.ticket,1,8192))||
 !int(e.active,0,16)||!int(e.pending,0,128)||!states.includes(e.registryState)||!digestOk(e.previous))refuse();
 return e;
}
export function verifyFixtureAudit(report){
 const r=exact(report,['schema','scope','retainedLimit','recordLimit','total','dropped','anchor','head','sealed','events','operationsEnabled','runtimeConnected','nativeIsolationVerified']);
 if(r.schema!==AUDIT_SCHEMA||r.scope!=='synthetic-fixture'||!int(r.retainedLimit,1,MAX_RETAINED_EVENTS)||
 !int(r.recordLimit,r.retainedLimit,MAX_RECORDED_EVENTS)||!int(r.total,0,r.recordLimit)||
 r.dropped!==Math.max(0,r.total-r.retainedLimit)||r.sealed!==(r.total===r.recordLimit)||
 !digestOk(r.anchor)||!digestOk(r.head)||r.operationsEnabled!==false||r.runtimeConnected!==false||r.nativeIsolationVerified!==false||
 !Array.isArray(r.events)||r.events.length!==r.total-r.dropped||Reflect.ownKeys(r.events).length!==r.events.length+1)refuse();
 if(!r.dropped&&r.anchor!==ZERO)refuse();
 let previous=r.anchor,lastTick=0;
 for(let i=0;i<r.events.length;i++){
  const d=Object.getOwnPropertyDescriptor(r.events,String(i));
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  const entry=exact(d.value,[...keys,'digest']),{digest,...raw}=entry,e=canonicalEvent(raw);
  if(e.sequence!==r.dropped+i+1||e.previous!==previous||e.tick<lastTick||!digestOk(digest)||hash(e)!==digest)refuse();
  previous=digest;lastTick=e.tick;
 }
 if(previous!==r.head)refuse();
 return Object.freeze({schema:AUDIT_SCHEMA,verifiedRecords:r.events.length,total:r.total,dropped:r.dropped,head:r.head,cryptographicallyAuthenticated:false,operationsEnabled:false});
}
export function createAuditedFixtureRegistry(registryOptions,ratePolicy,queuePolicy,recoveryPolicy,auditPolicy){
 const p=exact(auditPolicy,['retainedLimit','recordLimit']);
 if(!int(p.retainedLimit,1,MAX_RETAINED_EVENTS)||!int(p.recordLimit,p.retainedLimit,MAX_RECORDED_EVENTS))refuse();
 const registry=createRecoverableFixtureRegistry(registryOptions,ratePolicy,queuePolicy,recoveryPolicy);
 const labels=new Map(),events=[];
 let total=0,anchor=ZERO,head=ZERO;
 function audit(){
  return Object.freeze({schema:AUDIT_SCHEMA,scope:'synthetic-fixture',retainedLimit:p.retainedLimit,recordLimit:p.recordLimit,total,dropped:total-events.length,anchor,head,sealed:total===p.recordLimit,events:Object.freeze([...events]),operationsEnabled:false,runtimeConnected:false,nativeIsolationVerified:false});
 }
 function record(action,outcome,id=null,ticket=null){
  const sequence=++total;
  if(sequence===p.recordLimit)registry.close();
  const s=registry.status();
  const e=canonicalEvent({sequence,tick:s.lastTick,action,outcome,session:labels.get(id)??null,ticket,active:s.active,pending:s.queue.pending,registryState:s.state,previous:head});
  const digest=hash(e);head=digest;
  events.push(Object.freeze({...e,digest}));
  if(events.length>p.retainedLimit)anchor=events.shift().digest;
 }
 function perform(action,fn,details=()=>({})){
  if(total>=p.recordLimit)refuse();
  let value;
  try{value=fn();}
  catch(error){
   const known=error instanceof Error&&/^NEGRESCO_IPC_(RECOVERY|QUEUE|RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED$/.test(error.message);
   if(!known)registry.close();
   record(action,known?'refused':'internal-error');throw error;
  }
  const d=details(value);
  record(action,d.outcome??'ok',d.id??null,d.ticket??null);
  return value;
 }
 function open(tick){
  const h=perform('open',()=>{
   const v=registry.open(tick);labels.set(v.sessionId,labels.size+1);return v;
  },v=>({id:v.sessionId}));
  return Object.freeze({sessionId:h.sessionId,prepare:wire=>perform('prepare',()=>h.prepare(wire),()=>({id:h.sessionId})),status:h.status});
 }
 function enqueue(input,tick){return perform('enqueue',()=>registry.enqueue(input,tick),v=>({id:v.sessionId,ticket:v.ticket}));}
 function drainOne(tick){return perform('drain',()=>registry.drainOne(tick),v=>v?{outcome:v.state,id:v.sessionId,ticket:v.ticket}:{outcome:'empty'});}
 function cancel(ticket,tick){return perform('cancel',()=>registry.cancel(ticket,tick),v=>({outcome:v?'ok':'no-change',ticket:v?ticket:null}));}
 function revoke(id,tick){return perform('revoke',()=>registry.revoke(id,tick),v=>({outcome:v?'ok':'no-change',id:v?id:null}));}
 function advance(tick){perform('advance',()=>registry.advance(tick));return status();}
 function close(){return perform('close',()=>registry.close(),v=>({outcome:v?'ok':'no-change'}));}
 function status(){return Object.freeze({...registry.status(),audit:Object.freeze({total,retained:events.length,dropped:total-events.length,sealed:total===p.recordLimit,head})});}
 return Object.freeze({open,enqueue,drainOne,cancel,revoke,advance,close,status,audit,sessionStatus:registry.sessionStatus});
}
