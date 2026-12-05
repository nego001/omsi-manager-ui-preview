// Fixed worker entrypoint; only predefined synthetic cases, no arbitrary source/path input.
import {parentPort,workerData} from 'node:worker_threads';
import {createFixtureBenchmarkWorkload} from './omsi-benchmark.mjs';
import {runFixtureModAnalysis} from './omsi-admission.mjs';
if(!parentPort||!workerData||!Number.isSafeInteger(workerData.id)||workerData.id<1||workerData.id>16||
 !['small','medium','large'].includes(workerData.size)||
 !['unified-analysis','revision-comparison'].includes(workerData.operation))throw Error('NEGRESCO_OMSI_WORKER_REFUSED');
const r=runFixtureModAnalysis(createFixtureBenchmarkWorkload(workerData.size,workerData.operation).request);
parentPort.postMessage({id:workerData.id,wire:r.reportWire,wireSha256:r.wireSha256,reportDigest:r.reportDigest});
parentPort.close();
