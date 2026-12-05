import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {verifyReaderVisualReport,EXPECTED_TITLES} from './verify-reader-visual-report.mjs';

export const expected=Object.freeze(['dashboard','events','report','resources'].flatMap(kind=>[800,1440].map(width=>'reader-'+kind+'-'+width+'.png')).sort());
const fail=code=>{throw Error('READER_VISUAL_INVENTORY_'+code);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const shaPattern=/^[a-f0-9]{40}$/;
const digestPattern=/^[a-f0-9]{64}$/;
export function pngDimensions(bytes,viewport){
 if(!Buffer.isBuffer(bytes)||bytes.length<45||bytes.length>20*1024*1024||!bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR'||!bytes.subarray(-12).equals(Buffer.from('0000000049454e44ae426082','hex')))fail('PNG_HEADER');
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 if(width<1||width>viewport||height<1||height>10000)fail('PNG_DIMENSIONS');
 return {width,height};
}
function collect(root){
 const found=new Map();
 let count=0;
 const walk=(dir,depth)=>{
  if(depth>8)fail('DEPTH');
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   if(++count>3000)fail('ENTRY_LIMIT');
   if(entry.isSymbolicLink())fail('SYMLINK');
   const path=join(dir,entry.name);
   if(entry.isDirectory())walk(path,depth+1);
   else if(entry.isFile()&&/^reader-.*\.png$/.test(entry.name)){
    if(!expected.includes(entry.name)||found.has(entry.name))fail('SCREENSHOT_IDENTITY');
    found.set(entry.name,path);
   }
  }
 };
 walk(root,0);
 if(found.size!==expected.length)fail('SCREENSHOT_COUNT');
 return expected.map(name=>{
  const bytes=readFileSync(found.get(name));
  return {name,...pngDimensions(bytes,Number(name.match(/-(800|1440)\.png$/)[1])),bytes:bytes.length,sha256:hash(bytes)};
 });
}
export function makeInventory(root,{revision,platform,lockSha256}){
 if(!shaPattern.test(revision||'')||!['linux','win32'].includes(platform)||!digestPattern.test(lockSha256||''))fail('IDENTITY');
 const reportBytes=readFileSync(join(root,'reader-visual-report.json'));
 verifyReaderVisualReport(JSON.parse(reportBytes.toString('utf8')));
 return {schema:1,scope:'synthetic-reader-browser-only',revision,platform,lockSha256,reportSha256:hash(reportBytes),screenshots:collect(root),operationalAuthorization:false,nativeIsolationVerified:false,visualAppearanceReviewed:false};
}
export function verifyPair(linux,windows,revision,lockSha256){
 for(const [root,platform] of [[linux,'linux'],[windows,'win32']]){
  const received=JSON.parse(readFileSync(join(root,'reader-visual-inventory.json'),'utf8'));
  const current=makeInventory(root,{revision,platform,lockSha256});
  if(JSON.stringify(received)!==JSON.stringify(current))fail('RECEIPT_MISMATCH');
 }
 return {schema:1,revision,lockSha256,platforms:['linux','win32'],screenshots:16,visualTests:EXPECTED_TITLES.length*2,operationalAuthorization:false,nativeIsolationVerified:false,visualAppearanceReviewed:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [mode,a,b]=process.argv.slice(2);
 const revision=process.env.GITHUB_SHA;
 const lockSha256=hash(readFileSync('package-lock.json'));
 if(mode==='capture'&&a&&b){
  const receipt=makeInventory(a,{revision,platform:process.platform,lockSha256});
  writeFileSync(b,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
  console.log('READER_VISUAL_INVENTORY_CREATED',receipt.platform,receipt.screenshots.length);
 }else if(mode==='compare'&&a&&b)console.log('READER_VISUAL_PAIR_VERIFIED',JSON.stringify(verifyPair(a,b,revision,lockSha256)));
 else fail('USAGE');
}
