// Fixed asymmetric stereo PCM fixture, independent of the static asset corpus.
import {createHash} from 'node:crypto';
import {transformFixturePcm16} from './negresco-reader/fixture-pcm16-transform.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function createFixedSoundWav(){
 const values=[0,4000,10000,18000,24000,18000,10000,4000,0,-4000,-10000,-18000,-24000,-18000,-10000,-4000];
 const frames=values.length,b=Buffer.alloc(44+frames*4);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);
 b.writeUInt16LE(2,22);b.writeUInt32LE(44100,24);b.writeUInt32LE(176400,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);
 b.write('data',36);b.writeUInt32LE(frames*4,40);
 values.forEach((s,i)=>{b.writeInt16LE(s,44+i*4);b.writeInt16LE(-s/2,46+i*4);});return b;
}
export function buildFixtureSoundPreview(){
 const bytes=createFixedSoundWav(),scope='synthetic-fixture',path='Sound/fixture.wav',originalDigest=hash(bytes);
 const modes=['gain-half','gain-double','normalize'].map(mode=>{
  const r=transformFixturePcm16({scope,path,bytes,mode});
  const {bytes:derived,...view}=r;
  if(r.originalDigest!==originalDigest||r.derivedDigest!==hash(derived)||!r.originalPreserved||r.operationsEnabled!==false)throw Error('FIXTURE_SOUND_PREVIEW_REFUSED');
  return Object.freeze(view);
 });
 if(hash(bytes)!==originalDigest)throw Error('FIXTURE_SOUND_PREVIEW_REFUSED');
 const result={scope,path,originalDigest,channels:modes[0].channels,sampleRate:modes[0].sampleRate,frames:modes[0].frames,
  originalSamples:modes[0].originalSamples,originalMetrics:modes[0].originalMetrics,modes:Object.freeze(modes),realReadsPerformed:false,realWritesPerformed:false,operationsEnabled:false};
 return Object.freeze({...result,projectionDigest:hash(JSON.stringify(result))});
}
