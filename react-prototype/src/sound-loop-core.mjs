// SS06: bounded PCM16 synthetic loop and speed processing. No I/O or playback.
const fail=()=>{throw Error('FIXTURE_LOOP_REFUSED');};
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
function record(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();out[k]=d.value;}return out;
}
function read(input){
 const x=record(input,['scope','samples','rate','channels','start','end','crossfadeFrames','speed']);
 if(x.scope!=='synthetic-fixture'||!integer(x.rate,8000,96000)||![1,2].includes(x.channels)||
 !Array.isArray(x.samples)||Object.getPrototypeOf(x.samples)!==Array.prototype||x.samples.length%x.channels||
 !integer(x.samples.length/x.channels,32,16384)||Reflect.ownKeys(x.samples).length!==x.samples.length+1||
 !integer(x.start,0,x.samples.length/x.channels-32)||!integer(x.end,x.start+32,x.samples.length/x.channels)||
 !integer(x.crossfadeFrames,0,Math.floor((x.end-x.start)/3))||x.crossfadeFrames===1||
 typeof x.speed!=='number'||!Number.isFinite(x.speed)||x.speed<.5||x.speed>2)fail();
 const samples=Array.from({length:x.samples.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x.samples,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value')||!integer(d.value,-32768,32767))fail();return d.value||0;});
 return {...x,samples};
}
const sinc=x=>Math.abs(x)<1e-12?1:Math.sin(Math.PI*x)/(Math.PI*x);
function peakJump(samples,channels){let peak=0;for(let c=0;c<channels;c++)peak=Math.max(peak,Math.abs(samples[c]-samples[samples.length-channels+c]));return peak;}
export function buildFixtureLoop(input){
 const x=read(input),ch=x.channels,n=x.end-x.start,l=x.crossfadeFrames,period=n-l;
 const segment=x.samples.slice(x.start*ch,x.end*ch),loop=[];
 // A cycle starts at the end of the head overlap, then blends tail into head.
 // Linear convex weights avoid correlated-signal gain inflation.
 if(l===0)loop.push(...segment);
 else{
  for(let i=l;i<n-l;i++)for(let c=0;c<ch;c++)loop.push(segment[i*ch+c]);
  for(let j=0;j<l;j++){const t=j/(l-1);for(let c=0;c<ch;c++)loop.push(Math.round((1-t)*segment[(n-l+j)*ch+c]+t*segment[j*ch+c])||0);}
 }
 if(loop.length!==period*ch)fail();
 const outputFrames=Math.round(period/x.speed);
 if(!integer(outputFrames,1,32768))fail();
 const actualSpeed=period/outputFrames;
 // Periodic 33-tap Hann-windowed sinc. Cutoff tracks the actual decimation ratio.
 // Finite stop-band rejection, not a guarantee of zero aliasing.
 const cutoff=Math.min(1,1/actualSpeed)*.9,half=16;
 let raw;
 if(outputFrames===period)raw=loop.slice();
 else{
  raw=new Array(outputFrames*ch);
  for(let i=0;i<outputFrames;i++){
   const pos=i*actualSpeed,center=Math.floor(pos);let weight=0;
   const sums=new Float64Array(ch);
   for(let j=center-half;j<=center+half;j++){
    const d=pos-j;if(Math.abs(d)>half)continue;
    const w=cutoff*sinc(cutoff*d)*(.5+.5*Math.cos(Math.PI*d/half));
    const index=((j%period)+period)%period;weight+=w;
    for(let c=0;c<ch;c++)sums[c]+=loop[index*ch+c]*w;
   }
   if(!Number.isFinite(weight)||Math.abs(weight)<1e-9)fail();
   for(let c=0;c<ch;c++)raw[i*ch+c]=sums[c]/weight;
  }
 }
 let peak=0;for(const v of raw){if(!Number.isFinite(v))fail();peak=Math.max(peak,Math.abs(v));}
 // Preserve exact original full-scale negative sample on identity route.
 const protection=outputFrames===period?1:peak>32767?32767/peak:1;
 const output=raw.map(v=>{const a=Math.round(v*protection);if(!integer(a,-32768,32767))fail();return a||0;});
 return Object.freeze({scope:x.scope,rate:x.rate,channels:ch,sourceFrames:n,loopFrames:period,outputFrames,
  requestedSpeed:x.speed,actualSpeed,durationSeconds:outputFrames/x.rate,crossfadeFrames:l,
  originalSeamJump:peakJump(segment,ch),loopSeamJump:peakJump(loop,ch),outputSeamJump:peakJump(output,ch),
  loopSamples:Object.freeze(loop),samples:Object.freeze(output),peakProtectionGain:protection,
  sourcePreserved:true,pitchPreserved:false,independentPitchShift:false,aliasFreeVerified:false,operationsEnabled:false});
}
