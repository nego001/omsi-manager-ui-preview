// Read only built asset files in the disposable CI workspace.
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const [action,first,second]=process.argv.slice(2);
const schema='NEGRESCO_RENDERER_BUNDLE_V1';
async function measure(){
 const root=resolve('dist/assets');
 const rows=[];
 for(const file of await readdir(root,{withFileTypes:true})){
  if(!file.name.endsWith('.js'))continue;
  assert.ok(file.isFile()&&!file.isSymbolicLink(),'nonregular-js');
  const bytes=await readFile(join(root,file.name));
  rows.push({bytes:bytes.length,gzip:gzipSync(bytes,{level:9}).length});
 }
 assert.ok(rows.length>0);
 return {schema,jsChunks:rows.length,totalJSBytes:rows.reduce((n,r)=>n+r.bytes,0),
  totalGzipBytes:rows.reduce((n,r)=>n+r.gzip,0),largestJSBytes:Math.max(...rows.map(r=>r.bytes)),
  chunksAbove500kB:rows.filter(r=>r.bytes>500000).length};
}
if(action==='measure'&&first&&!second){
 const result=await measure();
 await writeFile(first,JSON.stringify(result)+'\n',{flag:'wx'});
 console.log('NEGRESCO_BUNDLE_MEASURE',JSON.stringify(result));
}else if(action==='compare'&&first&&second){
 const read=async f=>JSON.parse(await readFile(f,'utf8'));
 const a=await read(first),b=await read(second);
 for(const v of [a,b]){
  assert.equal(v.schema,schema);
  for(const k of ['jsChunks','totalJSBytes','totalGzipBytes','largestJSBytes','chunksAbove500kB'])
   assert.ok(Number.isSafeInteger(v[k])&&v[k]>=0);
  assert.ok(v.jsChunks>0&&v.totalJSBytes>=v.largestJSBytes&&v.chunksAbove500kB<=v.jsChunks);
 }
 const report={schema,baseline:a,candidate:b,largestReductionBytes:a.largestJSBytes-b.largestJSBytes,
  totalJSChangeBytes:b.totalJSBytes-a.totalJSBytes,totalGzipChangeBytes:b.totalGzipBytes-a.totalGzipBytes,
  largestReduced:b.largestJSBytes<a.largestJSBytes,
  warningThresholdMet:b.chunksAbove500kB===0,performanceImprovementProven:false,
  sandboxCertified:false,releaseAuthorized:false};
 console.log('NEGRESCO_BUNDLE_COMPARISON',JSON.stringify(report));
}else throw Error('INVALID_BUNDLE_LAB_ARGUMENTS');
