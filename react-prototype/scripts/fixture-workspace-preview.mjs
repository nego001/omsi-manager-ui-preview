// Fixed synthetic workspace rehearsal, in memory. No arbitrary file inputs,
// renderer commands, native paths, real writes, installation or permission.
import {createHash} from 'node:crypto';
import {buildFixtureIndex} from './negresco-reader/index.mjs';
import {compareFixtureOmsiRevisions} from './negresco-mod-lab/omsi-revision.mjs';
import {createFixedOmsiFixtureFiles,buildFixtureOmsiCorpus} from './fixture-omsi-corpus.mjs';
const scope='synthetic-fixture',packagePath='Vehicles/NegrescoFixture';
const sha=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
const fail=()=>{throw Error('FIXTURE_WORKSPACE_REFUSED');};
const index=rows=>buildFixtureIndex({scope,entries:rows.map(({path,bytes})=>({path,kind:'file',bytes})),limits:{maxEntries:256,maxNodes:4096,maxDepth:32,maxBytes:16*1024*1024,maxEntryBytes:16*1024*1024}});
export function buildFixtureWorkspacePreview(){
 const corpus=buildFixtureOmsiCorpus(),original=createFixedOmsiFixtureFiles(),before=index(original);
 if(before.indexDigest!==corpus.provenance.sourceDigest)fail();
 // Independent owned buffers, not aliases; the only allowed change is fixed.
 const working=original.map(row=>({...row,bytes:Buffer.from(row.bytes)}));
 if(working.some((row,i)=>row.bytes===original[i].bytes))fail();
 const target=working.find(row=>row.path===packagePath+'/unused.txt');
 if(!target)fail();
 target.bytes=Buffer.from('workspace rehearsal: independent synthetic text');
 const after=index(working);
 if(after.indexDigest===before.indexDigest||index(original).indexDigest!==before.indexDigest)fail();
 const comparison=compareFixtureOmsiRevisions({scope,packagePath,before:original,after:working,encoding:'utf-8',textureRoots:[],
  limits:{maxDependencies:64,maxScriptReferences:128,maxScriptFindings:128,maxDiagnostics:128,maxChanges:128,maxReportBytes:1048576}});
 const {comparisonDigest,...report}=comparison;
 if(comparisonDigest!==sha(report)||comparison.operationsEnabled!==false||comparison.realReadsPerformed!==false||comparison.repairVerified!==false||
    comparison.summary.filesAdded!==0||comparison.summary.filesRemoved!==0||comparison.summary.filesChanged!==1||
    comparison.fileChanges[0].key!==target.path||index(original).indexDigest!==before.indexDigest||index(working).indexDigest!==after.indexDigest)fail();
 const originalFile=before.entries.find(e=>e.path===target.path),derivedFile=after.entries.find(e=>e.path===target.path);
 if(!originalFile||!derivedFile||originalFile.contentDigest===derivedFile.contentDigest||
    comparison.fileChanges[0].before.sha256!==originalFile.contentDigest||comparison.fileChanges[0].after.sha256!==derivedFile.contentDigest)fail();
 const result={schema:'negresco.fixture-workspace-preview.v1',scope,sourceSnapshotId:corpus.diagnostic.snapshotId,
  sourceReportDigest:corpus.analysisDigest,sourceDigest:before.indexDigest,derivedDigest:after.indexDigest,
  comparisonDigest,originalAnalysisDigest:comparison.beforeDigest,derivedAnalysisDigest:comparison.afterDigest,
  changedFile:'unused.txt',originalFileDigest:originalFile.contentDigest,derivedFileDigest:derivedFile.contentDigest,
  originalBytes:originalFile.size,derivedBytes:derivedFile.size,summary:comparison.summary,
  originalPreserved:true,independentBuffers:true,fixtureReanalysisPerformed:true,realWorkspaceCreated:false,
  realWritesPerformed:false,realReadsPerformed:false,repairVerified:false,compatibilityVerified:false,operationsEnabled:false};
 return freeze({...result,workspaceDigest:sha(result)});
}
