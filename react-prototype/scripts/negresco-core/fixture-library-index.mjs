// F4.09A.38: fixture-only immutable library index; no IO or admission.
import {createHash} from 'node:crypto';
import {createFixtureSnapshot} from './snapshot.mjs';
export const MAX_LIBRARY_FIXTURES=128;
const refuse=()=>{throw Error('NEGRESCO_FIXTURE_LIBRARY_REFUSED');};
function dense(a){
 if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||a.length>MAX_LIBRARY_FIXTURES||Reflect.ownKeys(a).length!==a.length+1)refuse();
 return Array.from({length:a.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(a,String(i));
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  return d.value;
 });
}
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sha=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
export function createFixtureLibraryIndex(inputs){
 try{
  const rows=dense(inputs),groups=new Map();
  for(const input of rows){
   // Recompute the existing contract; never accept a caller-provided snapshot ID.
   const s=createFixtureSnapshot(input);
   let group=groups.get(s.sourceDigest);
   if(!group){group=new Map();groups.set(s.sourceDigest,group);}
   const prior=group.get(s.snapshotId);
   if(prior){prior.occurrences++;continue;}
   group.set(s.snapshotId,{snapshot:s,occurrences:1});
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
  const body={schema:'negresco.fixture-library-index.v1',scope:'synthetic-fixture',inputCount:rows.length,
   sourceCount:entries.length,uniqueSnapshotCount,duplicateOccurrenceCount:rows.length-uniqueSnapshotCount,
   multipleSnapshotSourceCount:entries.filter(e=>e.analysisCount>1).length,entries:Object.freeze(entries),
   filesystemOpened:false,realReadsPerformed:false,sourceAuthenticityVerified:false,productionAdmissionAvailable:false,
   nativeIsolationVerified:false,releaseAuthorized:false,operationsEnabled:false};
  return Object.freeze({...body,indexDigest:sha(body)});
 }catch{refuse();}
}
