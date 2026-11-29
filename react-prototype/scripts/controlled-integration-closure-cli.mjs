import {readFileSync} from 'node:fs';
import {collectControlledIntegrationBundle,reconcileControlledIntegrationWires} from './controlled-integration-closure.mjs';
const revision=process.env.GITHUB_SHA;
const historicalSnapshot=JSON.parse(readFileSync(new URL('../docs/evidence/F407A3-native-refusal-snapshot.json',import.meta.url),'utf8'));
const mode=process.argv[2];
if(mode==='collect'){
 const r=collectControlledIntegrationBundle({platform:process.platform,revision,historicalSnapshot});
 process.stdout.write(JSON.stringify(r));
}else if(mode==='reconcile'){
 const r=reconcileControlledIntegrationWires({revision,historicalSnapshot,linuxWire:readFileSync('closure-evidence/linux/integration-evidence.json','utf8'),windowsWire:readFileSync('closure-evidence/windows/integration-evidence.json','utf8')});
 console.log('NEGRESCO_CONTROLLED_INTEGRATION_CLOSURE '+JSON.stringify(r));
}else throw Error('CLOSURE_MODE_REFUSED');
