// Full WAV two-pass processing with bounded floating-point scratch, continuous stage state.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {createDspBlockProcessor} from './sound-dsp-core.mjs';
const fail=()=>{throw Error('LOCAL_WAV_RACK_REFUSED');};
function* rackSteps(bytes,chain,ceilingDb=-1,blockFrames=4096){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isFinite(ceilingDb)||ceilingDb< -24||ceilingDb>0||!Number.isSafeInteger(blockFrames)||blockFrames<1||blockFrames>32768)fail();
 const ch=m.channels,n=m.frames*ch,src=new DataView(bytes),scratch=new Float64Array(Math.min(n,blockFrames*ch));
 // Validate and snapshot both passes before processing, using independent causal state.
 const firstPass=createDspBlockProcessor(m.rate,ch,chain),secondPass=createDspBlockProcessor(m.rate,ch,chain);
 function* visit(process,consume){
  for(let offset=0;offset<n;offset+=scratch.length){
   const b=scratch.subarray(0,Math.min(scratch.length,n-offset));
   for(let i=0;i<b.length;i++)b[i]=src.getInt16(m.dataOffset+(offset+i)*2,true)/32768;
   process(b);consume(b,offset);yield;
  }
 }
 let peak=0;
 yield* visit(firstPass,b=>{for(const x of b)peak=Math.max(peak,Math.abs(x));});
 const ceiling=Math.floor(32767*10**(ceilingDb/20)),protection=peak?Math.min(1,ceiling/(32768*peak)):1;
 const out=new ArrayBuffer(44+2*n),d=new DataView(out);
 const text=(at,s)=>{for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i));};
 text(0,'RIFF');d.setUint32(4,out.byteLength-8,true);text(8,'WAVE');text(12,'fmt ');d.setUint32(16,16,true);
 d.setUint16(20,1,true);d.setUint16(22,ch,true);d.setUint32(24,m.rate,true);d.setUint32(28,m.rate*ch*2,true);d.setUint16(32,ch*2,true);d.setUint16(34,16,true);text(36,'data');d.setUint32(40,2*n,true);
 let outputPeak=0,sum=0;
 yield* visit(secondPass,(b,offset)=>{for(let i=0;i<b.length;i++){const x=b[i],q=Math.sign(x)*Math.round(Math.abs(x)*32768*protection);if(!Number.isSafeInteger(q)||Math.abs(q)>ceiling)fail();d.setInt16(44+(offset+i)*2,q,true);outputPeak=Math.max(outputPeak,Math.abs(q));sum+=(q/32768)**2;}});
 const verified=inspectLocalPcmWav(out);if(verified.frames!==m.frames||verified.rate!==m.rate||verified.channels!==ch)fail();
 return Object.freeze({bytes:out,frames:m.frames,channels:ch,rate:m.rate,peak:outputPeak/32768,rms:Math.sqrt(sum/n),peakProtectionGain:protection,metadataPreserved:false,sourceModified:false,scratchBytes:scratch.byteLength});
}

export function renderLocalWavRack(bytes,chain,ceilingDb=-1,blockFrames=4096){
 const steps=rackSteps(bytes,chain,ceilingDb,blockFrames);let next=steps.next();while(!next.done)next=steps.next();return next.value;
}
export async function renderLocalWavRackAsync(bytes,chain,ceilingDb=-1,blockFrames=4096,isCurrent=()=>true){
 if(typeof isCurrent!=='function'||!isCurrent())fail();
 const steps=rackSteps(bytes,chain,ceilingDb,blockFrames);let blocks=0;
 try{while(true){if(!isCurrent())fail();const next=steps.next();if(next.done){if(!isCurrent())fail();return next.value;}if(++blocks%16===0)await new Promise(resolve=>setTimeout(resolve,0));}}finally{steps.return();}
}
