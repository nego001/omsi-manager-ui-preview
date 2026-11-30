// F4.09A.38: fixture-only immutable library index; no IO or admission.
import {createHash} from 'node:crypto';
import {createFixtureSnapshot} from './snapshot.mjs';
export const MAX_LIBRARY_FIXTURES=128;
export const MAX_WEIGHTED_LIBRARY_ROWS=256;
export const MAX_LIBRARY_ROW_OCCURRENCES=128;
const refuse=()=>{throw Error('NEGRESCO_FIXTURE_LIBRARY_REFUSED');};
function dense(a,max=MAX_LIBRARY_FIXTURES){
 if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||a.length>max||Reflect.ownKeys(a).length!==a.length+1)refuse();
 return Array.from({length:a.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(a,String(i));
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  return d.value;
 });
}
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sha=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
function buildIndex(rows){
  const groups=new Map();let inputCount=0;
  for(const {input,occurrences} of rows){
   inputCount+=occurrences;
   // Recompute the existing contract; never accept a caller-provided snapshot ID.
   const s=createFixtureSnapshot(input);
   let group=groups.get(s.sourceDigest);
   if(!group){group=new Map();groups.set(s.sourceDigest,group);}
   const prior=group.get(s.snapshotId);
   if(prior){prior.occurrences+=occurrences;continue;}
   group.set(s.snapshotId,{snapshot:s,occurrences});
  }
  const entries=[...groups].sort(([a],[b])=>cmp(a,b)).map(([sourceDigest,group])=>{
   const analyses=Object.freeze([...group.values()].sort((a,b)=>cmp(a.snapshot.snapshotId,b.snapshot.snapshotId)).map(({snapshot:s,occurrences})=>
    Object.freeze({snapshotId:s.snapshotId,status:s.status,gameCandidate:s.gameCandidate,occurrences,compatibility:'unknown',installation:'not-verified'})));
   const single=analyses.length===1?analyses[0]:null;
   return Object.freeze({sourceDigest,analysisCount:analyses.length,occurrences:analyses.reduce((sum,a)=>sum+a.occurrences,0),
    status:single?single.status:'multiple-snapshots',gameCandidate:single?single.gameCandidate:null,
    analyses,sourceAuthenticityVerified:false,compatibility:'unknown',installation:'not-verified',operationsEnabled:false});
  });
  const uniqueSnapshotCount=entries.reduce((sum,e)=>sum+e.analysisCount,0);
  const body={schema:'negresco.fixture-library-index.v1',scope:'synthetic-fixture',inputCount,
   sourceCount:entries.length,uniqueSnapshotCount,duplicateOccurrenceCount:inputCount-uniqueSnapshotCount,
   multipleSnapshotSourceCount:entries.filter(e=>e.analysisCount>1).length,entries:Object.freeze(entries),
   filesystemOpened:false,realReadsPerformed:false,sourceAuthenticityVerified:false,productionAdmissionAvailable:false,
   nativeIsolationVerified:false,releaseAuthorized:false,operationsEnabled:false};
  return Object.freeze({...body,indexDigest:sha(body)});
}
export function createFixtureLibraryIndex(inputs){
 try{return buildIndex(dense(inputs).map(input=>({input,occurrences:1})));}catch{refuse();}
}
// Weighted rows represent recorded counts, not independently verified occurrences.
export function createWeightedFixtureLibraryIndex(rows){
 try{
  const values=dense(rows,MAX_WEIGHTED_LIBRARY_ROWS).map(row=>{
   if(!row||Object.getPrototypeOf(row)!==Object.prototype||Reflect.ownKeys(row).length!==2)refuse();
   const input=Object.getOwnPropertyDescriptor(row,'input'),count=Object.getOwnPropertyDescriptor(row,'occurrences');
   if(!input?.enumerable||!count?.enumerable||!Object.hasOwn(input,'value')||!Object.hasOwn(count,'value')||
     !Number.isSafeInteger(count.value)||count.value<1||count.value>MAX_LIBRARY_ROW_OCCURRENCES)refuse();
   return {input:input.value,occurrences:count.value};
  });
  // Reject duplicate canonical rows; the caller must supply one row per identity.
  const result=buildIndex(values);
  if(result.uniqueSnapshotCount!==values.length)refuse();
  return result;
 }catch{refuse();}
}
