// F4.08A.2: read-only native main/renderer thread and process-title comparison.
// Names are mutable and markers inside a title are not argv. Never qualify a sandbox.
import {open} from 'node:fs/promises';
import {parseM50ProcStartTick} from './auto-x11-m50-process-continuity.mjs';
const refuse=()=>{throw Error('NEGRESCO_RENDERER_THREAD_OBSERVATION_REFUSED');};
const pidOK=p=>Number.isSafeInteger(p)&&p>1&&p<=2147483647;
async function bounded(path,max){
 let f;
 try{
  f=await open(path,'r');const b=Buffer.alloc(max+1);let n=0;
  while(n<b.length){const {bytesRead}=await f.read(b,n,b.length-n,null);if(!bytesRead)break;n+=bytesRead;}
  if(n>max)refuse();return b.subarray(0,n);
 }finally{if(f)await f.close();}
}
function nameCategory(name){
 if(typeof name!=='string'||name.length<1||Buffer.byteLength(name)>15||/[\0\r\n]/.test(name))return 'unavailable';
 if(name==='CrRendererMain')return 'chromium-renderer-main';
 if(name==='CrBrowserMain')return 'chromium-browser-main';
 if(name==='CrGpuMain')return 'chromium-gpu-main';
 if(name==='CrUtilityMain')return 'chromium-utility-main';
 return 'other';
}
function statusField(status,name){
 if(typeof status!=='string'||status.length>65536||status.includes('\0')||status.includes('\r'))refuse();
 const lines=status.split('\n').filter(l=>l.startsWith(name+':'));
 if(lines.length!==1)refuse();return lines[0].slice(name.length+1).trim();
}
export function classifyLeaderSample(pid,comm,status){
 if(!pidOK(pid)||typeof comm!=='string'||!comm.endsWith('\n')||comm.length>32)refuse();
 const name=comm.slice(0,-1);
 if(statusField(status,'Pid')!==String(pid)||statusField(status,'Tgid')!==String(pid)||
    statusField(status,'Name')!==name||nameCategory(name)==='unavailable')refuse();
 const seccomp=statusField(status,'Seccomp'),nnp=statusField(status,'NoNewPrivs');
 if(!['0','1','2'].includes(seccomp)||!['0','1'].includes(nnp))refuse();
 return Object.freeze({nameCategory:nameCategory(name),leaderFieldsMatched:true,seccomp:seccomp==='2'?'filter':seccomp==='1'?'strict':'off',
  noNewPrivs:nnp==='1'?'enabled':'disabled'});
}
export function classifyProcessTitle(bytes){
 const unavailable={shape:'unavailable',roleMarker:'unknown',knownBypassMarkerObserved:false};
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>65536||bytes.at(-1)!==0)return Object.freeze(unavailable);
 const argv=bytes.toString('utf8').split('\0');argv.pop();
 if(!argv[0]||argv.some(a=>!a))return Object.freeze(unavailable);
 // Scan text markers only: neither whitespace nor quotes reconstruct original argv.
 const parts=argv.flatMap(a=>a.split(/[ \t\r\n]+/)).filter(Boolean);
 const roles=parts.filter(a=>a.startsWith('--type='));
 const roleMarker=roles.length>1?'multiple':roles.length===0?'none':
  ['renderer','zygote','gpu-process','utility'].includes(roles[0].slice(7))?roles[0].slice(7):'other';
 return Object.freeze({shape:argv.length===1?'single-argument':'multiple-arguments',roleMarker,
  knownBypassMarkerObserved:parts.some(a=>/^(?:--no-sandbox|--disable-setuid-sandbox|--disable-seccomp-filter-sandbox|--no-zygote|--single-process)(?:=|$)/.test(a))});
}
export function compareThreadObservations(main,renderer){
 if(!main||!renderer)refuse();
 const contrast=main.leader.nameCategory==='chromium-browser-main'&&renderer.leader.nameCategory==='chromium-renderer-main';
 const conflicting= ['chromium-renderer-main','chromium-gpu-main','chromium-utility-main'].includes(main.leader.nameCategory)||
 ['chromium-browser-main','chromium-gpu-main','chromium-utility-main'].includes(renderer.leader.nameCategory)||
 ['gpu-process','utility','other','multiple'].includes(renderer.title.roleMarker)||
 main.title.knownBypassMarkerObserved||renderer.title.knownBypassMarkerObserved;
 const continuity=main.birthMatched===true&&renderer.birthMatched===true;
 return Object.freeze({schema:'NEGRESCO_RENDERER_THREAD_OBSERVATION_V1',
  main:{...main.leader,title:main.title,birthMatched:main.birthMatched===true},
  renderer:{...renderer.leader,title:renderer.title,birthMatched:renderer.birthMatched===true},
  category:conflicting?'conflicting-role-or-bypass-marker':!continuity?'sample-continuity-incomplete':contrast?'contrasting-chromium-thread-labels':'thread-role-inconclusive',
  threadLabelsMutable:true,titleMarkersAreNotArgv:true,rendererIdentityCertified:false,fullElectronSandboxCertified:false,
  rawProcessDataExposed:false,hostPolicyChanged:false,originalGateWaived:false,operationsEnabled:false});
}
async function sample(pid){
 const base='/proc/'+pid,leader=base+'/task/'+pid;
 const birth=async()=>parseM50ProcStartTick((await bounded(base+'/stat',4096)).toString('utf8'),pid);
 const before=await birth();
 const [comm,status,cmdline]=await Promise.all([bounded(leader+'/comm',32),bounded(leader+'/status',65536),bounded(base+'/cmdline',65536)]);
 const after=await birth();
 return {leader:classifyLeaderSample(pid,comm.toString('utf8'),status.toString('utf8')),title:classifyProcessTitle(cmdline),birthMatched:before===after};
}
export async function observeRendererThreadRoles(mainPid,rendererPid){
 try{
  if(process.platform!=='linux'||process.getuid?.()===0||!pidOK(mainPid)||!pidOK(rendererPid)||mainPid===rendererPid)refuse();
  const [main,renderer]=await Promise.all([sample(mainPid),sample(rendererPid)]);
  return compareThreadObservations(main,renderer);
 }catch{refuse();}
}
