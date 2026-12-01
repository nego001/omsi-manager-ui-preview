// R05.5E.2B — bounded PCM acquisition contract. No implicit source or capture.
export const CAPTURE_RATE=48000,CAPTURE_CHANNELS=2,MAX_CAPTURE_SECONDS=60;
const refuse=()=>{throw Error('MONITOR_CAPTURE_REFUSED');};
const validName=s=>typeof s==='string'&&/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,199}$/.test(s);
export function selectMonitor(sinks,sources,sink){
 if(!validName(sink)||!Array.isArray(sinks)||!Array.isArray(sources)||sinks.length>1024||sources.length>1024)refuse();
 const monitor=sink+'.monitor';
 if(sinks.filter(x=>x===sink).length!==1||sources.filter(x=>x===monitor).length!==1)refuse();
 return monitor;
}
export function captureByteBudget(seconds){
 if(!Number.isSafeInteger(seconds)||seconds<1||seconds>MAX_CAPTURE_SECONDS)refuse();
 return seconds*CAPTURE_RATE*CAPTURE_CHANNELS*2;
}
export function pcmToCaptureWav(pcm,seconds){
 const size=captureByteBudget(seconds);if(!(pcm instanceof Uint8Array)||pcm.byteLength!==size)refuse();
 const b=new ArrayBuffer(44+size),d=new DataView(b),four=(o,s)=>{for(let i=0;i<4;i++)d.setUint8(o+i,s.charCodeAt(i));};
 four(0,'RIFF');d.setUint32(4,36+size,true);four(8,'WAVE');four(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,CAPTURE_CHANNELS,true);d.setUint32(24,CAPTURE_RATE,true);d.setUint32(28,CAPTURE_RATE*CAPTURE_CHANNELS*2,true);d.setUint16(32,CAPTURE_CHANNELS*2,true);d.setUint16(34,16,true);four(36,'data');d.setUint32(40,size,true);new Uint8Array(b,44).set(pcm);return b;
}
export function makeCaptureTiming({startMs,firstChunkMs,lastChunkMs,seconds}){
 captureByteBudget(seconds);
 if(![startMs,firstChunkMs,lastChunkMs].every(Number.isFinite)||startMs<0||firstChunkMs<startMs||lastChunkMs<firstChunkMs)refuse();
 return {clock:'process-monotonic',requestedDurationMs:seconds*1000,firstChunkArrivalMs:firstChunkMs-startMs,lastChunkArrivalMs:lastChunkMs-startMs,clockSynchronizationVerified:false,deviceTimestampAvailable:false,driftEstimated:false};
}
