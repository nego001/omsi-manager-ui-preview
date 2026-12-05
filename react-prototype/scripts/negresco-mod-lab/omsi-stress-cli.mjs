import {stressFixtureCaches,stressFixtureMembership,stressFixtureWorkers} from './omsi-stress.mjs';
const scope='synthetic-fixture';
const cache=stressFixtureCaches({scope,seed:20261129,steps:128,maxEntries:3,maxRetainedBytes:262144});
const membership=stressFixtureMembership({scope,seed:20261129,roots:32,rows:24576});
const workers=await stressFixtureWorkers({scope,cancellations:4,maxWorkers:4});
console.log('NEGRESCO_STRESS_EVIDENCE '+JSON.stringify({revision:process.env.GITHUB_SHA??null,platform:process.platform,node:process.version,cache:{steps:cache.steps,summary:cache.summary,cacheBeforeClose:cache.cacheBeforeClose,incrementalBeforeClose:cache.incrementalBeforeClose,digest:cache.stressDigest},membership:{roots:membership.roots,rows:membership.rows,memberships:membership.memberships,digest:membership.stressDigest},workers:{cancellations:workers.cancellations.length,failedBatch:workers.failedBatch.state,recovery:workers.recovery,digest:workers.stressDigest},operationsEnabled:false}));
