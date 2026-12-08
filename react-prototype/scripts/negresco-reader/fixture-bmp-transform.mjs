// Bounded synthetic BMP24 transformation. No filesystem, compression or native IO.
import {inspectFixtureTexture} from './texture.mjs';
const refuse=()=>{throw Error('FIXTURE_BMP_TRANSFORM_REFUSED');};
const limits={maxBytes:16384,maxDimension:64,maxPixels:4096,maxChunks:1,maxMipmaps:1};
function exact(v){
 const keys=['scope','path','bytes','mode'];
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function pixelRows(b,info){
 const {width,height}=info,l=info.levels[0];
 return Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>{
  const i=l.offset+(l.orientation==='top-down'?y:height-1-y)*l.rowStride+x*3;
  return '#'+[b[i+2],b[i+1],b[i]].map(v=>v.toString(16).padStart(2,'0')).join('');
 }));
}
const freezeRows=rows=>Object.freeze(rows.map(row=>Object.freeze(row)));
export function transformFixtureBmp(input){
 try{
  const q=exact(input);
  if(q.scope!=='synthetic-fixture'||typeof q.path!=='string'||!q.path.toLowerCase().endsWith('.bmp')||
   !Buffer.isBuffer(q.bytes)||Object.getPrototypeOf(q.bytes)!==Buffer.prototype||!(q.bytes.buffer instanceof ArrayBuffer)||
   q.bytes.length>limits.maxBytes||!['grayscale','flip-horizontal'].includes(q.mode))refuse();
  const original=Buffer.from(q.bytes),working=Buffer.from(original);
  const inspect=bytes=>inspectFixtureTexture({scope:q.scope,path:q.path,bytes,limits});
  const before=inspect(original),l=before.levels[0];
  if(before.format!=='bmp'||before.channels!==3||before.compression!=='none')refuse();
  for(let y=0;y<before.height;y++)for(let x=0;x<before.width;x++){
   const i=l.offset+y*l.rowStride+x*3;
   if(q.mode==='grayscale'){
    const gray=Math.round((299*original[i+2]+587*original[i+1]+114*original[i])/1000);
    working[i]=working[i+1]=working[i+2]=gray;
   }else{
    const j=l.offset+y*l.rowStride+(before.width-1-x)*3;
    original.copy(working,i,j,j+3);
   }
  }
  const after=inspect(working);
  if(after.width!==before.width||after.height!==before.height||after.source.size!==before.source.size||
   after.levels[0].orientation!==l.orientation||!working.subarray(0,l.offset).equals(original.subarray(0,l.offset)))refuse();
  for(let y=0;y<before.height;y++){
   const start=l.offset+y*l.rowStride+before.width*3,end=l.offset+(y+1)*l.rowStride;
   if(!working.subarray(start,end).equals(original.subarray(start,end)))refuse();
  }
  return Object.freeze({scope:q.scope,mode:q.mode,width:before.width,height:before.height,
   originalDigest:before.source.contentDigest,derivedDigest:after.source.contentDigest,
   originalPixels:freezeRows(pixelRows(original,before)),derivedPixels:freezeRows(pixelRows(working,after)),
   bytes:working,originalPreserved:q.bytes.equals(original),fixturePixelsDecoded:true,
   realReadsPerformed:false,realWritesPerformed:false,compatibilityVerified:false,operationsEnabled:false});
 }catch{refuse();}
}
