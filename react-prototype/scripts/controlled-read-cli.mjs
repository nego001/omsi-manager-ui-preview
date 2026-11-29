import {createControlledFixtureRead} from './controlled-read.mjs';
const entries=()=>[{path:'Vehicles/Fixture/a.bus',kind:'file',bytes:Buffer.from('fixture')},{path:'Vehicles/Fixture/b.osc',kind:'file',bytes:Buffer.from('{frame}\n{end}\n')}];
const input={scope:'synthetic-fixture',platform:process.platform,entries:entries(),requests:[{path:'Vehicles/Fixture/a.bus',operation:'metadata',maxBytes:0},{path:'Vehicles/Fixture/b.osc',operation:'read-bytes',maxBytes:32}],limits:{maxEntries:4,maxTotalBytes:64,maxFileBytes:32,maxDepth:8}};
const c=createControlledFixtureRead(input),r=c.execute(entries()),d=createControlledFixtureRead(input);
const changed=entries();changed[0].bytes[0]=0;let refused=false;try{d.execute(changed);}catch{refused=true;}
if(!refused||d.status().state!=='refused'||r.operationsEnabled!==false||r.realReadsPerformed!==false)throw Error('CONTROLLED_READ_UNEXPECTED');
console.log('NEGRESCO_CONTROLLED_READ_CONTRACT '+JSON.stringify({requests:r.results.length,readBytes:r.readBytes,indexDigest:r.indexDigest,planDigest:r.planDigest,readDigest:r.readDigest,mutationRefused:refused,refusedState:d.status().state,operationsEnabled:false}));
