// Fixed stereo tone mixture; no user files, playback or commercial plugin code.
import {createHash} from 'node:crypto';
import {processFixtureDsp} from './negresco-reader/fixture-dsp.mjs';
export function makeDspFixture({frames=4096,rate=44100,left=i=>Math.round(12000*Math.sin(2*Math.PI*100*i/rate)+9000*Math.sin(2*Math.PI*6000*i/rate)),right=i=>Math.round(9000*Math.sin(2*Math.PI*100*i/rate))}={}){
 const b=Buffer.alloc(44+frames*4);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);
 b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(frames*4,40);
 for(let i=0;i<frames;i++){b.writeInt16LE(left(i),44+i*4);b.writeInt16LE(right(i),46+i*4);}return b;
}
export function buildFixtureDspPreview(){
 const bytes=makeDspFixture(),scope='synthetic-fixture',path='Sound/dsp-fixture.wav';
 const presets=[
  {id:'clean',label:'Referência sem efeitos',chain:[]},
  {id:'lowpass',label:'Filtro passa-baixas',chain:[{type:'lowpass',hz:800,q:.707}]},
  {id:'highpass',label:'Filtro passa-altas',chain:[{type:'highpass',hz:400,q:.707}]},
  {id:'engine',label:'Cadeia experimental de motor',chain:[{type:'highpass',hz:45,q:.707},{type:'peaking',hz:120,q:1.2,db:6},{type:'compressor',thresholdDb:-18,ratio:4,attackMs:5,releaseMs:80},{type:'gain',db:3}]}
 ];
 const modes=presets.map(p=>{
  const r=processFixtureDsp({scope,path,bytes,chain:p.chain,ceilingDb:-1});
  const {bytes:derived,...view}=r;
  const waveform=Array.from({length:128},(_,i)=>derived.readInt16LE(44+i*128));
  return Object.freeze({id:p.id,label:p.label,...view,waveform:Object.freeze(waveform)});
 });
 const body={scope,sourceDigest:modes[0].sourceDigest,frames:modes[0].frames,sampleRate:modes[0].sampleRate,channels:2,samples:Object.freeze(Array.from({length:(bytes.length-44)/2},(_,i)=>bytes.readInt16LE(44+2*i))),modes:Object.freeze(modes),operationsEnabled:false};
 return Object.freeze({...body,projectionDigest:createHash('sha256').update(JSON.stringify(body)).digest('hex')});
}
