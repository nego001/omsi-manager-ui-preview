// Build/dev server only: project fixed synthetic snapshots into browser-safe data.
import {compareFixtureSnapshots} from './negresco-core/fixture-snapshot-comparison.mjs';
import {createFixtureDatabaseLab} from './negresco-core/database.mjs';
import {buildFixtureDspPreview} from './fixture-dsp-preview.mjs';
import {buildFixtureSoundPreview} from './fixture-sound-preview.mjs';
import {buildFixtureTexturePreview} from './fixture-texture-preview.mjs';
import {buildFixtureStudioPreview} from './fixture-studio-preview.mjs';
import {buildFixtureWorkspacePreview} from './fixture-workspace-preview.mjs';
import {buildFixtureReviewPlans} from './fixture-review-plans.mjs';
import {buildFixtureScsCorpus} from './fixture-scs-corpus.mjs';
import {buildFixtureOmsiCorpus} from './fixture-omsi-corpus.mjs';
import {MODULES,projectFixtureSnapshot} from './negresco-core/snapshot.mjs';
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
 const db=createFixtureDatabaseLab();
 try{
 // V2 discarded one duplicate; the V3 count is a lower bound, not invented history.
 db.open(2);db.putBatch([a,a]);db.close();
 db.open(3);db.putBatch(inputs.slice(1));db.close();
 const reopened=db.open(3);
 if(reopened.snapshotCount!==6||reopened.productionDatabase!==false)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
 const rawInputs=new Map();
 const comparisons={};
 const details={};
 const diagnostics={};
 const views={};
 const history={schemaVersion:3,recordedOccurrences:0,historyComplete:true,snapshotCount:reopened.snapshotCount};
 const queries=[null,'omsi','ets2','ats'].flatMap(game=>[null,'probable','unknown','ambiguous','incomplete','blocked','multiple-snapshots'].map(status=>({game,status,sourcePrefix:null,offset:0,limit:2,expectedIndexDigest:null})));
 const firstPages=db.queryLibraryBatch(queries);
 for(let i=0;i<queries.length;i++){
  const {game,status}=queries[i];
  const pages=[];let offset=0,expectedIndexDigest=null;
  do{
   const result=offset===0?firstPages[i]:db.queryLibrary({game,status,sourcePrefix:null,offset,limit:2,expectedIndexDigest});
   if(result.operationsEnabled!==false||result.realReadsPerformed!==false||result.fixtureDatabaseQueried!==true||result.productionDatabase!==false)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
   history.recordedOccurrences=result.recordedOccurrences;history.historyComplete=result.historyComplete;
   for(const entry of result.entries){
    if(Object.hasOwn(details,entry.sourceDigest))continue;
    const stored=db.historyBySource(entry.sourceDigest);
    if(stored.recordedOccurrences!==entry.recordedOccurrences||stored.historyComplete!==entry.historyComplete||stored.entries.length!==entry.analysisCount)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
    details[entry.sourceDigest]=entry.analyses.map(analysis=>{
     const record=stored.entries.find(e=>e.snapshot.snapshotId===analysis.snapshotId);
     const snapshot=record?.snapshot;
     if(!snapshot||snapshot.sourceDigest!==entry.sourceDigest||snapshot.status!==analysis.status||
        snapshot.gameCandidate!==analysis.gameCandidate||snapshot.operationsEnabled!==false||record.recordedOccurrences!==analysis.occurrences)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
     const input={scope:snapshot.scope,sourceDigest:snapshot.sourceDigest,gate:snapshot.gate,observations:snapshot.observations};
     rawInputs.set(snapshot.snapshotId,input);
     const diagnostic=projectFixtureSnapshot(input,'diagnostics');
     if(diagnostic.snapshotId!==snapshot.snapshotId||diagnostic.status!==snapshot.status||
        diagnostic.gameCandidate!==snapshot.gameCandidate||diagnostic.operationsEnabled!==false)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
     diagnostics[snapshot.snapshotId]={snapshotId:diagnostic.snapshotId,sourceDigest:entry.sourceDigest,status:diagnostic.status,
      gameCandidate:diagnostic.gameCandidate,gate:snapshot.gate,compatibility:diagnostic.compatibility,
      missingModules:diagnostic.missingModules,observations:diagnostic.observations.map(({moduleId,ruleVersion,state,evidence})=>({moduleId,ruleVersion,state,evidence})),
      operationsEnabled:false};
     return {historyComplete:record.historyComplete,snapshotId:snapshot.snapshotId,status:snapshot.status,gate:snapshot.gate,
      gameCandidate:snapshot.gameCandidate,occurrences:analysis.occurrences,missingModules:snapshot.missingModules,
      observations:snapshot.observations.map(o=>({moduleId:o.moduleId,ruleVersion:o.ruleVersion,state:o.state,evidence:o.evidence})),
      compatibility:'unknown',installation:'not-verified'};
    });
   }
   pages.push({matchedCount:result.matchedCount,entries:result.entries.map(e=>({sourceDigest:e.sourceDigest,status:e.status,gameCandidate:e.gameCandidate,occurrences:e.occurrences,analysisCount:e.analysisCount,historyComplete:e.historyComplete}))});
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
 const omsiCorpus=buildFixtureOmsiCorpus();
 if(Object.hasOwn(diagnostics,omsiCorpus.diagnostic.snapshotId))throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
 diagnostics[omsiCorpus.diagnostic.snapshotId]=omsiCorpus.diagnostic;
 const scsCorpus=buildFixtureScsCorpus();
 if(Object.hasOwn(diagnostics,scsCorpus.diagnostic.snapshotId))throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
 diagnostics[scsCorpus.diagnostic.snapshotId]=scsCorpus.diagnostic;
 const reviewPlans=buildFixtureReviewPlans(omsiCorpus,scsCorpus);
 const workspace=buildFixtureWorkspacePreview();
 if(workspace.sourceSnapshotId!==omsiCorpus.diagnostic.snapshotId||workspace.sourceReportDigest!==omsiCorpus.analysisDigest)throw Error('FIXTURE_LIBRARY_PREVIEW_REFUSED');
 return {scope:'synthetic-fixture',operationsEnabled:false,history,views,details,comparisons,diagnostics,omsiCorpus,scsCorpus,reviewPlans,workspace,studio:buildFixtureStudioPreview(),texturePreview:buildFixtureTexturePreview(),soundPreview:buildFixtureSoundPreview(),dspPreview:buildFixtureDspPreview()};
 }finally{db.dispose();}
}
