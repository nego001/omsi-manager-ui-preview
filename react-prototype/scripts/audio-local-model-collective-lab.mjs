// Explicit operator run on an authored synthetic comparison; no private files.
import {buildLocalComparison} from '../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from './sound-comparison-fixture.mjs';
import {reviewWithLocalModel} from './audio-local-model-collective.mjs';
const args=process.argv.slice(2),controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{
 if(args.length!==3||args[0]!=='--digest'||!/^[a-f0-9]{64}$/.test(args[1])||args[2]!=='--approve-local-daemon')throw Error('REFUSED');
 const context={route:'comparison',guide:null,desktop:false,wavLoaded:false,comparison:await buildLocalComparison(createComparisonFixture(2,1))};
 const result=await reviewWithLocalModel(()=>context,{digest:args[1],operatorApproved:true,signal:controller.signal});
 console.log(JSON.stringify({...result,fixture:'synthetic-comparison',physicalDeviceQualified:false},null,2));
 if(result.review.contradictionCount||result.review.unresolvedCount)process.exitCode=3;
}catch{console.error('Collective model lab refused or cancelled. Provide --digest FULL_SHA256 --approve-local-daemon with a reviewed local Ollama daemon.');process.exitCode=2;}
finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
