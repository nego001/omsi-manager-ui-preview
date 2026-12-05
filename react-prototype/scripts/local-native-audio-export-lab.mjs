// R05.3A: isolated native publication laboratory. NOT registered in Electron IPC.
import {mkdtemp,realpath,lstat,open,rmdir} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {inspectLocalPcmWav} from '../src/local-pcm-wav.mjs';
const fail=()=>{throw Error('NATIVE_AUDIO_EXPORT_REFUSED');};
const sha=b=>createHash('sha256').update(b).digest('hex');
const same=(a,b)=>a.isDirectory()&&b.isDirectory()&&!a.isSymbolicLink()&&!b.isSymbolicLink()&&a.dev===b.dev&&a.ino===b.ino&&a.ino!==0;
export async function rehearseNativeWavPublication({trustedRoot,bytes,expectedSha256,choose,isCurrent}){
 if(typeof trustedRoot!=='string'||!isAbsolute(trustedRoot)||typeof choose!=='function'||typeof isCurrent!=='function'||!isCurrent()||typeof expectedSha256!=='string'||!/^[a-f0-9]{64}$/.test(expectedSha256))fail();
 inspectLocalPcmWav(bytes);const snapshot=Buffer.from(new Uint8Array(bytes));if(sha(snapshot)!==expectedSha256)fail();
 const root=await realpath(trustedRoot),rootIdentity=await lstat(root);
 if(!rootIdentity.isDirectory()||rootIdentity.isSymbolicLink()||!isCurrent())fail();
 const dir=await mkdtemp(join(root,'negresco-audio-')),target=join(dir,'negresco-export.wav'),identity=await lstat(dir);
 let file=null,published=false;
 const current=async()=>isCurrent()&&same(rootIdentity,await lstat(root))&&same(identity,await lstat(dir))&&(await realpath(dir))===dir;
 try{
  if(!await current())fail();
  // Future adapter may call a native dialog here. The renderer never supplies a path.
  const selected=await choose(Object.freeze({defaultPath:target,extension:'wav'}));
  if(!await current())fail();
  if(selected===null)return Object.freeze({status:'cancelled',operationsEnabled:false});
  if(selected!==target)fail();
  file=await open(target,'wx+',0o600);
  if(!await current())fail();
  await file.writeFile(snapshot);await file.sync();
  if(!await current())fail();
  const stat=await file.stat();if(!stat.isFile()||stat.size!==snapshot.length||stat.nlink!==1)fail();
  const verified=Buffer.alloc(snapshot.length);let at=0;
  while(at<verified.length){const {bytesRead}=await file.read(verified,at,verified.length-at,at);if(!bytesRead)fail();at+=bytesRead;}
  if(sha(verified)!==expectedSha256||!await current())fail();
  const entry=await lstat(target);if(!entry.isFile()||entry.isSymbolicLink()||entry.dev!==stat.dev||entry.ino!==stat.ino)fail();
  await file.close();file=null;published=true;
  return Object.freeze({status:'verified-copy',bytes:stat.size,sha256:expectedSha256,outputPath:target,operationsEnabled:false});
 }finally{
  if(file)await file.close().catch(()=>{});
  // Do not unlink a path that might have been replaced. Failed nonempty directories are retained for manual lab inspection.
  if(!published){try{if(await current())await rmdir(dir);}catch{}}
 }
}
