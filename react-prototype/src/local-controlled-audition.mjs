// R05.5E.4A: finite A/B audition from one revalidated real loop, no CFG changes.
import {evaluateLocalRpmLayers} from './local-omsi-rpm.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
export const AUDITION_SECONDS=3,AUDITION_RATE=48000,AUDITION_MAX_MONITOR=.25;
const fail=()=>{throw Error('LOCAL_AUDITION_REFUSED');};
const num=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
export function planLocalAudition(prepared,{rpm,gainDb,pitchMultiplier}){
 if(!prepared?.layer?.eligible||!num(rpm,50,5000)||!num(gainDb,-12,12)||!num(pitchMultiplier,.5,2))fail();
 const info=inspectLocalPcmWav(prepared.bytes),layer=prepared.layer;
 if(!layer.audio||info.rate!==layer.audio.rate||info.channels!==layer.audio.channels||info.frames!==layer.audio.frames)fail();
 const original=evaluateLocalRpmLayers([layer],rpm)[0];
 if(original.rate===null||!num(original.gain,0,256))fail();
 const candidate={rate:original.rate*pitchMultiplier,gain:original.gain*10**(gainDb/20)};
 if(!num(candidate.rate,.125,4)||!num(candidate.gain,0,256*4))fail();
 // Both variants use the SAME attenuation, preserving their intended relative level.
 const scale=AUDITION_MAX_MONITOR/Math.max(1,original.gain,candidate.gain);
 const a={rate:original.rate,gain:original.gain,monitorGain:original.gain*scale};
 const b={...candidate,monitorGain:candidate.gain*scale};
 return {line:layer.line,path:layer.path,rpm,gainDb,pitchMultiplier,commonScale:scale,original:a,candidate:b,durationSeconds:AUDITION_SECONDS,sourceModified:false,simulatorEquivalent:false};
}
export function renderLocalAudition(prepared,settings,variant){
 if(variant!=='original'&&variant!=='candidate')fail();
 const plan=planLocalAudition(prepared,settings),v=plan[variant],m=inspectLocalPcmWav(prepared.bytes);
 const frames=AUDITION_RATE*AUDITION_SECONDS,channels=Array.from({length:m.channels},()=>new Float32Array(frames)),d=new DataView(prepared.bytes),step=v.rate*m.rate/AUDITION_RATE,fadeFrames=Math.round(AUDITION_RATE*.01);
 const sample=(frame,c)=>d.getInt16(m.dataOffset+(frame*m.channels+c)*2,true)/32768;
 let peak=0,sum=0;
 for(let i=0;i<frames;i++){
  const pos=(i*step)%m.frames,lo=Math.floor(pos),hi=(lo+1)%m.frames,frac=pos-lo;
  const envelope=Math.min(1,i/fadeFrames,(frames-1-i)/fadeFrames);
  for(let c=0;c<m.channels;c++){
   const x=(sample(lo,c)*(1-frac)+sample(hi,c)*frac)*v.monitorGain*envelope;
   channels[c][i]=x;peak=Math.max(peak,Math.abs(x));sum+=x*x;
  }
 }
 return {channels,rate:AUDITION_RATE,frames,peak,rms:Math.sqrt(sum/(frames*m.channels)),plan,variant,sourceModified:false,simulatorEquivalent:false};
}
