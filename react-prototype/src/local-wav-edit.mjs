// R03.2 — nondestructive single-operation PCM editing from the selected original.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
const fail=()=>{throw Error('LOCAL_WAV_EDIT_REFUSED');};
export function editLocalWav(bytes,operation,first,end){
 const m=inspectLocalPcmWav(bytes),ch=m.channels,len=end-first;
 if(!['trim','delete','silence','reverse','fade-in','fade-out','invert'].includes(operation)||!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||first>=end)fail();
 const frames=operation==='trim'?len:operation==='delete'?m.frames-len:m.frames;
 if(frames<1)fail();
 const out=new ArrayBuffer(44+frames*ch*2),d=new DataView(out),src=new DataView(bytes);
 const text=(at,s)=>{for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i));};
 text(0,'RIFF');d.setUint32(4,out.byteLength-8,true);text(8,'WAVE');text(12,'fmt ');d.setUint32(16,16,true);
 d.setUint16(20,1,true);d.setUint16(22,ch,true);d.setUint32(24,m.rate,true);d.setUint32(28,m.rate*ch*2,true);d.setUint16(32,ch*2,true);d.setUint16(34,16,true);
 text(36,'data');d.setUint32(40,frames*ch*2,true);
 for(let f=0;f<frames;f++){
  let source=operation==='trim'?first+f:operation==='delete'&&f>=first?f+len:f;
  const selected=f>=first&&f<end;
  if(operation==='reverse'&&selected)source=first+end-1-f;
  for(let c=0;c<ch;c++){
   let x=src.getInt16(m.dataOffset+(source*ch+c)*2,true);
   if(selected){
    if(operation==='silence')x=0;
    else if(operation==='invert')x=Math.min(32767,-x);
    else if(operation==='fade-in'||operation==='fade-out'){
     const fraction=len===1?0:operation==='fade-in'?(f-first)/(len-1):(end-1-f)/(len-1);
     x=Math.sign(x)*Math.round(Math.abs(x)*fraction);
    }
   }
   d.setInt16(44+(f*ch+c)*2,x,true);
  }
 }
 const info=inspectLocalPcmWav(out);
 if(info.frames!==frames||info.channels!==ch||info.rate!==m.rate)fail();
 return Object.freeze({bytes:out,info,operation,first,end,sourceModified:false,metadataPreserved:false});
}
