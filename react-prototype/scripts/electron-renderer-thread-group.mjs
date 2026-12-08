// F4.08A.3: bounded read-only thread-group security sampling. Not sandbox attestation.
import {open,opendir} from 'node:fs/promises';
import {parseM50ProcStartTick} from './auto-x11-m50-process-continuity.mjs';
import {classifyM49ProcStatus} from './auto-x11-m49-renderer-privilege.mjs';
const refuse=()=>{throw Error('NEGRESCO_RENDERER_GROUP_OBSERVATION_REFUSED');};
const valid=n=>Number.isSafeInteger(n)&&n>1&&n<=2147483647;
export const MAX_THREADS=128;
const switches=Object.freeze(['no-sandbox','disable-setuid-sandbox','disable-seccomp-filter-sandbox','no-zygote','single-process','disable-web-security']);
async function bounded(path,max){
 let f;
 try{
  f=await open(path,'r');const b=Buffer.alloc(max+1);let n=0;
  while(n<b.length){const {bytesRead}=await f.read(b,n,b.length-n,null);if(!bytesRead)break;n+=bytesRead;}
  if(n>max)refuse();return b.subarray(0,n).toString('utf8');
 }finally{if(f)await f.close();}
}
function ids(v){
 if(!Array.isArray(v)||v.length<1||v.length>MAX_THREADS||v.some(x=>!valid(x))||new Set(v).size!==v.length)refuse();
 return [...v].sort((a,b)=>a-b);
}
function field(raw,name){
 const lines=raw.split('\n').filter(l=>l.startsWith(name+':'));
 if(lines.length!==1)refuse();return lines[0].slice(name.length+1).trim();
}
export function classifyThreadStatus(raw,pid,tid){
 if(!valid(pid)||!valid(tid)||typeof raw!=='string'||raw.length>65536||/[\0\r]/.test(raw)||
 field(raw,'Tgid')!==String(pid)||field(raw,'Pid')!==String(tid))refuse();
 const s=field(raw,'Seccomp'),n=field(raw,'NoNewPrivs');
 if(!['0','1','2'].includes(s)||!['0','1'].includes(n))refuse();
 if(s!=='2'||n!=='1')return 'kernel-flags-incomplete';
 const p=classifyM49ProcStatus(raw);
 return p.effectiveCapabilities==='none'&&p.permittedCapabilities==='none'&&p.ambientCapabilities==='none'&&
 p.tracer==='not-traced'&&p.seccompFilters==='positive'?'restricted':'privilege-or-filter-incomplete';
}
export function summarizeThreadGroup(pid,before,after,rows,birthMatched){
 const a=ids(before),b=ids(after);
 if(!valid(pid)||!a.includes(pid)||!b.includes(pid)||!Array.isArray(rows)||rows.length!==a.length||
 typeof birthMatched!=='boolean'||new Set(rows.map(r=>r.tid)).size!==a.length||
 rows.some(r=>!a.includes(r.tid)||!['restricted','kernel-flags-incomplete','privilege-or-filter-incomplete','unavailable'].includes(r.category)))refuse();
 const stable=JSON.stringify(a)===JSON.stringify(b)&&birthMatched;
 const count=k=>rows.filter(r=>r.category===k).length;
 return Object.freeze({schema:'NEGRESCO_RENDERER_THREAD_GROUP_V1',sampledThreads:a.length,
  restrictedThreads:count('restricted'),kernelFlagsIncomplete:count('kernel-flags-incomplete'),
  privilegeOrFilterIncomplete:count('privilege-or-filter-incomplete'),unavailableThreads:count('unavailable'),
  stableSampledMembership:stable,category:stable&&count('restricted')===a.length?'all-sampled-threads-restricted':'incomplete-or-changing-thread-group',
  fullElectronSandboxCertified:false,rendererIdentityCertified:false,originalGateWaived:false,rawProcessDataExposed:false,operationsEnabled:false});
}
async function taskIds(pid){
 const d=await opendir('/proc/'+pid+'/task');const out=[];
 for await(const e of d){
  if(!/^[1-9][0-9]{0,9}$/.test(e.name)||out.length===MAX_THREADS)refuse();
  out.push(Number(e.name));
 }
 return ids(out);
}
export async function observeRendererThreadGroup(pid){
 try{
  if(process.platform!=='linux'||process.getuid?.()===0||!valid(pid))refuse();
  const birth=async()=>parseM50ProcStartTick(await bounded('/proc/'+pid+'/stat',4096),pid);
  const start=await birth(),before=await taskIds(pid),rows=[];
  for(const tid of before){
   let category='unavailable';
   try{category=classifyThreadStatus(await bounded('/proc/'+pid+'/task/'+tid+'/status',65536),pid,tid);}catch{}
   rows.push({tid,category});
  }
  const after=await taskIds(pid),end=await birth();
  return summarizeThreadGroup(pid,before,after,rows,start===end);
 }catch{refuse();}
}
// Input is collected by the trusted main-process test harness, not the renderer.
export function classifyWindowSecuritySample(v){
 const keys=['sandbox','contextIsolation','nodeIntegration','webSecurity','bypassSwitches'];
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length||
 keys.some(k=>{const d=Object.getOwnPropertyDescriptor(v,k);return !d||!Object.hasOwn(d,'value');}))refuse();
 if(!Array.isArray(v.bypassSwitches)||v.bypassSwitches.length!==switches.length||
 v.bypassSwitches.some(x=>typeof x!=='boolean'))refuse();
 const preferencesMatched=v.sandbox===true&&v.contextIsolation===true&&v.nodeIntegration===false&&v.webSecurity===true;
 return Object.freeze({preferencesMatched,knownMainBypassSwitchPresent:v.bypassSwitches.some(Boolean),
  category:preferencesMatched&&!v.bypassSwitches.some(Boolean)?'expected-main-configuration-observed':'configuration-incomplete-or-conflicting',
  nativeSandboxCertified:false,originalGateWaived:false,operationsEnabled:false});
}
