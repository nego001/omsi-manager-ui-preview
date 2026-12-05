import {runControlledFixtureAnalysis} from './controlled-analysis.mjs';
import {createFixtureBenchmarkWorkload} from './negresco-mod-lab/omsi-benchmark.mjs';
for(const size of ['small','medium','large']){
 const {request}=createFixtureBenchmarkWorkload(size,'unified-analysis');
 const {scope,files,...analysis}=request.input;
 const r=runControlledFixtureAnalysis({scope,platform:process.platform,selectedFiles:files,observedFiles:files.map(f=>({...f,bytes:Buffer.from(f.bytes)})),analysis});
 console.log('NEGRESCO_CONTROLLED_ANALYSIS_CONTRACT '+JSON.stringify({size,files:r.read.files,readBytes:r.read.readBytes,indexDigest:r.read.indexDigest,reportDigest:r.reportDigest,wireSha256:r.wireSha256,integrationDigest:r.integrationDigest,inventoryBoundToRead:r.inventoryBoundToRead,reportRecomputed:r.reportRecomputed,operationsEnabled:r.operationsEnabled}));
}
