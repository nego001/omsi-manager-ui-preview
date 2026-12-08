// Operator-only benchmark wrapper. Does not start, configure, or kill the model daemon.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {evaluateLocalAudioModel} from './audio-local-model-evaluation.mjs';
import {observeResourceRun} from './audio-local-model-resources.mjs';
export function parseResourceLabArgs(args){
 if(!Array.isArray(args)||args.length<4||args.length>12||args[0]!=='--evaluate'||args[1]!=='--digest'||!(/^[0-9a-f]{64}$/.test(args[2]??''))||args[3]!=='--approve-local-daemon'||(args.length-4)%2)throw Error('RESOURCE_LAB_REFUSED');
 const pids=[];for(let i=4;i<args.length;i+=2){if(args[i]!=='--observe-pid'||!/^[1-9]\d{0,9}$/.test(args[i+1]??''))throw Error('RESOURCE_LAB_REFUSED');const pid=Number(args[i+1]);if(pid>2147483647||pids.includes(pid))throw Error('RESOURCE_LAB_REFUSED');pids.push(pid);}
 return {digest:args[2],operatorApproved:true,pids};
}
export async function runResourceLab(options,{signal,transport}={}){
 const {pids,...evaluation}=options;
 if(evaluation.operatorApproved!==true)throw Error('RESOURCE_LAB_REFUSED');
 const {result,resources}=await observeResourceRun(()=>evaluateLocalAudioModel({...evaluation,signal,...(transport?{transport}:{})}),{pids,signal});
 return {schemaVersion:1,evaluation:result,resources,modelInferenceVerified:false,daemonEgressVerified:false,resourceLimitsEnforced:false,limitations:['System-wide CPU includes other processes.','Sampling misses peaks between intervals; OS free memory is not available memory.','Client CPU/RSS is not model CPU/RSS. Selected Linux PIDs exclude descendants and do not prove daemon identity.','No model inference or simulator compatibility attestation.']};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const c=new AbortController(),stop=()=>c.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{const r=await runResourceLab(parseResourceLabArgs(process.argv.slice(2)),{signal:c.signal});process.stdout.write(JSON.stringify(r,null,2)+'\n');if(!r.evaluation.complete)process.exitCode=3;}
 catch{process.stderr.write('Resource lab refused or cancelled. Use --evaluate --digest FULL_SHA256 --approve-local-daemon [--observe-pid PID] (PID observation Linux only).\n');process.exitCode=2;}
 finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
