// F4.07A.1: privacy-safe supplemental diagnostics on an already refused renderer probe.
// Never feeds the admission classifier; no path/argv/PID/start tick returned.
import {open,readlink} from 'node:fs/promises';
import {basename} from 'node:path';
const validPid=p=>Number.isSafeInteger(p)&&p>1&&p<=2147483647;
const proofs=new WeakMap();
const unavailable='unavailable';
async function boundedRead(path,limit){
 let f;
 try{
  f=await open(path,'r');
  const b=Buffer.alloc(limit+1);let offset=0;
  while(offset<b.length){const {bytesRead}=await f.read(b,offset,b.length-offset,null);if(!bytesRead)break;offset+=bytesRead;}
  return offset>limit?null:b.subarray(0,offset);
 }catch{return null;}
 finally{if(f)await f.close().catch(()=>{});}
}
function birth(raw,pid){
 if(!validPid(pid)||typeof raw!=='string'||raw.length>4096||!raw.endsWith('\n')||/[\0\r]/.test(raw))return null;
 const prefix=String(pid)+' (',end=raw.lastIndexOf(') ');
 if(!raw.startsWith(prefix)||end<=prefix.length||end>512||raw.slice(prefix.length,end).includes('\n'))return null;
 const tail=raw.slice(end+2,-1);
 if(!tail||/^\s|\s$|\n/.test(tail))return null;
 const fields=tail.split(/\s+/);
 return fields.length>=20&&fields.length<=128&&/^[A-Za-z]$/.test(fields[0])&&/^[0-9]{1,20}$/.test(fields[19])&&/[1-9]/.test(fields[19])?fields[19]:null;
}
function field(raw,name,allowed){
 if(typeof raw!=='string'||raw.length>65536)return unavailable;
 const all=raw.split('\n').filter(l=>l.startsWith(name+':'));
 if(all.length!==1)return 'unknown';
 const value=all[0].slice(name.length+1).trim();
 return allowed.includes(value)?value:'unknown';
}
export function classifyRendererRefusalDiagnostic(input){
 const {pid,before,after,exe,status,retryCmdline}=input;
 const a=birth(before,pid),b=birth(after,pid);
 const continuity=!a||!b?unavailable:a===b?'matched-samples':'changed';
 const exeCategory=typeof exe!=='string'||exe.length>4096?unavailable:
  basename(exe)==='OMSI-Manager-Preview'?'expected-basename':
  basename(exe)==='OMSI-Manager-Preview (deleted)'?'expected-basename-deleted':'other-basename';
 const seccomp=field(status,'Seccomp',['0','1','2']),nnp=field(status,'NoNewPrivs',['0','1']);
 let retryShape=unavailable;
 if(Buffer.isBuffer(retryCmdline)){
  if(retryCmdline.length===0)retryShape='empty';
  else if(retryCmdline.length>65536)retryShape='oversized';
  else if(retryCmdline.at(-1)!==0)retryShape='missing-terminal-nul';
  else{
   const parts=retryCmdline.toString('utf8').split('\0');parts.pop();
   retryShape=!parts[0]?'empty-executable':parts.length===1?'single-argument':
    parts.some(v=>!v)?'empty-argument-present':'multiple-nonempty-arguments';
  }
 }
 return Object.freeze({schema:'NEGRESCO_RENDERER_REFUSAL_DIAGNOSTIC_V1',continuity,exeCategory,retryShape,
  seccomp:seccomp==='2'?'filter':seccomp==='1'?'strict':seccomp==='0'?'off':seccomp,
  noNewPrivs:nnp==='1'?'enabled':nnp==='0'?'disabled':nnp,
  originalRefusalPreserved:true,rendererIdentityCertified:false,fullElectronSandboxCertified:false,
  rawProcessDataExposed:false,hostPolicyChanged:false,operationsEnabled:false});
}
export async function readRendererDiagnosticStart(pid){
 if(process.platform!=='linux'||process.getuid?.()===0||!validPid(pid))return null;
 const raw=await boundedRead('/proc/'+pid+'/stat',4096);
 if(!raw||!birth(raw.toString('utf8'),pid))return null;
 const token=Object.freeze({kind:'renderer-refusal-diagnostic-start'});
 proofs.set(token,{pid,stat:raw.toString('utf8')});
 return token;
}
export async function collectRendererRefusalDiagnostic(pid,token){
 if(process.platform!=='linux'||process.getuid?.()===0||!validPid(pid))return null;
 const start=token&&proofs.get(token);
 if(token)proofs.delete(token);
 if(start&&start.pid!==pid)return null;
 const root='/proc/'+pid;
 const [exe,status,retryCmdline]=await Promise.all([
  readlink(root+'/exe').catch(()=>null),boundedRead(root+'/status',65536),boundedRead(root+'/cmdline',65536)
 ]);
 const after=await boundedRead(root+'/stat',4096);
 return classifyRendererRefusalDiagnostic({pid,before:start?.stat??null,after:after?.toString('utf8')??null,
  exe,status:status?.toString('utf8')??null,retryCmdline});
}
