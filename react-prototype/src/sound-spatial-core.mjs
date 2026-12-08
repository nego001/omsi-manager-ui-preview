// SS07.3: bounded offline radial propagation, early reflections and feedback echo.
// Synthetic PCM16 only; constant radial velocity, stationary receiver, no HRTF or room model.
const fail=()=>{throw Error('FIXTURE_SPATIAL_REFUSED');};
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const c=343;
function record(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();out[k]=d.value;}return out;
}
export function renderFixtureSpatial(input){
 const x=record(input,['scope','samples','rate','distance','velocity','pan','wet']);
 if(x.scope!=='synthetic-fixture'||!integer(x.rate,8000,24000)||!finite(x.distance,1,100)||!finite(x.velocity,-25,25)||!finite(x.pan,-1,1)||!finite(x.wet,0,1)||
 !Array.isArray(x.samples)||Object.getPrototypeOf(x.samples)!==Array.prototype||!integer(x.samples.length,256,8192)||Reflect.ownKeys(x.samples).length!==x.samples.length+1)fail();
 const source=Array.from({length:x.samples.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x.samples,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value')||!integer(d.value,-32768,32767))fail();return d.value||0;});
 const lastTime=(source.length-1)/x.rate,endDistance=x.distance+x.velocity*lastTime;
 if(!finite(endDistance,1,100))fail();
 // Arrival t = emission t + distance(emission t)/c. Invert this affine map.
 const ratio=1/(1+x.velocity/c),arrival=x.distance/c*x.rate;
 const directFrames=Math.ceil(arrival+(source.length-1)/ratio)+1;
 const tailFrames=x.wet===0?0:Math.ceil(.45*x.rate),frames=directFrames+tailFrames;
 if(!integer(frames,1,32768))fail();
 const direct=new Float64Array(frames),wet=new Float64Array(frames),comb=new Float64Array(frames),out=new Float64Array(frames*2);
 const delayA=Math.round(.02*x.rate),delayB=Math.round(.043*x.rate),delayC=Math.round(.071*x.rate);
 const gainL=x.pan===1?0:Math.cos((x.pan+1)*Math.PI/4),gainR=x.pan===-1?0:Math.sin((x.pan+1)*Math.PI/4);
 const read=(a,i)=>i>=0&&i<a.length?a[i]:0;
 let peak=0,directEnergy=0,wetEnergy=0;
 for(let i=0;i<frames;i++){
  const pos=(i-arrival)*ratio;
  if(pos>=0&&pos<=source.length-1){
   const j=Math.floor(pos),frac=pos-j,d=x.distance+x.velocity*pos/x.rate;
   direct[i]=((1-frac)*source[j]+frac*source[Math.min(j+1,source.length-1)])/d;
  }
  if(x.wet>0){
   // Two early taps and a stable feedback comb with finite rendered tail.
   comb[i]=read(direct,i-delayC)+.45*read(comb,i-delayC);
   wet[i]=x.wet*(.35*read(direct,i-delayA)+.2*read(direct,i-delayB)+.15*comb[i]);
  }
  directEnergy+=direct[i]**2;wetEnergy+=wet[i]**2;
  out[i*2]=gainL*direct[i]+gainR*wet[i];out[i*2+1]=gainR*direct[i]+gainL*wet[i];
  peak=Math.max(peak,Math.abs(out[i*2]),Math.abs(out[i*2+1]));
 }
 const ceiling=Math.floor(32767*10**(-1/20)),protection=peak>ceiling?ceiling/peak:1;
 const samples=Array.from(out,v=>{const n=Math.round(v*protection)||0;if(!integer(n,-ceiling,ceiling))fail();return n;});
 let outputPeak=0,power=0;for(const v of samples){outputPeak=Math.max(outputPeak,Math.abs(v));power+=(v/32768)**2;}
 return Object.freeze({scope:x.scope,rate:x.rate,frames,sourceFrames:source.length,directFrames,tailFrames,arrivalSeconds:arrival/x.rate,
  endDistance,dopplerRatio:ratio,directRms:Math.sqrt(directEnergy/frames)/32768,wetRms:Math.sqrt(wetEnergy/frames)/32768,
  outputRms:Math.sqrt(power/samples.length),outputPeakDbfs:outputPeak?20*Math.log10(outputPeak/32768):null,
  reflectionDelays:Object.freeze([delayA,delayB,delayC]),peakProtectionGain:protection,samples:Object.freeze(samples),
  interpolation:'linear',tailTruncated:x.wet>0,aliasFreeVerified:false,physicalAcousticsVerified:false,realPlayback:false,operationsEnabled:false});
}
