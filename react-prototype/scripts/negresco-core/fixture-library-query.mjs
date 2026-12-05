// F4.09A.39: synthetic library search and bounded deterministic pagination.
import {createHash} from 'node:crypto';
import {createFixtureLibraryIndex,createWeightedFixtureLibraryIndex,MAX_LIBRARY_FIXTURES,MAX_WEIGHTED_LIBRARY_ROWS} from './fixture-library-index.mjs';
export const MAX_FIXTURE_LIBRARY_PAGE=32;
const refuse=()=>{throw Error('NEGRESCO_FIXTURE_LIBRARY_QUERY_REFUSED');};
const games=['omsi','ets2','ats'];
const states=['probable','unknown','ambiguous','incomplete','blocked','multiple-snapshots'];
const sha=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
function queryData(input,maxOffset){
 const keys=['game','status','sourcePrefix','offset','limit','expectedIndexDigest'];
 if(!input||Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).length!==keys.length)refuse();
 const q={};
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(input,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  q[k]=d.value;
 }
 if(q.game!==null&&!games.includes(q.game)||q.status!==null&&!states.includes(q.status)||
   q.sourcePrefix!==null&&(typeof q.sourcePrefix!=='string'||!/^[a-f0-9]{8,64}$/.test(q.sourcePrefix))||
   !Number.isSafeInteger(q.offset)||q.offset<0||q.offset>maxOffset||
   !Number.isSafeInteger(q.limit)||q.limit<1||q.limit>MAX_FIXTURE_LIBRARY_PAGE||
   q.expectedIndexDigest!==null&&(typeof q.expectedIndexDigest!=='string'||!/^[a-f0-9]{64}$/.test(q.expectedIndexDigest))||
   q.offset>0&&q.expectedIndexDigest===null)refuse();
 return Object.freeze(q);
}
function project(index,q){
  if(q.expectedIndexDigest!==null&&q.expectedIndexDigest!==index.indexDigest)refuse();
  // Filter the grouped candidate, not any individual observation. Divergent
  // snapshots stay discoverable via the explicit multiple-snapshots status.
  const matched=index.entries.filter(e=>(q.game===null||e.gameCandidate===q.game)&&
   (q.status===null||e.status===q.status)&&(q.sourcePrefix===null||e.sourceDigest.startsWith(q.sourcePrefix)));
  if(q.offset>matched.length)refuse();
  const entries=Object.freeze(matched.slice(q.offset,q.offset+q.limit));
  const end=q.offset+entries.length;
  const body={schema:'negresco.fixture-library-query.v1',scope:'synthetic-fixture',indexDigest:index.indexDigest,
   query:Object.freeze({game:q.game,status:q.status,sourcePrefix:q.sourcePrefix,offset:q.offset,limit:q.limit}),
   sourceCount:index.sourceCount,matchedCount:matched.length,returnedCount:entries.length,
   nextOffset:end<matched.length?end:null,entries,filesystemOpened:false,realReadsPerformed:false,
   sourceAuthenticityVerified:false,nativeIsolationVerified:false,productionAdmissionAvailable:false,releaseAuthorized:false,operationsEnabled:false};
  return Object.freeze({...body,queryDigest:sha(body)});
}
export function queryFixtureLibrary(inputs,query){
 try{return project(createFixtureLibraryIndex(inputs),queryData(query,MAX_LIBRARY_FIXTURES));}catch{refuse();}
}
export function queryWeightedFixtureLibrary(rows,query){
 try{return project(createWeightedFixtureLibraryIndex(rows),queryData(query,MAX_WEIGHTED_LIBRARY_ROWS));}catch{refuse();}
}

// A prepared query owns a recomputed, deeply immutable index. No caller-supplied
// index, authorization, clock or mutable source references are retained.
export function prepareWeightedFixtureLibrary(rows){
 try{
  const index=createWeightedFixtureLibraryIndex(rows);
  return Object.freeze({query(query){
   try{return project(index,queryData(query,MAX_WEIGHTED_LIBRARY_ROWS));}catch{refuse();}
  }});
 }catch{refuse();}
}
