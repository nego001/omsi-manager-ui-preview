// F2.08: single SQLite transaction for synthetic publication and completion.
// Disposable owned lab only; no raw SQL, external path, real content or authority.
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync,readdirSync,realpathSync,lstatSync,writeSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,basename,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createFixtureSnapshot,MODULES} from './snapshot.mjs';
const fail=()=>{throw Error('CORE_FIXTURE_PUBLICATION_REFUSED');};
const ROOT='0'.repeat(64),ID=/^[a-z][a-z0-9-]{0,47}$/,DIGEST=/^[a-f0-9]{64}$/;
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
function encode(input){
 const s=createFixtureSnapshot(input);
 if(s.status!=='probable'||s.gate!=='fixture-pass'||s.missingModules.length)fail();
 const payload=JSON.stringify({scope:s.scope,sourceDigest:s.sourceDigest,gate:s.gate,observations:s.observations});
 if(Buffer.byteLength(payload)>65536)fail();
 return {s,payload};
}
function decode(row){
 if(!row||typeof row.payload!=='string'||Buffer.byteLength(row.payload)>65536)fail();
 const {s,payload}=encode(JSON.parse(row.payload));
 if(s.snapshotId!==row.id||payload!==row.payload||
  (Object.hasOwn(row,'source_digest')&&row.source_digest!==s.sourceDigest))fail();return s;
}
const POLICY=/^[1-9][0-9]{0,5}\.[0-9]{1,6}\.[0-9]{1,6}$/;
const CACHE_TTL=60000,CACHE_MAX=16;
function policy(value){if(typeof value!=='string'||!POLICY.test(value))fail();return value;}
function cacheKey(snapshot,policyVersion){
 return hash({schema:1,sourceDigest:snapshot.sourceDigest,policyVersion,rules:snapshot.observations.map(x=>[x.moduleId,x.ruleVersion])});
}
// Controlled clock is restricted to this disposable fixture factory.
export function createFixturePersistentCacheLab(clock=Date.now){
 if(typeof clock!=='function')fail();
 return createPublication(mkdtempSync(join(tmpdir(),'negresco-publication-')),null,clock);
}
const PRIORITIES=Object.freeze(['high','normal','low']);
function taskSpec(value){
 const keys=['taskId','priority','expectedSnapshotId'];
 if(!value||Object.getPrototypeOf(value)!==Object.prototype||Reflect.ownKeys(value).length!==keys.length)fail();
 const spec={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(value,k);
  if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();spec[k]=d.value;}
 if(typeof spec.taskId!=='string'||!ID.test(spec.taskId)||!PRIORITIES.includes(spec.priority)||
  typeof spec.expectedSnapshotId!=='string'||!DIGEST.test(spec.expectedSnapshotId))fail();
 return spec;
}
function step(states,id,state,snapshotId,v){
 if(typeof id!=='string'||!ID.test(id))fail();
 const prior=states.get(id);
 if(!prior){if(state!=='queued'||states.size>=128)fail();}
 else if(prior==='queued'){if(!['running','cancelled','interrupted'].includes(state))fail();}
 else if(prior==='running'){if(!['completed','failed','cancelled','interrupted',...(v>=3?['cancelling']:[])].includes(state))fail();}
 else if(prior==='cancelling'&&v>=3){if(!['cancelled','interrupted'].includes(state))fail();}
 else fail();
 if(state==='completed'?(typeof snapshotId!=='string'||!DIGEST.test(snapshotId)):snapshotId!==null)fail();
 states.set(id,state);
}
export function createFixturePublicationLab(){
 return createPublication(mkdtempSync(join(tmpdir(),'negresco-publication-')));
}
// Private constructor: ordinary callers still cannot supply paths or hooks.
function createPublication(dir,crashPoint=null,clock=Date.now){
 let db=null,disposed=false,claims=new WeakSet();
 function checkpoint(point){
  if(point!==crashPoint)return;
  // Child-only test seam. The coordinator terminates this exact subprocess;
  // no exception, close, rollback handler or graceful shutdown runs.
  writeSync(1,'NEGRESCO_CRASH_POINT '+point+'\n');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,60000);
  process.exit(90); // Timeout is a refused trial, not a crash.
 }
 function need(){if(!db||disposed)fail();return db;}
 function atomic(fn){
  const d=need();d.exec('BEGIN IMMEDIATE');
  try{const result=fn();d.exec('COMMIT');return result;}
  catch{try{d.exec('ROLLBACK');}catch{}fail();}
 }
 function version(){return need().prepare('PRAGMA user_version').get().user_version;}
 function read(){
  const d=need(),v=version();if(![1,2,3,4].includes(v))fail();
  const rows=d.prepare(v===1?'SELECT id,payload FROM snapshots ORDER BY id LIMIT 129':'SELECT id,payload,source_digest FROM snapshots ORDER BY id LIMIT 129').all();
  const eventCap=v>=3?512:384;
  const events=d.prepare('SELECT seq,task_id,state,snapshot_id,previous_hash,event_hash FROM events ORDER BY seq LIMIT ?').all(eventCap+1);
  if(rows.length>128||events.length>eventCap)fail();
  const snapshots=new Map(rows.map(r=>[r.id,decode(r)])),states=new Map(),published=new Set();let previous=ROOT;
  for(let i=0;i<events.length;i++){
   const r=events[i],body={sequence:i+1,taskId:r.task_id,state:r.state,snapshotId:r.snapshot_id,previousHash:previous};
   if(r.seq!==i+1||r.previous_hash!==previous||r.event_hash!==hash(body))fail();
   step(states,r.task_id,r.state,r.snapshot_id,v);
   if(r.snapshot_id!==null){if(!snapshots.has(r.snapshot_id))fail();published.add(r.snapshot_id);}
   previous=r.event_hash;
  }
  if(published.size!==snapshots.size)fail();
  const specs=new Map();
  if(v>=3){
   const boundary=d.prepare('SELECT legacy_events FROM queue_boundary WHERE id=1').get()?.legacy_events;
   if(!Number.isSafeInteger(boundary)||boundary<0||boundary>events.length)fail();
   const queued=new Map(events.filter(e=>e.state==='queued').map(e=>[e.task_id,e.seq]));
   const rows=d.prepare('SELECT task_id,priority,expected_snapshot_id,queued_seq,spec_hash FROM task_specs ORDER BY queued_seq LIMIT 129').all();
   if(rows.length>128)fail();
   for(const r of rows){
    const spec=taskSpec({taskId:r.task_id,priority:r.priority,expectedSnapshotId:r.expected_snapshot_id});
    if(queued.get(spec.taskId)!==r.queued_seq||r.queued_seq<=boundary||
     r.spec_hash!==hash({...spec,queuedSequence:r.queued_seq}))fail();
    const completed=events.find(e=>e.task_id===spec.taskId&&e.state==='completed');
    if(completed&&completed.snapshot_id!==spec.expectedSnapshotId)fail();
    specs.set(spec.taskId,Object.freeze({...spec,queuedSequence:r.queued_seq}));
   }
   for(const [id,seq] of queued)if(seq>boundary&&!specs.has(id))fail();
  }
  return {snapshots,states,events,previous,specs};
 }
 function append(h,id,state,snapshotId=null){
  const v=version();if(h.events.length>=(v>=3?512:384))fail();step(h.states,id,state,snapshotId,v);
  const body={sequence:h.events.length+1,taskId:id,state,snapshotId,previousHash:h.previous};
  const eventHash=hash(body);
  need().prepare('INSERT INTO events(seq,task_id,state,snapshot_id,previous_hash,event_hash) VALUES(?,?,?,?,?,?)')
   .run(body.sequence,id,state,snapshotId,h.previous,eventHash);
  h.events.push(body);h.previous=eventHash;
 }
 function close(){if(!db)return false;db.close();db=null;claims=new WeakSet();return true;}
 function open(target=1){
  if(disposed||db||![1,2,3,4].includes(target))fail();
  try{
   db=new DatabaseSync(join(dir,'publication.sqlite'));
   db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL;');
   const v=db.prepare('PRAGMA user_version').get().user_version;
   if(v===0)atomic(()=>db.exec("CREATE TABLE snapshots(id TEXT PRIMARY KEY NOT NULL,payload TEXT NOT NULL CHECK(length(payload)<=65536)) STRICT; CREATE TABLE events(seq INTEGER PRIMARY KEY,task_id TEXT NOT NULL,state TEXT NOT NULL,snapshot_id TEXT REFERENCES snapshots(id),previous_hash TEXT NOT NULL,event_hash TEXT NOT NULL,CHECK((state='completed' AND snapshot_id IS NOT NULL) OR (state<>'completed' AND snapshot_id IS NULL))) STRICT; PRAGMA user_version=1;"));
   else if(![1,2,3,4].includes(v)||v>target)fail();
   const check=db.prepare('PRAGMA quick_check').all();if(check.length!==1||check[0].quick_check!=='ok')fail();
   if(db.prepare('PRAGMA foreign_key_check').all().length)fail();
   if(version()===1&&target>=2){
    atomic(()=>{
     const h=read();
     db.exec("ALTER TABLE snapshots ADD COLUMN source_digest TEXT NOT NULL DEFAULT '';");
     checkpoint('migration-after-column');
     const update=db.prepare('UPDATE snapshots SET source_digest=? WHERE id=?');
     for(const snapshot of h.snapshots.values()){
      if(update.run(snapshot.sourceDigest,snapshot.snapshotId).changes!==1)fail();
     }
     db.exec('CREATE INDEX snapshots_by_source ON snapshots(source_digest,id); PRAGMA user_version=2;');
     const migrated=read();
     if(JSON.stringify([...migrated.snapshots])!==JSON.stringify([...h.snapshots])||
      migrated.previous!==h.previous||JSON.stringify(migrated.events)!==JSON.stringify(h.events))fail();
     checkpoint('migration-before-commit');
    });
    checkpoint('migration-after-commit');
   }
   if(version()===2&&target>=3){
    atomic(()=>{
     const h=read();
     db.exec("CREATE TABLE queue_boundary(id INTEGER PRIMARY KEY CHECK(id=1),legacy_events INTEGER NOT NULL CHECK(legacy_events BETWEEN 0 AND 384)) STRICT; CREATE TABLE task_specs(task_id TEXT PRIMARY KEY NOT NULL,priority TEXT NOT NULL CHECK(priority IN ('high','normal','low')),expected_snapshot_id TEXT NOT NULL,queued_seq INTEGER NOT NULL UNIQUE REFERENCES events(seq),spec_hash TEXT NOT NULL) STRICT; CREATE INDEX task_specs_priority ON task_specs(priority,queued_seq);");
     db.prepare('INSERT INTO queue_boundary(id,legacy_events) VALUES(1,?)').run(h.events.length);
     db.exec('PRAGMA user_version=3');
     const migrated=read();
     if(migrated.previous!==h.previous||JSON.stringify(migrated.events)!==JSON.stringify(h.events)||migrated.specs.size)fail();
    });
   }
   if(version()===3&&target===4){
    atomic(()=>{
     const h=read();
     db.exec("CREATE TABLE cache_policy(task_id TEXT PRIMARY KEY REFERENCES task_specs(task_id),policy_version TEXT NOT NULL) STRICT; CREATE TABLE cache_control(id INTEGER PRIMARY KEY CHECK(id=1),last_clock INTEGER NOT NULL CHECK(last_clock>=0),serial INTEGER NOT NULL CHECK(serial>=0),disabled TEXT NOT NULL CHECK(disabled IN ('','clock-invalid','conflict'))) STRICT; INSERT INTO cache_control VALUES(1,0,0,''); CREATE TABLE cache_entries(key TEXT PRIMARY KEY,task_id TEXT NOT NULL REFERENCES cache_policy(task_id),snapshot_id TEXT NOT NULL REFERENCES snapshots(id),source_digest TEXT NOT NULL,created INTEGER NOT NULL,last_use INTEGER NOT NULL UNIQUE) STRICT; PRAGMA user_version=4;");
     const migrated=read();
     if(migrated.previous!==h.previous||JSON.stringify(migrated.events)!==JSON.stringify(h.events))fail();
    });
   }
   if(version()!==target)fail();
   const recovered=atomic(()=>{const h=read(),ids=[];for(const [id,state] of h.states)if(['queued','running','cancelling'].includes(state)){append(h,id,'interrupted');ids.push(id);}return ids;});
   return Object.freeze({recovered:Object.freeze(recovered),automaticReplay:false,operationsEnabled:false});
  }catch{try{close();}catch{}fail();}
 }
 function transition(id,state){
  if(!['queued','running','failed','cancelled'].includes(state))fail();
  atomic(()=>{
   const h=read();
   if(version()>=3&&(!h.specs.has(id)||!((state==='failed'&&h.states.get(id)==='running')||(state==='cancelled'&&h.states.get(id)==='queued'))))fail();
   append(h,id,state);
  });
  if(id==='target')checkpoint(state);
 }
 function complete(id,input,fault='none'){
  if(!['none','after-snapshot-insert','after-completion-event'].includes(fault))fail();
  const result=atomic(()=>{
   const h=read(),{s,payload}=encode(input);if(h.states.get(id)!=='running')fail();
   if(version()>=3&&h.specs.get(id)?.expectedSnapshotId!==s.snapshotId)fail();
   if(!h.snapshots.has(s.snapshotId)){
    if(version()===1)need().prepare('INSERT INTO snapshots(id,payload) VALUES(?,?)').run(s.snapshotId,payload);
    else need().prepare('INSERT INTO snapshots(id,payload,source_digest) VALUES(?,?,?)').run(s.snapshotId,payload,s.sourceDigest);
   }
   else if(JSON.stringify(h.snapshots.get(s.snapshotId))!==JSON.stringify(s))fail();
   if(id==='target')checkpoint('after-snapshot-insert');
   if(fault==='after-snapshot-insert')fail();
   append(h,id,'completed',s.snapshotId);
   if(id==='target')checkpoint('after-completion-event');
   if(fault==='after-completion-event')fail();
   return s;
  });
  if(id==='target'){checkpoint('after-commit');if(version()===4)checkpoint('cache-after-publication');}
  return result;
 }
 function select(id){if(typeof id!=='string'||!DIGEST.test(id))fail();return read().snapshots.get(id)??null;}
 function findBySource(source){
  if(typeof source!=='string'||!DIGEST.test(source)||version()<2)fail();
  const h=read();
  const rows=need().prepare('SELECT id,payload,source_digest FROM snapshots WHERE source_digest=? ORDER BY id LIMIT 129').all(source).map(decode);
  const expected=[...h.snapshots.values()].filter(x=>x.sourceDigest===source);
  if(JSON.stringify(rows)!==JSON.stringify(expected))fail();
  return Object.freeze(rows);
 }
 function enqueue(spec,policyVersion=null){
  const x=taskSpec(spec);if(version()<3)fail();
  if(policyVersion!==null){if(version()!==4)fail();policy(policyVersion);}
  const result=atomic(()=>{
   const h=read();
   if(h.states.has(x.taskId))fail();
   append(h,x.taskId,'queued');
   if(x.taskId==='target')checkpoint('queue-after-event');
   const queuedSequence=h.events.length;
   need().prepare('INSERT INTO task_specs(task_id,priority,expected_snapshot_id,queued_seq,spec_hash) VALUES(?,?,?,?,?)')
    .run(x.taskId,x.priority,x.expectedSnapshotId,queuedSequence,hash({...x,queuedSequence}));
   if(policyVersion!==null)need().prepare('INSERT INTO cache_policy(task_id,policy_version) VALUES(?,?)').run(x.taskId,policyVersion);
   if(x.taskId==='target')checkpoint('queue-after-spec');
   return Object.freeze({...x,queuedSequence,state:'queued'});
  });
  if(x.taskId==='target')checkpoint('queue-after-commit');
  return result;
 }
 function claimNext(){
  if(version()<3)fail();
  const result=atomic(()=>{
   const h=read();
   // Single active task until multi-worker resource reservations are qualified.
   if([...h.states.values()].some(x=>x==='running'||x==='cancelling'))return null;
   const next=[...h.specs.values()].filter(x=>h.states.get(x.taskId)==='queued')
    .sort((a,b)=>PRIORITIES.indexOf(a.priority)-PRIORITIES.indexOf(b.priority)||a.queuedSequence-b.queuedSequence)[0];
   if(!next)return null;
   append(h,next.taskId,'running');
   if(next.taskId==='target')checkpoint('claim-before-commit');
   return Object.freeze({...next,state:'running'});
  });
  if(result?.taskId==='target')checkpoint('claim-after-commit');
  if(result)claims.add(result);
  return result;
 }
 function requestCancel(id){
  if(version()<3||typeof id!=='string'||!ID.test(id))fail();
  const result=atomic(()=>{
   const h=read(),state=h.states.get(id);
   if(!h.specs.has(id)||!['queued','running'].includes(state))return false;
   const next=state==='queued'?'cancelled':'cancelling';
   append(h,id,next);
   if(id==='target')checkpoint('cancel-request-before-commit');
   return next;
  });
  if(id==='target'&&result)checkpoint('cancel-request-after-commit');
  return result;
 }
 // This is an in-process lab acknowledgement, not proof of OS worker death.
 // Exact claim object, invalidated on close; no caller-supplied token can match.
 function confirmCancellation(claim){
  if(version()<3||!claim||!claims.has(claim))fail();
  const id=claim.taskId;
  atomic(()=>{
   const h=read();
   if(h.states.get(id)!=='cancelling'||!h.specs.has(id))fail();
   append(h,id,'cancelled');
   if(id==='target')checkpoint('cancel-confirm-before-commit');
  });
  if(id==='target')checkpoint('cancel-confirm-after-commit');
  claims.delete(claim);return true;
 }
 function cacheState(){
  if(version()!==4)fail();
  const d=need(),h=read();
  const control=d.prepare('SELECT last_clock,serial,disabled FROM cache_control WHERE id=1').get();
  if(!control||!Number.isSafeInteger(control.last_clock)||control.last_clock<0||
    !Number.isSafeInteger(control.serial)||control.serial<0||!['','clock-invalid','conflict'].includes(control.disabled))fail();
  const policies=new Map();
  for(const r of d.prepare('SELECT task_id,policy_version FROM cache_policy LIMIT 129').all()){
   if(!h.specs.has(r.task_id)||policies.size>=128)fail();
   policies.set(r.task_id,policy(r.policy_version));
  }
  const entries=d.prepare('SELECT key,task_id,snapshot_id,source_digest,created,last_use FROM cache_entries ORDER BY last_use LIMIT 17').all();
  if(entries.length>CACHE_MAX||(control.disabled&&entries.length))fail();
  for(const e of entries){
   const snapshot=h.snapshots.get(e.snapshot_id),p=policies.get(e.task_id);
   if(!snapshot||!p||h.states.get(e.task_id)!=='completed'||
    !h.events.some(x=>x.task_id===e.task_id&&x.state==='completed'&&x.snapshot_id===e.snapshot_id)||
    e.key!==cacheKey(snapshot,p)||e.source_digest!==snapshot.sourceDigest||
    !Number.isSafeInteger(e.created)||e.created<0||e.created>control.last_clock||
    !Number.isSafeInteger(e.last_use)||e.last_use<1||e.last_use>control.serial)fail();
  }
  return {h,control,policies,entries};
 }
 function disableCache(reason){
  need().exec('DELETE FROM cache_entries');
  need().prepare('UPDATE cache_control SET disabled=? WHERE id=1').run(reason);
 }
 function refreshCache(){
  const state=cacheState();
  if(state.control.disabled)return null;
  const now=clock();
  if(!Number.isSafeInteger(now)||now<state.control.last_clock||now<0){
   disableCache('clock-invalid');return null;
  }
  need().prepare('UPDATE cache_control SET last_clock=? WHERE id=1').run(now);
  need().prepare('DELETE FROM cache_entries WHERE created<=?').run(now-CACHE_TTL);
  return {...cacheState(),now};
 }
 function touchCache(key){
  const d=need(),serial=d.prepare('SELECT serial FROM cache_control WHERE id=1').get().serial+1;
  if(!Number.isSafeInteger(serial))fail();
  d.prepare('UPDATE cache_control SET serial=? WHERE id=1').run(serial);
  if(key)d.prepare('UPDATE cache_entries SET last_use=? WHERE key=?').run(serial,key);
  return serial;
 }
 function cachePublish(taskId){
  if(typeof taskId!=='string'||!ID.test(taskId)||version()!==4)fail();
  const result=atomic(()=>{
   const initial=cacheState();
   const p=initial.policies.get(taskId);
   const e=initial.h.events.find(x=>x.task_id===taskId&&x.state==='completed');
   if(!p||!e||initial.h.states.get(taskId)!=='completed')fail();
   const state=refreshCache();if(!state)return 'disabled';
   const snapshot=state.h.snapshots.get(e.snapshot_id),key=cacheKey(snapshot,p);
   const existing=state.entries.find(x=>x.key===key);
   if(existing){
    if(existing.snapshot_id!==snapshot.snapshotId){disableCache('conflict');if(taskId==='target')checkpoint('cache-conflict-before-commit');return 'conflict';}
    touchCache(key);return 'unchanged';
   }
   if(state.entries.length>=CACHE_MAX)need().prepare('DELETE FROM cache_entries WHERE key=?').run(state.entries[0].key);
   const serial=touchCache(null);
   need().prepare('INSERT INTO cache_entries(key,task_id,snapshot_id,source_digest,created,last_use) VALUES(?,?,?,?,?,?)')
    .run(key,taskId,snapshot.snapshotId,snapshot.sourceDigest,state.now,serial);
   if(taskId==='target')checkpoint('cache-insert-before-commit');
   return 'stored';
  });
  if(taskId==='target'&&result==='stored')checkpoint('cache-insert-after-commit');
  if(taskId==='target'&&result==='conflict')checkpoint('cache-conflict-after-commit');
  return result;
 }
 function cacheLookup(policyVersion,input){
  policy(policyVersion);if(version()!==4)fail();
  const expected=createFixtureSnapshot(input);
  return atomic(()=>{
   const state=refreshCache();if(!state)return null;
   if(expected.status!=='probable'||expected.gate!=='fixture-pass'||expected.missingModules.length){
    need().prepare('DELETE FROM cache_entries WHERE source_digest=?').run(expected.sourceDigest);return null;
   }
   const key=cacheKey(expected,policyVersion),e=state.entries.find(x=>x.key===key);
   if(!e)return null;
   if(e.snapshot_id!==expected.snapshotId){disableCache('conflict');return null;}
   touchCache(key);return state.h.snapshots.get(e.snapshot_id);
  });
 }
 function cacheInvalidateSource(source){
  if(typeof source!=='string'||!DIGEST.test(source)||version()!==4)fail();
  return atomic(()=>{if(!refreshCache())return 0;
   return need().prepare('DELETE FROM cache_entries WHERE source_digest=?').run(source).changes;});
 }
 function cacheStatus(){
  return atomic(()=>{
   refreshCache();const {control,entries}=cacheState();
   return Object.freeze({scope:'synthetic-fixture',state:control.disabled?'disabled':'active',
    reason:control.disabled||null,entries:entries.length,maxEntries:CACHE_MAX,ttlMs:CACHE_TTL,
    storesSnapshotReferencesOnly:true,productionIntegrated:false,operationsEnabled:false});
  });
 }
 function queueStatus(){
  if(version()<3)fail();
  const h=read();
  return Object.freeze({scope:'synthetic-fixture',schemaVersion:3,
   tasks:Object.freeze([...h.states].map(([taskId,state])=>Object.freeze({
    taskId,state,spec:h.specs.get(taskId)??null,legacyMetadataUnknown:!h.specs.has(taskId)}))),
   automaticReplay:false,productionIntegrated:false,operationsEnabled:false});
 }
 function status(){
  const h=read();
  return Object.freeze({database:Object.freeze({scope:'synthetic-fixture',schemaVersion:version(),snapshotCount:h.snapshots.size,persistentFixtureStorage:true,operationsEnabled:false,productionDatabase:false}),
   journal:Object.freeze({scope:'synthetic-fixture',schemaVersion:1,events:h.events.length,chainHead:h.previous,
    tasks:Object.freeze([...h.states].map(([taskId,state])=>Object.freeze({taskId,state}))),
    publications:Object.freeze(h.events.filter(e=>e.state==='completed').map(e=>Object.freeze({taskId:e.task_id,snapshotId:e.snapshot_id}))),
    operationsEnabled:false,automaticReplay:false,productionJournal:false})});
 }
 function dispose(){if(disposed)return false;close();rmSync(dir,{recursive:true,force:true});disposed=true;return true;}
 return Object.freeze({open,close,transition,complete,select,findBySource,enqueue,claimNext,requestCancel,confirmCancellation,cachePublish,cacheLookup,cacheInvalidateSource,cacheStatus,queueStatus,status,dispose});
}

const cacheCrashPoints=Object.freeze(['cache-insert-before-commit','cache-insert-after-commit','cache-conflict-before-commit','cache-conflict-after-commit','cache-after-publication']);
const cancelCrashPoints=Object.freeze(['cancel-request-before-commit','cancel-request-after-commit','cancel-confirm-before-commit','cancel-confirm-after-commit']);
const queueCrashPoints=Object.freeze(['queue-after-event','queue-after-spec','queue-after-commit','claim-before-commit','claim-after-commit']);
const migrationPoints=Object.freeze(['migration-after-column','migration-before-commit','migration-after-commit']);
const crashPoints=Object.freeze(['queued','running','after-snapshot-insert','after-completion-event','after-commit']);
function crashFixture(letter){
 const sourceDigest=letter.repeat(64);
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
  observations:MODULES.map(moduleId=>({moduleId,sourceDigest,ruleVersion:'1.0.0',
   state:'complete',evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))};
}
const self=fileURLToPath(import.meta.url);
function crashWorker(point){
 if(![...crashPoints,...migrationPoints,...queueCrashPoints,...cancelCrashPoints,...cacheCrashPoints].includes(point)||process.env.NEGRESCO_PUBLICATION_CRASH_WORKER!=='1')fail();
 const dir=process.cwd(),root=realpathSync(tmpdir());
 if(dirname(realpathSync(dir))!==root||!/^negresco-publication-crash-[A-Za-z0-9]+$/.test(basename(dir))||
  !lstatSync(dir).isDirectory()||readdirSync(dir).length!==0)fail();
 const p=createPublication(dir,point,cacheCrashPoints.includes(point)?()=>100:Date.now);
 p.open();p.transition('seed','queued');p.transition('seed','running');p.complete('seed',crashFixture('a'));
 if(cacheCrashPoints.includes(point)){
  p.close();p.open(4);
  const publish=(taskId,input)=>{
   p.enqueue({taskId,priority:'normal',expectedSnapshotId:createFixtureSnapshot(input).snapshotId},'1.0.0');
   if(p.claimNext()?.taskId!==taskId)fail();p.complete(taskId,input);
  };
  publish('cached-seed',crashFixture('a'));p.cachePublish('cached-seed');
  publish('target',cacheCrashInput(point));
  p.cachePublish('target');
 }else if(cancelCrashPoints.includes(point)){
  p.close();p.open(3);
  p.enqueue({taskId:'target',priority:'high',expectedSnapshotId:createFixtureSnapshot(crashFixture('b')).snapshotId});
  const claim=p.claimNext();p.requestCancel('target');p.confirmCancellation(claim);
 }else if(queueCrashPoints.includes(point)){
  p.close();p.open(3);
  p.enqueue({taskId:'target',priority:'high',expectedSnapshotId:createFixtureSnapshot(crashFixture('b')).snapshotId});
  p.claimNext();
 }else if(migrationPoints.includes(point)){
  p.transition('target','queued');p.close();p.open(2);
 }else{
  p.transition('target','queued');p.transition('target','running');p.complete('target',crashFixture('b'));
 }
 fail(); // All valid trials must stop at the checkpoint.
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(self)){
 if(process.argv.length!==4||process.argv[2]!=='--fixture-crash-worker')fail();
 crashWorker(process.argv[3]);
}

// Fixed data, fixed crash points, exclusive disposable directory. No caller path,
// raw SQL, real game content or arbitrary child command is accepted.
export async function runFixturePublicationCrashTrial(point){
 if(!crashPoints.includes(point))fail();
 const dir=mkdtempSync(join(realpathSync(tmpdir()),'negresco-publication-crash-'));
 let p;
 try{
  await killAtCheckpoint(dir,point);
  p=createPublication(dir);
  const recovered=p.open();
  const seed=createFixtureSnapshot(crashFixture('a')),target=createFixtureSnapshot(crashFixture('b'));
  const status=p.status(),committed=point==='after-commit';
  if(JSON.stringify(p.select(seed.snapshotId))!==JSON.stringify(seed))fail();
  if(committed?JSON.stringify(p.select(target.snapshotId))!==JSON.stringify(target):p.select(target.snapshotId)!==null)fail();
  const expectedPublications=[{taskId:'seed',snapshotId:seed.snapshotId},
   ...(committed?[{taskId:'target',snapshotId:target.snapshotId}]:[])];
  if(JSON.stringify(status.journal.publications)!==JSON.stringify(expectedPublications)||
     JSON.stringify(recovered.recovered)!==JSON.stringify(committed?[]:['target'])||
     status.database.snapshotCount!==(committed?2:1)||
     status.journal.tasks.find(x=>x.taskId==='target')?.state!==(committed?'completed':'interrupted'))fail();
  p.close();const second=p.open();
  if(second.recovered.length!==0||JSON.stringify(p.status())!==JSON.stringify(status))fail();
  return Object.freeze({point,abruptChildDeathObserved:true,seedPreserved:true,
   targetCommitted:committed,targetState:committed?'completed':'interrupted',
   snapshotCount:status.database.snapshotCount,publicationCount:status.journal.publications.length,
   recoveryIdempotent:true,automaticReplay:false,powerLossCertified:false,
   productionIntegrated:false,operationsEnabled:false});
 }finally{
  if(p)p.dispose();else rmSync(dir,{recursive:true,force:true});
 }
}

function killAtCheckpoint(dir,point){
 return new Promise((resolveTrial,reject)=>{
   let reached=false,killed=false,output='',settled=false;
   const finish=(error,value)=>{
    if(settled)return;settled=true;clearTimeout(timer);
    error?reject(error):resolveTrial(value);
   };
   const child=spawn(process.execPath,[self,'--fixture-crash-worker',point],{
    cwd:dir,env:{...process.env,NODE_OPTIONS:'',NEGRESCO_PUBLICATION_CRASH_WORKER:'1'},
    stdio:['ignore','pipe','ignore'],windowsHide:true
   });
   const timer=setTimeout(()=>{child.kill('SIGKILL');},15000);
   child.stdout.on('data',chunk=>{
    output+=chunk.toString('utf8');
    if(output.length>256){child.kill('SIGKILL');return;}
    if(output==='NEGRESCO_CRASH_POINT '+point+'\n'&&!reached){
     reached=true;killed=child.kill('SIGKILL');
    }
   });
   child.once('error',()=>finish(Error('CORE_FIXTURE_CRASH_WORKER_REFUSED')));
   child.once('close',(code,signal)=>{
    // Node emulates SIGKILL on Windows; require the reported signal, not
    // merely a nonzero exit or a claimed checkpoint.
    if(!reached||!killed||signal!=='SIGKILL'||code!==null||
      output!=='NEGRESCO_CRASH_POINT '+point+'\n')
     return finish(Error('CORE_FIXTURE_CRASH_NOT_OBSERVED'));
    finish(null,true);
   });
  });
}

export async function runFixturePublicationMigrationCrashTrial(point){
 if(!migrationPoints.includes(point))fail();
 const dir=mkdtempSync(join(realpathSync(tmpdir()),'negresco-publication-crash-'));
 let p,inspect;
 try{
  await killAtCheckpoint(dir,point);
  // Read actual rolled-back/committed schema before invoking recovery or migration.
  inspect=new DatabaseSync(join(dir,'publication.sqlite'));
  const version=inspect.prepare('PRAGMA user_version').get().user_version;
  const columns=inspect.prepare('PRAGMA table_info(snapshots)').all().map(x=>x.name);
  const index=inspect.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE type='index' AND name='snapshots_by_source'").get().n;
  const committed=point==='migration-after-commit';
  if(version!==(committed?2:1)||index!==(committed?1:0)||
    JSON.stringify(columns)!==JSON.stringify(committed?['id','payload','source_digest']:['id','payload']))fail();
  inspect.close();inspect=null;
  p=createPublication(dir);const recovery=p.open(2);
  const seed=createFixtureSnapshot(crashFixture('a'));
  const status=p.status();
  if(JSON.stringify(recovery.recovered)!==JSON.stringify(['target'])||
    status.database.schemaVersion!==2||status.database.snapshotCount!==1||
    JSON.stringify(p.findBySource(seed.sourceDigest))!==JSON.stringify([seed])||
    JSON.stringify(status.journal.publications)!==JSON.stringify([{taskId:'seed',snapshotId:seed.snapshotId}])||
    status.journal.tasks.find(x=>x.taskId==='target')?.state!=='interrupted')fail();
  p.close();if(p.open(2).recovered.length||JSON.stringify(p.status())!==JSON.stringify(status))fail();
  return Object.freeze({point,abruptChildDeathObserved:true,schemaAfterDeath:version,
   schemaAfterRecovery:2,seedPreserved:true,historyPreserved:true,interruptedTaskRecovered:true,
   recoveryIdempotent:true,automaticReplay:false,powerLossCertified:false,productionIntegrated:false,operationsEnabled:false});
 }finally{inspect?.close();if(p)p.dispose();else rmSync(dir,{recursive:true,force:true});}
}

export async function runFixtureQueueCrashTrial(point){
 if(!queueCrashPoints.includes(point))fail();
 const dir=mkdtempSync(join(realpathSync(tmpdir()),'negresco-publication-crash-'));
 let p,inspect;
 try{
  await killAtCheckpoint(dir,point);
  const admitted=!['queue-after-event','queue-after-spec'].includes(point);
  const beforeRecovery=!admitted?'absent':point==='claim-after-commit'?'running':'queued';
  const expected=createFixtureSnapshot(crashFixture('b')).snapshotId;
  // Inspect actual persisted rows before open() adds interrupted events.
  inspect=new DatabaseSync(join(dir,'publication.sqlite'));
  if(inspect.prepare('PRAGMA user_version').get().user_version!==3)fail();
  const events=inspect.prepare("SELECT state FROM events WHERE task_id='target' ORDER BY seq").all().map(r=>r.state);
  const specs=inspect.prepare("SELECT priority,expected_snapshot_id,queued_seq FROM task_specs WHERE task_id='target'").all();
  if(JSON.stringify(events)!==JSON.stringify(!admitted?[]:beforeRecovery==='running'?['queued','running']:['queued'])||
   specs.length!==(admitted?1:0)||
   (admitted&&(specs[0].priority!=='high'||specs[0].expected_snapshot_id!==expected||specs[0].queued_seq!==4)))fail();
  inspect.close();inspect=null;
  p=createPublication(dir);const recovery=p.open(3);
  const seed=createFixtureSnapshot(crashFixture('a'));
  const status=p.status(),queue=p.queueStatus();
  if(JSON.stringify(recovery.recovered)!==JSON.stringify(admitted?['target']:[])||
   JSON.stringify(p.select(seed.snapshotId))!==JSON.stringify(seed)||
   p.select(expected)!==null||status.database.snapshotCount!==1||
   JSON.stringify(status.journal.publications)!==JSON.stringify([{taskId:'seed',snapshotId:seed.snapshotId}])||
   p.claimNext()!==null||queue.tasks.length!==(admitted?2:1)||
   (admitted&&(queue.tasks[1].state!=='interrupted'||queue.tasks[1].spec.expectedSnapshotId!==expected)))fail();
  p.close();if(p.open(3).recovered.length||JSON.stringify(p.status())!==JSON.stringify(status)||JSON.stringify(p.queueStatus())!==JSON.stringify(queue))fail();
  return Object.freeze({point,abruptChildDeathObserved:true,beforeRecovery,admissionPersisted:admitted,
   afterRecovery:admitted?'interrupted':'absent',seedPreserved:true,orphanPublication:false,
   recoveryIdempotent:true,automaticReplay:false,productionIntegrated:false,operationsEnabled:false});
 }finally{inspect?.close();if(p)p.dispose();else rmSync(dir,{recursive:true,force:true});}
}

export async function runFixtureCancellationCrashTrial(point){
 if(!cancelCrashPoints.includes(point))fail();
 const dir=mkdtempSync(join(realpathSync(tmpdir()),'negresco-publication-crash-'));
 let p,inspect;
 try{
  await killAtCheckpoint(dir,point);
  const beforeRecovery=point==='cancel-request-before-commit'?'running':
   point==='cancel-confirm-after-commit'?'cancelled':'cancelling';
  const expected=['queued','running',...(beforeRecovery==='running'?[]:['cancelling']),...(beforeRecovery==='cancelled'?['cancelled']:[])];
  inspect=new DatabaseSync(join(dir,'publication.sqlite'));
  const states=inspect.prepare("SELECT state FROM events WHERE task_id='target' ORDER BY seq").all().map(x=>x.state);
  if(JSON.stringify(states)!==JSON.stringify(expected))fail();
  inspect.close();inspect=null;
  p=createPublication(dir);const recovery=p.open(3);
  const status=p.status(),queue=p.queueStatus(),terminal=beforeRecovery==='cancelled'?'cancelled':'interrupted';
  const seed=createFixtureSnapshot(crashFixture('a')),target=createFixtureSnapshot(crashFixture('b'));
  if(JSON.stringify(recovery.recovered)!==JSON.stringify(terminal==='cancelled'?[]:['target'])||
   queue.tasks.length!==2||queue.tasks[1].state!==terminal||queue.tasks[1].spec.expectedSnapshotId!==target.snapshotId||
   JSON.stringify(p.select(seed.snapshotId))!==JSON.stringify(seed)||p.select(target.snapshotId)!==null||
   status.database.snapshotCount!==1||status.journal.publications.length!==1||p.claimNext()!==null)fail();
  p.close();if(p.open(3).recovered.length||JSON.stringify(p.status())!==JSON.stringify(status))fail();
  return Object.freeze({point,abruptChildDeathObserved:true,beforeRecovery,afterRecovery:terminal,
   seedPreserved:true,latePublicationAbsent:true,recoveryIdempotent:true,automaticReplay:false,
   productionIntegrated:false,operationsEnabled:false});
 }finally{inspect?.close();if(p)p.dispose();else rmSync(dir,{recursive:true,force:true});}
}

function cacheCrashInput(point){
 const conflict=point.startsWith('cache-conflict-'),input=crashFixture(conflict?'a':'b');
 if(conflict)input.observations.find(x=>x.moduleId==='definitions').evidence[0].game='ats';
 return input;
}
export async function runFixtureCacheCrashTrial(point){
 if(!cacheCrashPoints.includes(point))fail();
 const dir=mkdtempSync(join(realpathSync(tmpdir()),'negresco-publication-crash-'));
 let p,inspect;
 try{
  await killAtCheckpoint(dir,point);
  const seed=createFixtureSnapshot(crashFixture('a')),input=cacheCrashInput(point),target=createFixtureSnapshot(input);
  const inserted=point==='cache-insert-after-commit',disabled=point==='cache-conflict-after-commit';
  const expectedIds=disabled?[]:inserted?[seed.snapshotId,target.snapshotId].sort():[seed.snapshotId];
  // Inspect committed rows before any application recovery or cache lookup.
  inspect=new DatabaseSync(join(dir,'publication.sqlite'));
  const ids=inspect.prepare('SELECT snapshot_id FROM cache_entries ORDER BY snapshot_id').all().map(r=>r.snapshot_id);
  const control=inspect.prepare('SELECT disabled,serial,last_clock FROM cache_control WHERE id=1').get();
  const binding=inspect.prepare("SELECT snapshot_id FROM events WHERE task_id='target' AND state='completed'").get();
  if(inspect.prepare('PRAGMA user_version').get().user_version!==4||
   JSON.stringify(ids)!==JSON.stringify(expectedIds)||control.disabled!==(disabled?'conflict':'')||
   control.serial!==(inserted?2:1)||control.last_clock!==100||binding?.snapshot_id!==target.snapshotId)fail();
  inspect.close();inspect=null;
  p=createPublication(dir,null,()=>100);
  if(p.open(4).recovered.length)fail();
  const status=p.status(),cache=p.cacheStatus();
  if(status.database.snapshotCount!==2||status.journal.publications.length!==3||
   JSON.stringify(p.select(seed.snapshotId))!==JSON.stringify(seed)||
   JSON.stringify(p.select(target.snapshotId))!==JSON.stringify(target)||
   cache.entries!==expectedIds.length||cache.reason!==(disabled?'conflict':null))fail();
  const seedHit=p.cacheLookup('1.0.0',crashFixture('a'));
  if(disabled?seedHit!==null:seedHit?.snapshotId!==seed.snapshotId)fail();
  // Do not look up contradictory input on the rollback case: that would
  // intentionally initiate a NEW conflict transaction, changing the evidence.
  if(!point.startsWith('cache-conflict-')){
   const hit=p.cacheLookup('1.0.0',input);
   if(inserted?hit?.snapshotId!==target.snapshotId:hit!==null)fail();
  }
  p.close();if(p.open(4).recovered.length||JSON.stringify(p.status())!==JSON.stringify(status)||
   JSON.stringify(p.cacheStatus())!==JSON.stringify(cache))fail();
  return Object.freeze({point,abruptChildDeathObserved:true,publicationPreserved:true,
   cacheEntries:expectedIds.length,cacheDisabled:disabled,cacheInsertionCommitted:inserted,
   noAutomaticReplay:true,recoveryIdempotent:true,powerLossCertified:false,productionIntegrated:false,operationsEnabled:false});
 }finally{inspect?.close();if(p)p.dispose();else rmSync(dir,{recursive:true,force:true});}
}
