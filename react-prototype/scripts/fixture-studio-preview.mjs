// Build-only fixed resource corpus. Independent from the dependency/workspace fixture.
import {createHash} from 'node:crypto';
import {buildFixtureIndex} from './negresco-reader/index.mjs';
import {analyzeFixtureOmsiAssets} from './negresco-mod-lab/omsi-assets.mjs';
import {inventoryFixtureOmsiMod} from './negresco-mod-lab/omsi-inventory.mjs';
const scope='synthetic-fixture',pkg='Vehicles/StudioFixture';
const sha=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
function dds(){const b=Buffer.alloc(136);b.write('DDS ');for(const [o,v] of [[4,124],[8,0x81007],[12,4],[16,4],[20,8],[28,1],[76,32],[80,4],[108,0x1000]])b.writeUInt32LE(v,o);b.write('DXT1',84);return b;}
function wav(){const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(44100,24);b.writeUInt32LE(176400,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);return b;}
function o3d(){const n=Buffer.from('body.dds');return Buffer.concat([Buffer.from([0x84,0x19,1,0x17,1,0]),Buffer.alloc(32),Buffer.from([0x49,1,0]),Buffer.alloc(8),Buffer.from([0x26,1,0]),Buffer.alloc(44),Buffer.from([n.length]),n,Buffer.from([0x79]),Buffer.alloc(64)]);}
const f=(path,bytes,cfgKind=null)=>({path:pkg+'/'+path,bytes:Buffer.from(bytes),cfgKind});
export function buildFixtureStudioPreview(){
 const files=[f('a.bus','[model]\nModel/a.cfg\n[sound]\nSound/a.cfg'),f('b.bus','[model]\nModel/a.cfg'),
 f('Model/a.cfg','[mesh]\nbody.o3d','model'),f('Model/body.o3d',o3d()),f('Texture/body.dds',dds()),f('Texture/copy.dds',dds()),
 f('Sound/a.cfg','[sound]\nengine.wav','sound'),f('Sound/engine.wav',wav()),f('Sound/broken.wav',Buffer.alloc(1))];
 const entries=files.map(({path,bytes})=>({path,bytes,kind:'file'}));
 const index=buildFixtureIndex({scope,entries,limits:{maxEntries:32,maxNodes:128,maxDepth:16,maxBytes:65536,maxEntryBytes:65536}});
 const inv=inventoryFixtureOmsiMod({scope,entries,maxReportBytes:262144});
 const r=analyzeFixtureOmsiAssets({scope,packagePath:pkg,files,encoding:'utf-8',textureRoots:[pkg+'/Texture'],limits:{maxDependencies:128,maxFindings:128,maxReportBytes:262144},thresholds:{triangles:1,texturePixels:16,audioStoredBytes:48}});
 const {analysisDigest,...body}=r;
 const fail=()=>{throw Error('FIXTURE_STUDIO_REFUSED');};
 if(analysisDigest!==sha(body)||r.inventoryDigest!==inv.inventoryDigest||inv.indexDigest!==index.indexDigest||
 r.operationsEnabled!==false||r.realReadsPerformed!==false||r.runtimeMemoryVerified!==false||r.safeDeletionVerified!==false||r.compatibilityVerified!==false)fail();
 const rel=p=>{if(typeof p!=='string'||!p.startsWith(pkg+'/'))fail();return p.slice(pkg.length+1);};
 const assets=r.assets.map(a=>{
  const source=index.entries.find(e=>e.path===a.path);
  if(!source||source.contentDigest!==a.sha256||source.size!==a.size)fail();
  return {path:rel(a.path),sha256:a.sha256,size:a.size,category:a.category,format:a.format,status:a.status,metrics:a.metrics,reachability:a.reachability,affectedVariants:a.affectedVariants.map(rel)};
 });
 const result={schema:'negresco.fixture-studio-preview.v1',scope,sourceDigest:index.indexDigest,inventoryDigest:inv.inventoryDigest,analysisDigest,
  assets,summary:r.summary,duplicates:r.duplicates.map(d=>({paths:d.paths.map(rel),sha256:d.sha256,repeatedContentBytes:d.repeatedContentBytes,safeToDeleteVerified:false})),
  estimatePolicy:r.estimatePolicy,sourceAuthenticityVerified:false,runtimeMemoryVerified:false,compatibilityVerified:false,realReadsPerformed:false,operationsEnabled:false};
 return freeze({...result,projectionDigest:sha(result)});
}
