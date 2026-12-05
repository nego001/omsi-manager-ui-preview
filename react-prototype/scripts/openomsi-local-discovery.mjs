// Standalone, explicit local paths only. No launch, recursive scan, write or network.
import {open,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {inspectOpenOmsiHeader,parseOpenOmsiDiscovery} from '../src/openomsi-discovery.mjs';
const fail=()=>{throw Error('OPENOMSI_LOCAL_PROBE_REFUSED');};
async function marker(path,dir){
 try{const s=await lstat(path);return !s.isSymbolicLink()&&(dir?s.isDirectory():s.isFile())?'observed':'refused';}
 catch(e){return e?.code==='ENOENT'?'missing':'refused';}
}
export async function probeOpenOmsi(binaryPath,contentPath){
 if(!['linux','win32'].includes(process.platform)||typeof binaryPath!=='string'||typeof contentPath!=='string'||!binaryPath||!contentPath)fail();
 const binary=resolve(binaryPath),root=resolve(contentPath),name=basename(binary).toLowerCase();
 if(!['openomsi','openomsi.exe'].includes(name))fail();
 const rootStat=await lstat(root),before=await lstat(binary);
 if(!rootStat.isDirectory()||rootStat.isSymbolicLink()||!before.isFile()||before.isSymbolicLink())fail();
 const flags=constants.O_RDONLY|(process.platform==='linux'?(constants.O_NOFOLLOW|constants.O_NONBLOCK):0);
 const fd=await open(binary,flags);let header;
 try{
  const s=await fd.stat();if(!s.isFile()||s.dev!==before.dev||s.ino!==before.ino||s.size!==before.size)fail();
  const b=Buffer.alloc(Math.min(4096,s.size));const {bytesRead}=await fd.read(b,0,b.length,0);
  const after=await fd.stat(),named=await lstat(binary);
  if(bytesRead!==b.length||after.size!==s.size||after.mtimeMs!==s.mtimeMs||named.isSymbolicLink()||named.dev!==s.dev||named.ino!==s.ino)fail();
  header=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
 }finally{await fd.close();}
 const h=inspectOpenOmsiHeader(header);
 const content={omsiExe:await marker(join(root,'Omsi.exe'),false),maps:await marker(join(root,'maps'),true),vehicles:await marker(join(root,'Vehicles'),true)};
 const rootAfter=await lstat(root);if(rootAfter.isSymbolicLink()||rootAfter.dev!==rootStat.dev||rootAfter.ino!==rootStat.ino)fail();
 const hostMatch=h.architecture===process.arch&&(process.platform==='linux'&&h.format==='elf64'&&name==='openomsi'||process.platform==='win32'&&h.format==='pe64'&&name==='openomsi.exe');
 return parseOpenOmsiDiscovery(JSON.stringify({schema:'NEGRESCO_OPENOMSI_DISCOVERY_V1',host:process.platform,binary:{name,...h,headerBytes:header.byteLength,hostMatch,executeBit:process.platform==='linux'?Boolean(before.mode&0o111):null},content,runtimeStarted:false,versionVerified:false,liveTelemetryVerified:false,installationVerified:false}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const a=process.argv.slice(2);if(a.length!==4||a[0]!=='--binary'||a[2]!=='--content')fail();
  const result=await probeOpenOmsi(a[1],a[3]);process.stdout.write(JSON.stringify(result,null,2)+'\n');
 }catch{process.stderr.write('OPENOMSI_LOCAL_PROBE_REFUSED: use --binary <selected executable> --content <selected OMSI 2 folder>\n');process.exitCode=1;}
}
