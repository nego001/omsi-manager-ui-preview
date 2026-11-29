// F4.08A.1: read-only process linkage experiment for the packaged Linux app.
// Supplemental observations only; never substitute for the strict kernel gate.
import {open,stat} from 'node:fs/promises';
import {parseM50ProcStartTick} from './auto-x11-m50-process-continuity.mjs';
import {classifyM49ProcStatus} from './auto-x11-m49-renderer-privilege.mjs';
const refuse=()=>{throw Error('NEGRESCO_RENDERER_LINKAGE_REFUSED');};
const pidOK=n=>Number.isSafeInteger(n)&&n>1&&n<=2147483647;
const MAX_CHAIN=8;
async function readBounded(path,max){
 let f;
 try{
  f=await open(path,'r');const b=Buffer.alloc(max+1);let n=0;
  while(n<b.length){const {bytesRead}=await f.read(b,n,b.length-n,null);if(!bytesRead)break;n+=bytesRead;}
  if(n>max)refuse();return b.subarray(0,n);
 }finally{if(f)await f.close();}
}
export function parseLinkageStat(raw,pid){
 const birth=parseM50ProcStartTick(raw,pid);
 const tail=raw.slice(raw.lastIndexOf(') ')+2,-1).split(/\s+/);
 if(!/^(0|[1-9][0-9]{0,9})$/.test(tail[1]))refuse();
 const parent=Number(tail[1]);if(parent>2147483647||parent===pid)refuse();
 return {pid,parent,birth,state:tail[0]};
}
export function classifyLinkageArgv(bytes){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>65536||bytes.at(-1)!==0)return 'unavailable';
 const argv=bytes.toString('utf8').split('\0');argv.pop();
 if(!argv[0])return 'unavailable';
 if(argv.some(a=>/^(?:--no-sandbox|--disable-setuid-sandbox|--disable-seccomp-filter-sandbox|--no-zygote|--single-process)(?:=|$)/.test(a)))return 'bypass-switch-observed';
 if(argv.length===1)return 'single-argument';
 if(argv.some(a=>!a))return 'ambiguous';
 return 'no-known-bypass-switch-observed';
}
function same(a,b){return a.pid===b.pid&&a.parent===b.parent&&a.birth===b.birth&&a.executable===b.executable;}
function validRow(v){return v&&pidOK(v.pid)&&Number.isSafeInteger(v.parent)&&v.parent>=0&&v.parent<=2147483647&&v.parent!==v.pid&&
 typeof v.birth==='string'&&/^[0-9]{1,20}$/.test(v.birth)&&/[1-9]/.test(v.birth)&&
 typeof v.executable==='string'&&/^[0-9]+:[1-9][0-9]*$/.test(v.executable)&&typeof v.state==='string'&&/^[A-Za-z]$/.test(v.state)&&!['Z','X','x'].includes(v.state);}
export function classifyRendererLinkage({mainPid,rendererPid,before,after,packageIdentity,mainArgv,rendererArgv,privilege}){
 if(!pidOK(mainPid)||!pidOK(rendererPid)||mainPid===rendererPid||!Array.isArray(before)||!Array.isArray(after)||
 before.length<2||before.length>MAX_CHAIN||before.length!==after.length||!before.every(validRow)||!after.every(validRow)||
 typeof packageIdentity!=='string'||!/^[0-9]+:[1-9][0-9]*$/.test(packageIdentity))refuse();
 if(before[0].pid!==rendererPid||before.at(-1).pid!==mainPid||new Set(before.map(r=>r.pid)).size!==before.length||
 before.slice(0,-1).some((r,i)=>r.parent!==before[i+1].pid))refuse();
 const stable=before.every((r,i)=>same(r,after[i]));
 const executableMatched=before.every(r=>r.executable===packageIdentity)&&after.every(r=>r.executable===packageIdentity);
 const main=classifyLinkageArgv(mainArgv),renderer=classifyLinkageArgv(rendererArgv);
 const restricted=privilege?.effectiveCapabilities==='none'&&privilege?.permittedCapabilities==='none'&&
 privilege?.ambientCapabilities==='none'&&privilege?.tracer==='not-traced'&&privilege?.seccompFilters==='positive';
 return Object.freeze({schema:'NEGRESCO_RENDERER_NATIVE_LINKAGE_V1',
  ancestorChainObserved:true,chainLength:before.length,sampledProcessContinuity:stable,
  packageExecutableIdentityMatched:executableMatched,mainCommandLineCategory:main,rendererCommandLineCategory:renderer,
  restrictedPrivilegeSample:restricted,
  category:stable&&executableMatched&&restricted&&main==='no-known-bypass-switch-observed'&&
   ['single-argument','no-known-bypass-switch-observed'].includes(renderer)?'consistent-supplemental-linkage':'incomplete-or-conflicting-linkage',
  originalGateWaived:false,rendererIdentityCertified:false,fullElectronSandboxCertified:false,packageAuthenticityVerified:false,
  rawProcessDataExposed:false,hostPolicyChanged:false,operationsEnabled:false});
}
async function identity(path){
 const s=await stat(path,{bigint:true});if(!s.isFile()||s.ino<=0n)refuse();return s.dev.toString()+':'+s.ino.toString();
}
async function processRow(pid){
 const raw=await readBounded('/proc/'+pid+'/stat',4096);
 const row=parseLinkageStat(raw.toString('utf8'),pid);
 return {...row,executable:await identity('/proc/'+pid+'/exe')};
}
export async function observePackagedRendererLinkage(mainPid,rendererPid,executable){
 try{
  if(process.platform!=='linux'||process.getuid?.()===0||!pidOK(mainPid)||!pidOK(rendererPid)||mainPid===rendererPid||
   typeof executable!=='string'||!executable.startsWith('/')||executable.length>4096)refuse();
  const packageIdentity=await identity(executable),before=[],seen=new Set();
  let pid=rendererPid;
  for(let i=0;i<MAX_CHAIN;i++){
   if(!pidOK(pid)||seen.has(pid))refuse();seen.add(pid);
   const r=await processRow(pid);before.push(r);
   if(pid===mainPid)break;pid=r.parent;
  }
  if(before.at(-1)?.pid!==mainPid)refuse();
  const [mainArgv,rendererArgv,status]=await Promise.all([
   readBounded('/proc/'+mainPid+'/cmdline',65536),readBounded('/proc/'+rendererPid+'/cmdline',65536),
   readBounded('/proc/'+rendererPid+'/status',65536)
  ]);
  let privilege=null;try{privilege=classifyM49ProcStatus(status.toString('utf8'));}catch{}
  const after=await Promise.all(before.map(r=>processRow(r.pid)));
  if(await identity(executable)!==packageIdentity)refuse();
  return classifyRendererLinkage({mainPid,rendererPid,before,after,packageIdentity,mainArgv,rendererArgv,privilege});
 }catch{refuse();}
}
