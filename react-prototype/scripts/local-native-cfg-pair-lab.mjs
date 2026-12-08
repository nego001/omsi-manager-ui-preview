// R05.3E: bounded isolated CFG pair publication lab. No Electron IPC or game path.
import {mkdtemp,realpath,lstat,open} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareLocalOmsiExport} from '../src/local-omsi-export.mjs';
import {MAX_LOCAL_CFG_BYTES} from '../src/local-omsi-cfg.mjs';
const refuse=()=>{throw Error('NATIVE_CFG_PAIR_REFUSED');};
const hash=b=>createHash('sha256').update(b).digest('hex');
const dirSame=(a,b)=>a.isDirectory()&&b.isDirectory()&&!a.isSymbolicLink()&&!b.isSymbolicLink()&&a.ino!==0&&a.dev===b.dev&&a.ino===b.ino;
const fileSame=(a,b)=>a.isFile()&&b.isFile()&&!a.isSymbolicLink()&&!b.isSymbolicLink()&&a.ino!==0&&a.dev===b.dev&&a.ino===b.ino&&a.nlink===1&&b.nlink===1;
function copyPatches(patches){
 if(!Array.isArray(patches)||patches.length<1||patches.length>512)refuse();
 return Array.from(patches,p=>{
  if(!p||Object.getPrototypeOf(p)!==Object.prototype||Reflect.ownKeys(p).length!==2)refuse();
  const l=Object.getOwnPropertyDescriptor(p,'line'),v=Object.getOwnPropertyDescriptor(p,'value');
  if(!l?.enumerable||!v?.enumerable||!Object.hasOwn(l,'value')||!Object.hasOwn(v,'value')||!Number.isSafeInteger(l.value)||typeof v.value!=='string'||v.value.length>64)refuse();
  return {line:l.value,value:v.value};
 });
}
export async function rehearseNativeCfgPair({trustedRoot,bytes,encoding,patches,choose,isCurrent}){
 if(typeof trustedRoot!=='string'||!isAbsolute(trustedRoot)||!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>MAX_LOCAL_CFG_BYTES||typeof choose!=='function'||typeof isCurrent!=='function'||!isCurrent())refuse();
 const original=bytes.slice(0),edits=copyPatches(patches);
 const bundle=await prepareLocalOmsiExport('sound.cfg',original,encoding,edits);
 const backup=Buffer.from(bundle.backup),candidate=Buffer.from(bundle.candidate);
 if(hash(backup)!==bundle.backupSha256||hash(candidate)!==bundle.candidateSha256||!isCurrent())refuse();
 const root=await realpath(trustedRoot),rootId=await lstat(root);
 if(!rootId.isDirectory()||rootId.isSymbolicLink()||!isCurrent())refuse();
 const dir=await mkdtemp(join(root,'negresco-cfg-pair-')),dirId=await lstat(dir);
 const backupPath=join(dir,'original-backup.cfg'),candidatePath=join(dir,'edited-candidate.cfg');
 let backupWritten=false,candidateWritten=false;
 async function current(){
  if(!isCurrent()||!dirSame(rootId,await lstat(root))||!dirSame(dirId,await lstat(dir))||(await realpath(dir))!==dir)refuse();
 }
 async function verifyHandle(file,p,expected,size){
  await current();const stat=await file.stat(),entry=await lstat(p);
  if(!fileSame(stat,entry)||stat.size!==size||entry.size!==size)refuse();
  const b=Buffer.alloc(size);let at=0;
  while(at<size){const {bytesRead}=await file.read(b,at,size-at,at);if(bytesRead<=0)refuse();at+=bytesRead;}
  if(hash(b)!==expected)refuse();
  await current();const after=await file.stat(),named=await lstat(p);
  if(!fileSame(stat,after)||!fileSame(stat,named)||after.size!==size||named.size!==size||stat.mtimeMs!==after.mtimeMs||stat.ctimeMs!==after.ctimeMs)refuse();
 }
 async function publish(p,buf,expected,beforeWrite=async()=>{}){
  await current();const f=await open(p,'wx+',0o600);
  try{await current();await beforeWrite();await current();await f.writeFile(buf);await f.sync();await verifyHandle(f,p,expected,buf.length);}
  finally{await f.close();}
 }
 async function verifyBackup(){
  await current();const entry=await lstat(backupPath);
  if(!entry.isFile()||entry.isSymbolicLink()||entry.nlink!==1||entry.size!==backup.length)refuse();
  const f=await open(backupPath,'r');
  try{if(!fileSame(entry,await f.stat()))refuse();await verifyHandle(f,backupPath,bundle.backupSha256,backup.length);}
  finally{await f.close();}
 }
 async function select(kind,p,buf,digest){
  await current();const result=await choose(Object.freeze({kind,defaultPath:p,bytes:buf.length,sha256:digest}));
  await current();if(result===null)return false;if(result!==p)refuse();return true;
 }
 const receipt=status=>Object.freeze({status,backupWritten,candidateWritten,backupSha256:bundle.backupSha256,candidateSha256:bundle.candidateSha256,sourceModified:false,operationsEnabled:false,gameWriteAuthorized:false});
 try{
  if(!await select('original-backup',backupPath,backup,bundle.backupSha256))return receipt('cancelled');
  await publish(backupPath,backup,bundle.backupSha256);backupWritten=true;
  await verifyBackup();
  if(!await select('edited-candidate',candidatePath,candidate,bundle.candidateSha256))return receipt('cancelled');
  // Re-open and hash the stored backup after candidate consent and immediately before writing candidate.
  await verifyBackup();
  await publish(candidatePath,candidate,bundle.candidateSha256,verifyBackup);
  candidateWritten=true;
  await verifyBackup();await current();
  return receipt('verified-pair');
 }catch{refuse();}
 // No cleanup through possibly changed namespace. Lab owner can inspect incomplete copies.
}
