// R05.4E.2 — conservative repair of selected PCM16 range, independent derivative.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {editLocalWav} from './local-wav-edit.mjs';
export const MAX_REPAIR_FRAMES=262144;
const fail=()=>{throw Error('LOCAL_AUDIO_REPAIR_REFUSED');};
const rail=x=>x===32767||x===-32768;
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function repairLocalAudio(bytes,first,end,{declick=true,declip=true,clickThreshold=12000,maxRailRun=8,headroomDb=3}={},isCurrent=()=>true){
 const m=inspectLocalPcmWav(bytes),n=end-first;
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||end>m.frames||n<5||n>MAX_REPAIR_FRAMES||
 typeof declick!=='boolean'||typeof declip!=='boolean'||!Number.isSafeInteger(clickThreshold)||clickThreshold<4000||clickThreshold>24000||
 !Number.isSafeInteger(maxRailRun)||maxRailRun<2||maxRailRun>16||!Number.isFinite(headroomDb)||headroomDb<1||headroomDb>12||
 typeof isCurrent!=='function'||!isCurrent())fail();
 const copy=editLocalWav(bytes,'trim',first,end),d=new DataView(copy.bytes),ch=m.channels;
 const raw=new Int16Array(n*ch),estimated=new Float64Array(n*ch);
 for(let i=0;i<raw.length;i++)raw[i]=estimated[i]=d.getInt16(44+i*2,true);
 const stats=[];let peak=0,inputSquares=0,outputSquares=0;
 const at=(f,c)=>raw[f*ch+c],put=(f,c,x)=>{estimated[f*ch+c]=x;};
 for(let c=0;c<ch;c++){
  let railSamples=0,railRuns=0,repairedRuns=0,repairedRailSamples=0,clicks=0;
  for(let i=0;i<n;){
   if(i%4096===0){if(!isCurrent())fail();if(i)await pause();}
   if(rail(at(i,c))){
    const start=i,sign=Math.sign(at(i,c)),value=at(i,c);
    while(i<n&&at(i,c)===value)i++;
    const len=i-start;railSamples+=len;railRuns++;
    // Recover short flat tops only with two clean samples on either side.
    // Cubic Hermite extrapolates a peak using measured boundary slopes.
    // Reject opposite-direction or implausible overshoot, rather than invent a waveform.
    if(declip&&len>=2&&len<=maxRailRun&&start>=2&&i+1<n){
     const a=at(start-1,c),b=at(i,c),aa=at(start-2,c),bb=at(i+1,c);
     const slopeA=a-aa,slopeB=bb-b,span=len+1;
     if([a,b,aa,bb].every(x=>!rail(x)&&Math.sign(x)===sign)&&sign*slopeA>0&&sign*slopeB<0){
      const proposed=[];
      for(let j=1;j<=len;j++){
       const t=j/span,t2=t*t,t3=t2*t;
       proposed.push((2*t3-3*t2+1)*a+(t3-2*t2+t)*span*slopeA+(-2*t3+3*t2)*b+(t3-t2)*span*slopeB);
      }
      const limit=32768*10**(headroomDb/20);
      if(proposed.every(x=>Number.isFinite(x)&&sign*x>=Math.abs(value)&&Math.abs(x)<=limit)){
       for(let j=0;j<len;j++)put(start+j,c,proposed[j]);
       repairedRuns++;repairedRailSamples+=len;
      }
     }
    }
    continue;
   }
   if(declick&&i>=2&&i+2<n){
    const a=at(i-1,c),b=at(i,c),z=at(i+1,c),aa=at(i-2,c),zz=at(i+2,c),mid=(a+z)/2;
    if([aa,a,b,z,zz].every(x=>!rail(x))&&Math.abs(a-z)<=clickThreshold/4&&
       Math.abs(a-aa)<=clickThreshold/4&&Math.abs(z-zz)<=clickThreshold/4&&
       Math.abs(b-mid)>=clickThreshold&&Math.abs(b-a)>=clickThreshold&&Math.abs(b-z)>=clickThreshold){
     put(i,c,Math.round(mid));clicks++;
    }
   }
   i++;
  }
  stats.push({railSamples,railRuns,repairedRuns,repairedRailSamples,clicks});
 }
 if(!isCurrent())fail();
 for(let i=0;i<raw.length;i++){peak=Math.max(peak,Math.abs(estimated[i]));inputSquares+=(raw[i]/32768)**2;}
 // Preserve exact bypass and untouched range when no reconstruction needs headroom.
 const gain=peak>32768?32767/peak:1;
 const outputRails=Array(ch).fill(0);
 for(let i=0;i<raw.length;i++){
  const q=Math.max(-32768,Math.min(32767,Math.round(estimated[i]*gain)));
  d.setInt16(44+i*2,q,true);outputSquares+=(q/32768)**2;
  if(rail(q))outputRails[i%ch]++;
 }
 if(!isCurrent())fail();
 return Object.freeze({bytes:copy.bytes,info:inspectLocalPcmWav(copy.bytes),first,end,
 channels:Object.freeze(stats.map((s,c)=>Object.freeze({...s,outputRailSamples:outputRails[c]}))),
 inputRms:Math.sqrt(inputSquares/raw.length),outputRms:Math.sqrt(outputSquares/raw.length),
 protectionGain:gain,sourceModified:false,metadataPreserved:false,qualityVerified:false});
}
