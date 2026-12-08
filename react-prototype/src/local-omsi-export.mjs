// R04.6 — validated numeric byte patches; no filesystem mutation.
import {draftLocalOmsiCfg} from './local-omsi-draft.mjs';
import {inspectLocalOmsiCfg,MAX_LOCAL_CFG_BYTES} from './local-omsi-cfg.mjs';
const fail=()=>{throw Error('LOCAL_OMSI_EXPORT_REFUSED');};
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const encoder=new TextEncoder();
export async function localCfgSha256(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>MAX_LOCAL_CFG_BYTES||!globalThis.crypto?.subtle)fail();
 const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function prepareLocalOmsiExport(name,bytes,encoding,patches){
 if(typeof name!=='string'||!name.toLowerCase().endsWith('.cfg')||!(bytes instanceof ArrayBuffer))fail();
 const backup=bytes.slice(0),draft=draftLocalOmsiCfg(backup,encoding,patches),original=inspectLocalOmsiCfg(backup,encoding);
 const source=new Uint8Array(backup),lines=original.sourceText.split(/\r?\n/),starts=[0];
 for(let i=0;i<source.length;i++)if(source[i]===10)starts.push(i+1);
 if(starts.length!==lines.length)fail();
 const edits=[];
 for(const p of patches){
  const line=p.line-1,token=encoder.encode(lines[line].trim()),replacement=encoder.encode(p.value);
  const start=starts[line],end=starts[line+1]??source.length;
  let at=-1;
  for(let j=start;j+token.length<=end;j++){
   if(equal(source.subarray(j,j+token.length),token)){if(at!==-1)fail();at=j;}
  }
  if(at<0||!token.length)fail();
  edits.push({at,end:at+token.length,replacement});
 }
 edits.sort((a,b)=>a.at-b.at);
 const size=source.length+edits.reduce((n,e)=>n+e.replacement.length-(e.end-e.at),0);
 if(size<1||size>MAX_LOCAL_CFG_BYTES)fail();
 const candidate=new Uint8Array(size);let read=0,write=0;
 for(const e of edits){
  if(e.at<read)fail();const unchanged=source.subarray(read,e.at);candidate.set(unchanged,write);write+=unchanged.length;
  candidate.set(e.replacement,write);write+=e.replacement.length;read=e.end;
 }
 candidate.set(source.subarray(read),write);
 const checked=inspectLocalOmsiCfg(candidate.buffer,encoding);
 if(checked.sourceText!==draft.text||checked.lineCount!==original.lineCount||
 JSON.stringify(checked.layers.map(l=>[l.line,l.path,l.kind]))!==JSON.stringify(original.layers.map(l=>[l.line,l.path,l.kind])))fail();
 if(equal(source,candidate))fail();
 const stem=name.slice(0,-4).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,80)||'sound';
 const [backupSha256,candidateSha256]=await Promise.all([localCfgSha256(backup),localCfgSha256(candidate.buffer)]);
 return Object.freeze({backup,candidate:candidate.buffer,backupName:'negresco-'+stem+'-original-backup.cfg',candidateName:'negresco-'+stem+'-edited.cfg',backupSha256,candidateSha256,changes:draft.changes,encoding,sourceModified:false,gameWriteAuthorized:false,simulatorCompatibilityVerified:false});
}
export async function verifyLocalOmsiRecovery(bytes,expectedHash){
 if(typeof expectedHash!=='string'||!/^[0-9a-f]{64}$/.test(expectedHash))fail();
 return (await localCfgSha256(bytes))===expectedHash;
}
