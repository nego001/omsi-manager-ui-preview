import {readFileSync} from 'node:fs';
import {reconcileFixtureOptimizationEvidence} from './omsi-optimization-closure.mjs';
const files=['linux','win32'].map(p=>'closure-evidence/'+p+'/optimization-evidence.json');
const bundles=files.map(f=>JSON.parse(readFileSync(f,'utf8')));
const r=reconcileFixtureOptimizationEvidence(bundles,process.env.GITHUB_SHA);
console.log('NEGRESCO_OPTIMIZATION_CLOSURE '+JSON.stringify(r));
