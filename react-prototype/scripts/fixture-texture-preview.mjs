// Fixed asymmetric BMP sample, generated in memory; distinct from resource corpus.
import {createHash} from 'node:crypto';
import {transformFixtureBmp} from './negresco-reader/fixture-bmp-transform.mjs';
const sha=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
export function createFixedTextureBmp(topDown=false){
 const width=7,height=4,stride=24,b=Buffer.alloc(54+stride*height);
 b.write('BM');b.writeUInt32LE(b.length,2);b.writeUInt32LE(54,10);b.writeUInt32LE(40,14);
 b.writeInt32LE(width,18);b.writeInt32LE(topDown?-height:height,22);b.writeUInt16LE(1,26);
 b.writeUInt16LE(24,28);b.writeUInt32LE(stride*height,34);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=54+(topDown?y:height-1-y)*stride+x*3;
  const [r,g,blue]=y===0?[30,80,160]:x<2?[210,55,40]:x<5?[245,190,35]:[30,155,105];
  b[i]=blue;b[i+1]=g;b[i+2]=r;
 }
 return b;
}
export function buildFixtureTexturePreview(){
 const bytes=createFixedTextureBmp(),scope='synthetic-fixture',path='Texture/fixture.bmp';
 const originalHash=createHash('sha256').update(bytes).digest('hex');
 const modes=['grayscale','flip-horizontal'].map(mode=>{
  const r=transformFixtureBmp({scope,path,bytes,mode});
  const {bytes:derived,...view}=r;
  if(r.originalDigest!==originalHash||r.derivedDigest!==createHash('sha256').update(derived).digest('hex')||
   r.derivedDigest===originalHash||!r.originalPreserved||r.operationsEnabled!==false)throw Error('FIXTURE_TEXTURE_PREVIEW_REFUSED');
  return Object.freeze(view);
 });
 if(createHash('sha256').update(bytes).digest('hex')!==originalHash)throw Error('FIXTURE_TEXTURE_PREVIEW_REFUSED');
 const result={scope,path,originalDigest:originalHash,width:modes[0].width,height:modes[0].height,storedBytes:bytes.length,
  originalPixels:modes[0].originalPixels,modes:Object.freeze(modes),realReadsPerformed:false,realWritesPerformed:false,operationsEnabled:false};
 return Object.freeze({...result,projectionDigest:sha(result)});
}
