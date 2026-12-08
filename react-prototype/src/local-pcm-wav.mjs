// Local selected-file PCM16 decoder; no filesystem paths, IPC, network or writes.
const fail=()=>{throw Error('LOCAL_PCM_WAV_REFUSED');};
export const MAX_LOCAL_WAV_BYTES=32*1024*1024;
export const MAX_LOCAL_DSP_FRAMES=32768;
export function inspectLocalPcmWav(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<44||bytes.byteLength>MAX_LOCAL_WAV_BYTES)fail();
 const d=new DataView(bytes),n=d.byteLength;
 const four=(at,s)=>{for(let i=0;i<4;i++)if(d.getUint8(at+i)!==s.charCodeAt(i))return false;return true;};
 if(!four(0,'RIFF')||!four(8,'WAVE')||d.getUint32(4,true)!==n-8)fail();
 let fmt=null,data=null,chunks=0;
 for(let at=12;at<n;){
  if(n-at<8||++chunks>4096)fail();
  const len=d.getUint32(at+4,true),start=at+8,end=start+len,next=end+(len%2);
  if(next>n)fail();
  if(four(at,'fmt ')){
   if(fmt||len!==16||d.getUint16(start,true)!==1||d.getUint16(start+14,true)!==16)fail();
   const channels=d.getUint16(start+2,true),rate=d.getUint32(start+4,true);
   if(![1,2].includes(channels)||rate<8000||rate>96000||d.getUint16(start+12,true)!==channels*2||d.getUint32(start+8,true)!==rate*channels*2)fail();
   fmt={channels,rate};
  }else if(four(at,'data')){
   if(!fmt||data||len===0||len%(fmt.channels*2))fail();data={offset:start,length:len};
  }
  at=next;
 }
 if(!fmt||!data)fail();
 const frames=data.length/(fmt.channels*2);
 return Object.freeze({...fmt,frames,durationSeconds:frames/fmt.rate,dataOffset:data.offset});
}
export function readLocalPcmSegment(bytes,startFrame,frameCount){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isSafeInteger(startFrame)||startFrame<0||startFrame>=m.frames||!Number.isSafeInteger(frameCount)||frameCount<1||frameCount>MAX_LOCAL_DSP_FRAMES||frameCount>m.frames-startFrame)fail();
 const d=new DataView(bytes),offset=m.dataOffset+startFrame*m.channels*2;
 const samples=Array.from({length:frameCount*m.channels},(_,i)=>d.getInt16(offset+i*2,true));
 return {samples,rate:m.rate,channels:m.channels};
}
