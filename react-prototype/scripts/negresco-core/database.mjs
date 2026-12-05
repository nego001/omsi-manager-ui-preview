// F2.04 — real SQLite persistence of synthetic fixtures only.
// Owns a disposable directory, accepts no caller path or raw SQL.
// No production database, real mod content, IPC or authority.
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFixtureSnapshot} from './snapshot.mjs';
import {prepareWeightedFixtureLibrary} from './fixture-library-query.mjs';
import {MAX_WEIGHTED_LIBRARY_ROWS,MAX_LIBRARY_ROW_OCCURRENCES} from './fixture-library-index.mjs';
import {createHash} from 'node:crypto';
const fail=()=>{throw Error('CORE_FIXTURE_DATABASE_REFUSED');};
const DIGEST=/^[a-f0-9]{64}$/;
const MAX_ROWS=MAX_WEIGHTED_LIBRARY_ROWS,MAX_PAYLOAD=65536;
export const MAX_SNAPSHOT_OCCURRENCES=MAX_LIBRARY_ROW_OCCURRENCES;
function validDigest(id){if(typeof id!=='string'||!DIGEST.test(id))fail();}
function encode(input){
 const s=createFixtureSnapshot(input);
 const payload=JSON.stringify({scope:s.scope,sourceDigest:s.sourceDigest,gate:s.gate,observations:s.observations});
 if(Buffer.byteLength(payload)>MAX_PAYLOAD)fail();
 return {s,payload};
}
function decode(row){
 if(!row||typeof row.payload!=='string'||Buffer.byteLength(row.payload)>MAX_PAYLOAD)fail();
 validDigest(row.snapshot_id);
 const {s,payload}=encode(JSON.parse(row.payload));
 if(s.snapshotId!==row.snapshot_id||payload!==row.payload||
   (Object.hasOwn(row,'source_digest')&&s.sourceDigest!==row.source_digest))fail();
 return s;
}
export function createFixtureDatabaseLab(){
 const directory=mkdtempSync(join(tmpdir(),'negresco-core-fixture-'));
 let db=null,disposed=false,libraryCache=null;
 const libraryCounts={hits:0,builds:0,invalidations:0,rowChecks:0};
 function clearLibraryCache(){if(libraryCache!==null){libraryCache=null;libraryCounts.invalidations++;}}
 function need(){if(disposed||!db)fail();return db;}
 function version(){return need().prepare('PRAGMA user_version').get().user_version;}
 function transaction(fn){
  const d=need();d.exec('BEGIN IMMEDIATE');
  try{const result=fn(d);d.exec('COMMIT');return result;}
  catch{try{d.exec('ROLLBACK');}catch{}fail();}
 }
 function migrate(target,fault){
  const current=version();
  if(![0,1,2,3].includes(current)||current>target)fail();
  if(current===0)transaction(d=>{
   d.exec('CREATE TABLE snapshots(snapshot_id TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL CHECK(length(payload)<=65536)) STRICT; PRAGMA user_version=1;');
  });
  if(version()===1&&target>=2)transaction(d=>{
   const rows=d.prepare('SELECT snapshot_id,payload FROM snapshots ORDER BY snapshot_id LIMIT 257').all();
   if(rows.length>MAX_ROWS)fail();
   d.exec('ALTER TABLE snapshots ADD COLUMN source_digest TEXT');
   const update=d.prepare('UPDATE snapshots SET source_digest=? WHERE snapshot_id=?');
   for(const row of rows){const s=decode(row);update.run(s.sourceDigest,s.snapshotId);}
   d.exec('CREATE INDEX snapshots_by_source ON snapshots(source_digest,snapshot_id)');
   // A fixed test-only fault proves DDL, data and version roll back together.
   if(fault==='rollback-v2')fail();
   d.exec('PRAGMA user_version=2');
  });
  if(version()===2&&target===3)transaction(d=>{
   const rows=d.prepare('SELECT snapshot_id,payload,source_digest FROM snapshots ORDER BY snapshot_id LIMIT 257').all();
   if(rows.length>MAX_ROWS)fail();
   for(const row of rows)decode(row);
   // v2 discarded duplicate occurrences. Preserve a lower bound, never invent history.
   d.exec('ALTER TABLE snapshots ADD COLUMN occurrences INTEGER NOT NULL DEFAULT 1 CHECK(occurrences BETWEEN 1 AND 128);');
   d.exec('ALTER TABLE snapshots ADD COLUMN history_complete INTEGER NOT NULL DEFAULT 0 CHECK(history_complete IN (0,1));');
   if(fault==='rollback-v3')fail();
   d.exec('PRAGMA user_version=3');
  });
 }
 function close(){clearLibraryCache();if(!db)return false;db.close();db=null;return true;}
 function open(target=2,fault='none'){
  if(disposed||db||![1,2,3].includes(target)||!['none','rollback-v2','rollback-v3'].includes(fault)||
     (fault==='rollback-v2'&&target!==2)||(fault==='rollback-v3'&&target!==3))fail();
  try{
   db=new DatabaseSync(join(directory,'fixtures.sqlite'));
   db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL;');
   migrate(target,fault);
   if(version()!==target)fail();
   const check=db.prepare('PRAGMA quick_check').all();
   if(check.length!==1||check[0].quick_check!=='ok')fail();
   return status();
  }catch{try{close();}catch{}fail();}
 }
 function count(){return need().prepare('SELECT COUNT(*) AS n FROM snapshots').get().n;}
 function status(){return Object.freeze({scope:'synthetic-fixture',schemaVersion:version(),snapshotCount:count(),
  persistentFixtureStorage:true,operationsEnabled:false,productionDatabase:false});}
 function select(id){
  validDigest(id);const d=need();
  const row=d.prepare(version()===1?'SELECT snapshot_id,payload FROM snapshots WHERE snapshot_id=?':
   'SELECT snapshot_id,payload,source_digest FROM snapshots WHERE snapshot_id=?').get(id);
  return row?decode(row):null;
 }
 function putBatch(inputs){
  need();if(!Array.isArray(inputs)||inputs.length<1||inputs.length>32||Reflect.ownKeys(inputs).length!==inputs.length+1)fail();
  const values=Array.from({length:inputs.length},(_,i)=>{
   const desc=Object.getOwnPropertyDescriptor(inputs,String(i));if(!desc||!Object.hasOwn(desc,'value'))fail();return desc.value;
  });
  // Invalidate before attempted writes, even if the transaction later rolls back.
  clearLibraryCache();
  return transaction(d=>{
   const ids=[];
   for(const input of values){
    const {s,payload}=encode(input),existing=select(s.snapshotId);
    if(existing){
     if(JSON.stringify(existing)!==JSON.stringify(s))fail();
     if(version()===3){
      const row=d.prepare('SELECT occurrences,history_complete FROM snapshots WHERE snapshot_id=?').get(s.snapshotId);
      validateHistory(row);
      if(row.occurrences>=MAX_SNAPSHOT_OCCURRENCES)fail();
      const result=d.prepare('UPDATE snapshots SET occurrences=occurrences+1 WHERE snapshot_id=? AND occurrences=?').run(s.snapshotId,row.occurrences);
      if(result.changes!==1)fail();
     }
    }
    else{
     if(count()>=MAX_ROWS)fail();
     if(version()===1)d.prepare('INSERT INTO snapshots(snapshot_id,payload) VALUES(?,?)').run(s.snapshotId,payload);
     else if(version()===2)d.prepare('INSERT INTO snapshots(snapshot_id,payload,source_digest) VALUES(?,?,?)').run(s.snapshotId,payload,s.sourceDigest);
     else d.prepare('INSERT INTO snapshots(snapshot_id,payload,source_digest,occurrences,history_complete) VALUES(?,?,?,1,1)').run(s.snapshotId,payload,s.sourceDigest);
    }
    ids.push(s.snapshotId);
   }
   return Object.freeze(ids);
  });
 }
 function findBySource(source){
  validDigest(source);if(version()<2)fail();
  const rows=need().prepare('SELECT snapshot_id,payload,source_digest FROM snapshots WHERE source_digest=? ORDER BY snapshot_id LIMIT 257').all(source);
  if(rows.length>MAX_ROWS)fail();
  return Object.freeze(rows.map(decode));
 }
 function validateHistory(row){
  if(!row||!Number.isSafeInteger(row.occurrences)||row.occurrences<1||row.occurrences>MAX_SNAPSHOT_OCCURRENCES||
     ![0,1].includes(row.history_complete))fail();
 }
 function historyBySource(source){
  validDigest(source);if(version()!==3)fail();
  const rows=need().prepare('SELECT snapshot_id,payload,source_digest,occurrences,history_complete FROM snapshots WHERE source_digest=? ORDER BY snapshot_id LIMIT 257').all(source);
  if(rows.length>MAX_ROWS)fail();
  const entries=Object.freeze(rows.map(row=>{
   validateHistory(row);const snapshot=decode(row);
   return Object.freeze({snapshot,recordedOccurrences:row.occurrences,historyComplete:row.history_complete===1});
  }));
  return Object.freeze({scope:'synthetic-fixture',schemaVersion:3,sourceDigest:source,entries,
   recordedOccurrences:entries.reduce((sum,e)=>sum+e.recordedOccurrences,0),historyComplete:entries.every(e=>e.historyComplete),
   persistentFixtureStorage:true,productionDatabase:false,sourceAuthenticityVerified:false,operationsEnabled:false});
 }
 function loadLibraryCache(){
  if(version()!==3)fail();
  // One bounded SQLite read per single query or entire synchronous batch.
   const rows=need().prepare('SELECT snapshot_id,payload,source_digest,occurrences,history_complete FROM snapshots ORDER BY snapshot_id LIMIT ?').all(MAX_WEIGHTED_LIBRARY_ROWS+1);
   libraryCounts.rowChecks++;
   if(rows.length>MAX_WEIGHTED_LIBRARY_ROWS)fail();
   // Re-read and hash all bounded SQLite rows on every query, including history flags.
   // The cache never hides a changed row behind an in-process generation counter.
   const fingerprint=createHash('sha256').update(JSON.stringify(rows),'utf8').digest('hex');
   if(libraryCache?.fingerprint!==fingerprint){
    clearLibraryCache();
    const inputs=[],history=new Map();let recordedOccurrences=0;
    for(const row of rows){
    validateHistory(row);
    const snapshot=decode(row);
    const input={scope:snapshot.scope,sourceDigest:snapshot.sourceDigest,gate:snapshot.gate,observations:snapshot.observations};
    inputs.push({input,occurrences:row.occurrences});recordedOccurrences+=row.occurrences;
    const previous=history.get(snapshot.sourceDigest)??true;
    history.set(snapshot.sourceDigest,previous&&row.history_complete===1);
   }
    libraryCache={fingerprint,prepared:prepareWeightedFixtureLibrary(inputs),history,recordedOccurrences};
    libraryCounts.builds++;
   }else libraryCounts.hits++;
   return libraryCache;
 }
 function projectLibrary(cache,query){
   const {prepared,history,recordedOccurrences}=cache;
   const projection=prepared.query(query);
   const entries=Object.freeze(projection.entries.map(entry=>Object.freeze({...entry,
    recordedOccurrences:entry.occurrences,historyComplete:history.get(entry.sourceDigest)})));
   const body={schema:'negresco.persisted-fixture-library-query.v1',scope:'synthetic-fixture',databaseSchemaVersion:3,
    indexDigest:projection.indexDigest,queryDigest:projection.queryDigest,query:projection.query,
    sourceCount:projection.sourceCount,matchedCount:projection.matchedCount,returnedCount:projection.returnedCount,
    nextOffset:projection.nextOffset,entries,recordedOccurrences,historyComplete:[...history.values()].every(Boolean),
    persistentFixtureStorage:true,fixtureDatabaseQueried:true,productionDatabase:false,sourceAuthenticityVerified:false,
    realReadsPerformed:false,productionAdmissionAvailable:false,operationsEnabled:false};
   return Object.freeze({...body,reportDigest:createHash('sha256').update(JSON.stringify(body),'utf8').digest('hex')});
 }
 function queryLibrary(query){
  try{return projectLibrary(loadLibraryCache(),query);}catch{clearLibraryCache();fail();}
 }
 function queryLibraryBatch(queries){
  try{
   if(!Array.isArray(queries)||Object.getPrototypeOf(queries)!==Array.prototype||
      queries.length<1||queries.length>32||Reflect.ownKeys(queries).length!==queries.length+1)fail();
   const values=Array.from({length:queries.length},(_,i)=>{
    const descriptor=Object.getOwnPropertyDescriptor(queries,String(i));
    if(!descriptor?.enumerable||!Object.hasOwn(descriptor,'value'))fail();
    return descriptor.value;
   });
   const cache=loadLibraryCache();
   // All projections share the same immutable index and history. No partial result.
   return Object.freeze(values.map(query=>projectLibrary(cache,query)));
  }catch{clearLibraryCache();fail();}
 }
 function libraryCacheStatus(){
  if(version()!==3)fail();
  return Object.freeze({scope:'synthetic-fixture',cached:libraryCache!==null,...libraryCounts,
   databaseRowsRecheckedPerQuery:true,databaseRowsRecheckedPerBatch:true,operationsEnabled:false});
 }
 function dispose(){if(disposed)return false;close();rmSync(directory,{recursive:true,force:true});disposed=true;return true;}
 return Object.freeze({open,close,dispose,status,putBatch,select,findBySource,historyBySource,queryLibrary,queryLibraryBatch,libraryCacheStatus});
}
