// Build-only fixed synthetic corpus. No file reads, no user-provided bytes or paths.
import {inventoryFixtureOmsiMod} from './negresco-mod-lab/omsi-inventory.mjs';
import {analyzeFixtureOmsiDependencies} from './negresco-mod-lab/omsi-dependencies.mjs';
import {withFixtureEvidenceScope} from './negresco-mod-lab/omsi-evidence-scope.mjs';
import {createFixtureSnapshot,projectFixtureSnapshot,MODULES} from './negresco-core/snapshot.mjs';
import {createHash} from 'node:crypto';
const packagePath='Vehicles/NegrescoFixture';
const file=(name,content,cfgKind=null)=>({path:packagePath+'/'+name,bytes:Buffer.from(content),cfgKind});
export const createFixedOmsiFixtureFiles=()=>[
 file('a.bus','[model]\nModel/a.cfg\n[sound]\nSound/a.cfg\n[script]\n1\nScript/main.osc'),
 file('b.bus','[model]\nModel/a.cfg\n[sound]\nSound/b.cfg\n[script]\n1\nScript/main.osc'),
 file('Model/a.cfg','[mesh]\nbody.o3d','model'),
 file('Sound/a.cfg','[sound]\nengine.wav','sound'),file('Sound/b.cfg','[sound]\nother.wav','sound'),
 file('Sound/engine.wav',Buffer.alloc(1)),file('Script/main.osc','{frame}'),file('unused.txt','unused')
];
const fail=()=>{throw Error('FIXTURE_OMSI_CORPUS_REFUSED');};
const sha=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
export function buildFixtureOmsiCorpus(){
 const rows=createFixedOmsiFixtureFiles(),scope='synthetic-fixture';
 const inv=inventoryFixtureOmsiMod({scope,entries:rows.map(({path,bytes})=>({path,kind:'file',bytes})),maxReportBytes:2*1024*1024});
 const dep=withFixtureEvidenceScope(()=>analyzeFixtureOmsiDependencies({scope,packagePath,files:rows,encoding:'utf-8',textureRoots:[],limits:{maxReferences:64,maxReportBytes:262144}})).value;
 const pkg=inv.packages.find(p=>p.path===packagePath);
 const {analysisDigest,...body}=dep;
 if(!pkg||pkg.kind!=='vehicle'||dep.inventoryDigest!==inv.inventoryDigest||sha(body)!==analysisDigest||
 dep.operationsEnabled!==false||dep.realReadsPerformed!==false||dep.compatibilityVerified!==false||dep.scriptsExecuted!==false||
 inv.operationsEnabled!==false||inv.gameIdentityVerified!==false)fail();
 const relative=p=>{if(typeof p!=='string'||!p.startsWith(packagePath+'/'))fail();return p.slice(packagePath.length+1);};
 const variants=dep.variants.map(v=>({id:relative(v.path),reachableFiles:v.reachableFiles,unmatchedReferences:v.unmatchedReferences,unreadableFiles:v.unreadableFiles,sharedFiles:v.sharedFiles}));
 const references=dep.edges.filter(e=>e.status!=='matched').map(e=>({id:e.index,reference:e.reference,status:e.status,from:relative(e.from),variants:e.affectedVariants.map(relative)}));
 const unreadable=dep.nodes.filter(n=>n.status==='invalid-or-unsupported').map(n=>({path:relative(n.path),variants:n.affectedVariants.map(relative)}));
 // Index digest describes the supplied relative paths, sizes and byte hashes,
 // not an authenticated archive or real source. Incomplete gate is intentional.
 const sourceDigest=inv.indexDigest;
 const input={scope,sourceDigest,gate:'fixture-incomplete',observations:MODULES.map(moduleId=>({
  moduleId,ruleVersion:'2.1.0',sourceDigest,state:'incomplete',
  evidence:moduleId==='structure'?[{game:'omsi',signal:'structural'}]:[]
 }))};
 const snapshot=createFixtureSnapshot(input),p=projectFixtureSnapshot(input,'diagnostics');
 if(p.snapshotId!==snapshot.snapshotId||p.status!=='incomplete'||p.gameCandidate!==null||p.operationsEnabled!==false)fail();
 const diagnostic={snapshotId:p.snapshotId,sourceDigest,status:p.status,gameCandidate:p.gameCandidate,gate:snapshot.gate,
  compatibility:p.compatibility,missingModules:p.missingModules,observations:p.observations.map(({moduleId,ruleVersion,state,evidence})=>({moduleId,ruleVersion,state,evidence})),operationsEnabled:false};
 const provenance={sourceKind:'fixed-fixture-buffers',sourceDigest,inventoryDigest:inv.inventoryDigest,analysisDigest,
  snapshotId:snapshot.snapshotId,sourceAuthenticityVerified:false,author:null,version:null,mediaStatus:'not-inspected'};
 const result={scope,diagnostic,provenance,categoryCandidate:'vehicle',categoryBasis:'fixture-layout',inventoryDigest:inv.inventoryDigest,analysisDigest,
  files:pkg.files,bytes:pkg.bytes,variants,references,unreadable,sharedFiles:dep.summary.sharedFiles,unreachedFiles:dep.unreachedSelectedFiles.length,
  realReadsPerformed:false,compatibilityVerified:false,scriptsExecuted:false,operationsEnabled:false};
 return Object.freeze({...result,projectionDigest:sha(result)});
}
