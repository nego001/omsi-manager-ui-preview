// Build/dev server only: project fixed synthetic snapshots into browser-safe data.
import {queryFixtureLibrary} from './negresco-core/fixture-library-query.mjs';
import {MODULES} from './negresco-core/snapshot.mjs';
const fixture=(sourceDigest,game,gate='fixture-pass')=>({scope:'synthetic-fixture',sourceDigest,gate,
 observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'1.0.0',sourceDigest,state:'complete',
 evidence:moduleId==='definitions'?[{game,signal:'format-specific'}]:[]}))});
export function buildFixtureLibraryPreview(){
 const a=fixture('a'.repeat(64),'omsi'),b=fixture('b'.repeat(64),'ets2'),c=fixture('c'.repeat(64),'ats');
 const d=fixture('d'.repeat(64),'omsi'),e=fixture('e'.repeat(64),'ats','fixture-incomplete');
 const inputs=[a,a,b,c,d,fixture(d.sourceDigest,'omsi','fixture-refused'),e];
 const views={};
 for(const game of [null,'omsi','ets2','ats'])for(const status of [null,'probable','unknown','ambiguous','incomplete','blocked','multiple-snapshots']){
  const pages=[];let offset=0,expectedIndexDigest=null;
  do{
   const result=queryFixtureLibrary(inputs,{game,status,sourcePrefix:null,offset,limit:2,expectedIndexDigest});
   if(result.operationsEnabled!==false||result.realReadsPerformed!==false)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
   pages.push({matchedCount:result.matchedCount,entries:result.entries.map(e=>({sourceDigest:e.sourceDigest,status:e.status,gameCandidate:e.gameCandidate,occurrences:e.occurrences,analysisCount:e.analysisCount}))});
   expectedIndexDigest=result.indexDigest;offset=result.nextOffset;
  }while(offset!==null);
  views[(game??'all')+':'+(status??'all')]=pages;
 }
 return {scope:'synthetic-fixture',operationsEnabled:false,views};
}
