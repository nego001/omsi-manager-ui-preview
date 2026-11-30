// Build/dev server only: project fixed synthetic snapshots into browser-safe data.
import {compareFixtureSnapshots} from './negresco-core/fixture-snapshot-comparison.mjs';
import {queryFixtureLibrary} from './negresco-core/fixture-library-query.mjs';
import {MODULES,createFixtureSnapshot} from './negresco-core/snapshot.mjs';
const fixture=(sourceDigest,game,gate='fixture-pass')=>({scope:'synthetic-fixture',sourceDigest,gate,
 observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'1.0.0',sourceDigest,state:'complete',
 evidence:moduleId==='definitions'?[{game,signal:'format-specific'}]:[]}))});
export function buildFixtureLibraryPreview(){
 const a=fixture('a'.repeat(64),'omsi'),b=fixture('b'.repeat(64),'ets2'),c=fixture('c'.repeat(64),'ats');
 const d=fixture('d'.repeat(64),'omsi'),e=fixture('e'.repeat(64),'ats','fixture-incomplete');
 const divergent=fixture(d.sourceDigest,'omsi','fixture-refused');
 divergent.observations[0].ruleVersion='2.0.0';
 divergent.observations[2].evidence=[{game:'ats',signal:'declared'}];
 const inputs=[a,a,b,c,d,divergent,e];
 const snapshots=new Map(inputs.map(input=>{const s=createFixtureSnapshot(input);return [s.snapshotId,s];}));
 const rawInputs=new Map(inputs.map(input=>[createFixtureSnapshot(input).snapshotId,input]));
 const comparisons={};
 const details={};
 const views={};
 for(const game of [null,'omsi','ets2','ats'])for(const status of [null,'probable','unknown','ambiguous','incomplete','blocked','multiple-snapshots']){
  const pages=[];let offset=0,expectedIndexDigest=null;
  do{
   const result=queryFixtureLibrary(inputs,{game,status,sourcePrefix:null,offset,limit:2,expectedIndexDigest});
   if(result.operationsEnabled!==false||result.realReadsPerformed!==false)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
   for(const entry of result.entries){
    if(Object.hasOwn(details,entry.sourceDigest))continue;
    details[entry.sourceDigest]=entry.analyses.map(analysis=>{
     const snapshot=snapshots.get(analysis.snapshotId);
     if(!snapshot||snapshot.sourceDigest!==entry.sourceDigest||snapshot.status!==analysis.status||
        snapshot.gameCandidate!==analysis.gameCandidate||snapshot.operationsEnabled!==false)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
     return {snapshotId:snapshot.snapshotId,status:snapshot.status,gate:snapshot.gate,
      gameCandidate:snapshot.gameCandidate,occurrences:analysis.occurrences,missingModules:snapshot.missingModules,
      observations:snapshot.observations.map(o=>({moduleId:o.moduleId,ruleVersion:o.ruleVersion,state:o.state,evidence:o.evidence})),
      compatibility:'unknown',installation:'not-verified'};
    });
   }
   pages.push({matchedCount:result.matchedCount,entries:result.entries.map(e=>({sourceDigest:e.sourceDigest,status:e.status,gameCandidate:e.gameCandidate,occurrences:e.occurrences,analysisCount:e.analysisCount}))});
   expectedIndexDigest=result.indexDigest;offset=result.nextOffset;
  }while(offset!==null);
  views[(game??'all')+':'+(status??'all')]=pages;
 }
 for(const [sourceDigest,analyses] of Object.entries(details)){
  if(analyses.length!==2)continue;
  // Canonical snapshot ID order, not a chronology or preference.
  const ids=analyses.map(s=>s.snapshotId);
  comparisons[sourceDigest]=[ids,[...ids].reverse()].map(([first,second])=>{
   const c=compareFixtureSnapshots(rawInputs.get(first),rawInputs.get(second));
   if(c.sourceDigest!==sourceDigest||c.beforeSnapshotId!==first||c.afterSnapshotId!==second||
      c.operationsEnabled!==false||c.realReadsPerformed!==false)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
   return {beforeSnapshotId:first,afterSnapshotId:second,beforeGate:c.beforeGate,afterGate:c.afterGate,
    beforeStatus:c.beforeStatus,afterStatus:c.afterStatus,beforeCandidate:c.beforeCandidate,afterCandidate:c.afterCandidate,
    changedModuleCount:c.changedModuleCount,modules:c.modules,comparisonDigest:c.comparisonDigest};
  });
 }
 return {scope:'synthetic-fixture',operationsEnabled:false,views,details,comparisons};
}
