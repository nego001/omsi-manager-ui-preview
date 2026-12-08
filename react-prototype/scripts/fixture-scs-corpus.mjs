// Fixed SCS definition corpus: shared-format evidence, never game identification.
import {buildFixtureIndex} from './negresco-reader/index.mjs';
import {inspectFixtureEvidenceFusion} from './negresco-reader/evidence-fusion.mjs';
import {createFixtureSnapshot,projectFixtureSnapshot,MODULES} from './negresco-core/snapshot.mjs';
import {createHash} from 'node:crypto';
const scope='synthetic-fixture',sha=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const f=(path,text)=>({path,bytes:Buffer.from(text),cfgKind:null});
const freeze=v=>{if(v&&typeof v==='object'){for(const item of Object.values(v))freeze(item);Object.freeze(v);}return v;};
export function buildFixtureScsCorpus(){
 const files=[f('def/a.sui','@include "shared.sui"\n@include "broken.sui"'),f('def/b.sui','@include "shared.sui"\n@include "Case.sui"'),
  f('def/shared.sui','@include "missing.sui"'),f('def/broken.sui','{'),f('def/case.sui','value: 1')];
 const roots=['def/a.sui','def/b.sui'];
 const index=buildFixtureIndex({scope,entries:files.map(({path,bytes})=>({path,kind:'file',bytes})),limits:{maxEntries:16,maxNodes:64,maxDepth:16,maxBytes:8192,maxEntryBytes:8192}});
 const fusion=inspectFixtureEvidenceFusion({scope,roots,files,encoding:'utf-8',textureRoots:[],
  limits:{maxBytes:8192,maxEntries:16,maxReferences:32,maxGraphBytes:65536,maxFindings:32,maxReportBytes:65536}});
 const {evidenceDigest,...body}=fusion;
 if(evidenceDigest!==sha(body)||fusion.operationsEnabled!==false||fusion.gameCompatibilityVerified!==false||fusion.realReadsPerformed!==false||
    fusion.sources.length!==index.entries.length||fusion.sources.some(s=>!index.entries.some(e=>e.path===s.path&&e.contentDigest===s.sha256)))throw Error('FIXTURE_SCS_CORPUS_REFUSED');
 const sourceDigest=index.indexDigest;
 const input={scope,sourceDigest,gate:'fixture-incomplete',observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'2.2.0',sourceDigest,state:'incomplete',
  evidence:moduleId==='definitions'?[{game:'ets2',signal:'structural'},{game:'ats',signal:'structural'}]:[]}))};
 const snapshot=createFixtureSnapshot(input),p=projectFixtureSnapshot(input,'diagnostics');
 if(p.snapshotId!==snapshot.snapshotId||p.status!=='incomplete'||p.gameCandidate!==null||p.operationsEnabled!==false)throw Error('FIXTURE_SCS_CORPUS_REFUSED');
 const diagnostic={snapshotId:p.snapshotId,sourceDigest,status:p.status,gameCandidate:p.gameCandidate,gate:snapshot.gate,compatibility:p.compatibility,
  missingModules:p.missingModules,observations:p.observations.map(({moduleId,ruleVersion,state,evidence})=>({moduleId,ruleVersion,state,evidence})),operationsEnabled:false};
 const result={scope,diagnostic,formatFamily:'scs-definition',possibleGames:['ets2','ats'],gameIdentified:false,categoryCandidate:null,
  sourceDigest,evidenceDigest,graphDigest:fusion.graphDigest,sourceAuthenticityVerified:false,author:null,version:null,mediaStatus:'not-inspected',
  files:index.entryCount,bytes:index.totalBytes,roots:fusion.roots,summary:fusion.summary,
  findings:fusion.findings.map(x=>({id:x.id,code:x.code,severity:x.severity,origins:x.origins.map(o=>o.path),
   reference:typeof x.detail.reference==='string'?x.detail.reference:null,affectedRoots:x.affectedFixtureRoots,occurrences:x.occurrences})),
  compatibilityVerified:false,realReadsPerformed:false,operationsEnabled:false};
 return freeze({...result,projectionDigest:sha(result)});
}
