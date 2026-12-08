// R05.4D: bounded loop-point search and independent PCM16 overlap derivative.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {editLocalWav} from './local-wav-edit.mjs';
const refuse=()=>{throw Error('LOCAL_LOOP_REFUSED');};
function setup(bytes,first,end,fade){
 const m=inspectLocalPcmWav(bytes);
 if(![first,end,fade].every(Number.isSafeInteger)||first<0||end>m.frames||end-first<4||fade<2||fade>8192||2*fade+2>end-first)refuse();
 const d=new DataView(bytes),sample=(f,c)=>d.getInt16(m.dataOffset+(f*m.channels+c)*2,true);
 return {m,sample};
}
function score(sample,ch,first,end,fade){
 let sum=0,count=0;
 // At most 64 sampled pairs per channel, same relative phase in overlap.
 const step=Math.max(1,Math.ceil(fade/64));
 for(let i=0;i<fade;i+=step)for(let c=0;c<ch;c++){
  const diff=(sample(first+i,c)-sample(end-fade+i,c))/32768;
  sum+=diff*diff;count++;
 }
 return Math.sqrt(sum/count);
}
function jump(sample,ch,first,end){
 let max=0;for(let c=0;c<ch;c++)max=Math.max(max,Math.abs(sample(first,c)-sample(end-1,c))/32768);return max;
}
export function searchLocalLoop(bytes,first,end,fade,radius=2048){
 const {m,sample}=setup(bytes,first,end,fade);
 if(!Number.isSafeInteger(radius)||radius<0||radius>8192)refuse();
 const shift=Math.min(radius,Math.floor((end-first-2*fade-2)/2));
 const offsets=[...new Set(Array.from({length:33},(_,i)=>Math.round(i*shift/32)))];
 const baseline=score(sample,m.channels,first,end,fade);
 let best={first,end,score:baseline},evaluated=0;
 // Only shrink inside the chosen region; never extend outside it.
 for(const a of offsets)for(const b of offsets){
  if(end-b-first-a<2*fade+2)continue;
  const value=score(sample,m.channels,first+a,end-b,fade);evaluated++;
  if(value<best.score-1e-12)best={first:first+a,end:end-b,score:value};
 }
 return Object.freeze({...best,fade,baselineScore:baseline,originalJump:jump(sample,m.channels,first,end),candidateJump:jump(sample,m.channels,best.first,best.end),evaluated,sourceModified:false});
}
export function renderLocalLoop(bytes,first,end,fade){
 const {m,sample}=setup(bytes,first,end,fade);
 // A circular overlap removes fade frames: play middle, then tail->head overlap.
 const frames=end-first-fade,copy=editLocalWav(bytes,'trim',first+fade,end),d=new DataView(copy.bytes);
 for(let i=0;i<fade;i++){
  const w=i/(fade-1);
  for(let c=0;c<m.channels;c++){
   const tail=sample(end-fade+i,c),head=sample(first+i,c);
   d.setInt16(44+((frames-fade+i)*m.channels+c)*2,Math.round((1-w)*tail+w*head),true);
  }
 }
 const info=inspectLocalPcmWav(copy.bytes),out=(f,c)=>d.getInt16(info.dataOffset+(f*info.channels+c)*2,true);
 if(info.frames!==frames||info.rate!==m.rate||info.channels!==m.channels)refuse();
 return Object.freeze({bytes:copy.bytes,info,first,end,fade,originalJump:jump(sample,m.channels,first,end),outputJump:jump(out,m.channels,0,frames),sourceModified:false,metadataPreserved:false});
}
