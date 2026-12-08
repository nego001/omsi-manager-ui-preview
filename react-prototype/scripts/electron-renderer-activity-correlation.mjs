// F4.08A.4: bounded kernel CPU-accounting correlation for a targeted renderer workload.
// Supplemental causal evidence only; no process title relaxation, no sandbox qualification.
import {open} from 'node:fs/promises';
import {parseM50ProcStartTick} from './auto-x11-m50-process-continuity.mjs';
const refuse=()=>{throw Error('NEGRESCO_RENDERER_ACTIVITY_REFUSED');};
const pidOK=p=>Number.isSafeInteger(p)&&p>1&&p<=2147483647;
const proofs=new WeakMap();
export function parseProcessCpuSample(raw,pid){
 const birth=parseM50ProcStartTick(raw,pid);
 const columns=raw.slice(raw.lastIndexOf(') ')+2,-1).split(/\s+/);
 // fields 14/15: utime/stime. Field 22: starttime. Keep ticks as BigInt.
 if(['Z','X','x'].includes(columns[0])||![columns[11],columns[12]].every(v=>typeof v==='string'&&/^[0-9]{1,20}$/.test(v)))refuse();
 return {birth,ticks:BigInt(columns[11])+BigInt(columns[12])};
}
async function sample(pid){
 let f;
 try{
  f=await open('/proc/'+pid+'/stat','r');
  const b=Buffer.alloc(4097);let n=0;
  while(n<b.length){const {bytesRead}=await f.read(b,n,b.length-n,null);if(!bytesRead)break;n+=bytesRead;}
  if(n>4096)refuse();
  return parseProcessCpuSample(b.subarray(0,n).toString('utf8'),pid);
 }catch{refuse();}
 finally{if(f)await f.close();}
}
export async function beginRendererActivitySample(mainPid,rendererPid){
 if(process.platform!=='linux'||process.getuid?.()===0||!pidOK(mainPid)||!pidOK(rendererPid)||mainPid===rendererPid)refuse();
 const [main,renderer]=await Promise.all([sample(mainPid),sample(rendererPid)]);
 const token=Object.freeze({kind:'renderer-activity-sample'});
 proofs.set(token,{mainPid,rendererPid,main,renderer});return token;
}
export function compareCpuSamples(before,after){
 if(!before||!after||before.birth!==after.birth||typeof before.ticks!=='bigint'||typeof after.ticks!=='bigint'||
 before.ticks<0n||after.ticks<before.ticks)refuse();
 const delta=after.ticks-before.ticks;
 if(delta>1000000n)refuse();return delta;
}
export async function finishRendererActivitySample(token,mainPid,rendererPid){
 const p=token&&proofs.get(token);if(token)proofs.delete(token);
 if(!p||p.mainPid!==mainPid||p.rendererPid!==rendererPid)refuse();
 const [main,renderer]=await Promise.all([sample(mainPid),sample(rendererPid)]);
 return Object.freeze({mainTicks:Number(compareCpuSamples(p.main,main)),rendererTicks:Number(compareCpuSamples(p.renderer,renderer))});
}
function validDelta(v){
 return v&&['mainTicks','rendererTicks'].every(k=>Number.isSafeInteger(v[k])&&v[k]>=0&&v[k]<=1000000);
}
export function classifyRendererActivity(trials,metricSampleMatched){
 if(!Array.isArray(trials)||trials.length!==2||typeof metricSampleMatched!=='boolean'||
 trials.some(t=>!t||!validDelta(t.idle)||!validDelta(t.active)||typeof t.workloadCompleted!=='boolean'))refuse();
 const categories=trials.map(t=>{
  if(!t.workloadCompleted)return 'workload-incomplete';
  // Require a meaningful rise over idle and over simultaneous main-process activity.
  const rise=t.active.rendererTicks-t.idle.rendererTicks;
  if(rise<5)return 'renderer-rise-inconclusive';
  if(t.active.rendererTicks<2*Math.max(1,t.active.mainTicks))return 'main-activity-not-distinguished';
  return 'targeted-renderer-activity-correlated';
 });
 return Object.freeze({schema:'NEGRESCO_RENDERER_ACTIVITY_CORRELATION_V1',trials:2,
  trialCategories:Object.freeze(categories),electronMetricSampleMatched:metricSampleMatched,
  category:metricSampleMatched&&categories.every(c=>c==='targeted-renderer-activity-correlated')?
   'repeated-targeted-activity-correlated':'activity-correlation-incomplete',
  sampledCpuAccountingOnly:true,exclusiveProcessExecutionProven:false,rendererIdentityCertified:false,
  fullElectronSandboxCertified:false,originalGateWaived:false,rawProcessDataExposed:false,hostPolicyChanged:false,operationsEnabled:false});
}
