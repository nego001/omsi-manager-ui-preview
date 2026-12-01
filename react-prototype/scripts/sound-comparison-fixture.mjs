// Controlled workload only. No real audio or simulator data.
import {createHash} from 'node:crypto';
import {pcmToCaptureWav} from '../src/local-monitor-capture.mjs';
import {decodeBridgePacket} from '../src/openomsi-advanced-bridge.mjs';
import {createSessionTimeline} from '../src/local-capture-sync.mjs';
export const BENCHMARK_CASES=Object.freeze([
 Object.freeze({name:'light',seconds:2,layers:1}),
 Object.freeze({name:'medium',seconds:15,layers:32}),
 Object.freeze({name:'limit',seconds:60,layers:128})
]);
export function createComparisonFixture(seconds,layers,{unresolved=false}={}){
 if(!Number.isInteger(seconds)||seconds<1||seconds>60||!Number.isInteger(layers)||layers<1||layers>128)throw Error('FIXTURE_LIMIT');
 const bus='benchmark.bus',pcm=Buffer.alloc(seconds*192000);
 for(let i=0;i<seconds*48000;i++){const amplitude=2000+(Math.floor(i/12000)%8)*1000,v=Math.round(amplitude*Math.sin(i*Math.PI/32));pcm.writeInt16LE(v,i*4);pcm.writeInt16LE(v,i*4+2);}
 const wav=pcmToCaptureWav(pcm,seconds),timeline=createSessionTimeline();
 for(let i=0;i<seconds*4;i++){const custom=unresolved?{}:{engine_rpm:500+(i%8)*200};const d=decodeBridgePacket(new TextEncoder().encode(JSON.stringify({version:1,source:'negresco-openomsi-bridge',sequence:i+1,active:true,busFile:bus,custom})));timeline.ingest({...d,missingEstimate:0},125+i*250);}
 const session={schemaVersion:1,source:'coordinated-local-monitor-and-udp',capture:{source:'explicit-local-sink-monitor',seconds,bytes:wav.byteLength,sha256:createHash('sha256').update(new Uint8Array(wav)).digest('hex'),timing:{captureStartMs:0,firstChunkArrivalMs:100,firstChunkBytes:19200}},records:timeline.snapshot()};
 const cfg=Array.from({length:layers},(_,i)=>'[loopsound]\nengine_'+i+'.wav\n48000\nengine_rpm\n1000\n1\n[volcurve]\nengine_rpm\n[pnt]\n0\n0\n[pnt]\n2000\n1\n').join('');
 return {wav,session:new TextEncoder().encode(JSON.stringify(session)).buffer,cfg:new TextEncoder().encode(cfg).buffer,bus,encoding:'utf-8'};
}
