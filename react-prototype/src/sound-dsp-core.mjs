// Shared bounded numeric DSP only. No filesystem, Buffer, IPC, network or playback.
const refuse=()=>{throw Error('FIXTURE_DSP_REFUSED');};
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const db=v=>10**(v/20);
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function stageData(s,rate){
 const d=s&&Object.getOwnPropertyDescriptor(s,'type');if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();
 const t=d.value;
 if(t==='gain'){const a=exact(s,['type','db']);if(!finite(a.db,-24,24))refuse();return a;}
 if(['lowpass','highpass','peaking'].includes(t)){
  const a=exact(s,t==='peaking'?['type','hz','q','db']:['type','hz','q']);
  if(!finite(a.hz,20,Math.min(20000,rate*.45))||!finite(a.q,.2,8)||(t==='peaking'&&!finite(a.db,-18,18)))refuse();return a;
 }
 if(t==='compressor'){
  const a=exact(s,['type','thresholdDb','ratio','attackMs','releaseMs']);
  if(!finite(a.thresholdDb,-60,0)||!finite(a.ratio,1,20)||!finite(a.attackMs,.1,200)||!finite(a.releaseMs,5,2000))refuse();return a;
 }
 refuse();
}
function coefficients(s,rate){
 const w=2*Math.PI*s.hz/rate,c=Math.cos(w),alpha=Math.sin(w)/(2*s.q);
 let b0,b1,b2,a0,a1,a2;
 if(s.type==='lowpass'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+alpha;a1=-2*c;a2=1-alpha;}
 else if(s.type==='highpass'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+alpha;a1=-2*c;a2=1-alpha;}
 else {const A=10**(s.db/40);b0=1+alpha*A;b1=-2*c;b2=1-alpha*A;a0=1+alpha/A;a1=-2*c;a2=1-alpha/A;}
 return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
}
function measure(values){
 let peak=0,sum=0;for(const x of values){if(!Number.isFinite(x)||Math.abs(x)>1e6)refuse();peak=Math.max(peak,Math.abs(x));sum+=x*x;}
 return Object.freeze({peak,rms:Math.sqrt(sum/values.length),peakDbfs:peak===0?null:20*Math.log10(peak)});
}

function validateChain(chain,rate){
 if(!Array.isArray(chain)||Object.getPrototypeOf(chain)!==Array.prototype||chain.length>8||Reflect.ownKeys(chain).length!==chain.length+1)refuse();
 return Array.from({length:chain.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(chain,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();return Object.freeze(stageData(d.value,rate));});
}

export function processDspSamples(input){
 const x=exact(input,['samples','rate','channels','chain','ceilingDb']);
 const {rate,channels:ch,ceilingDb}=x;
 if(!Number.isSafeInteger(rate)||rate<8000||rate>96000||![1,2].includes(ch)||!finite(ceilingDb,-24,0)||
 !Array.isArray(x.samples)||Object.getPrototypeOf(x.samples)!==Array.prototype||x.samples.length<ch||x.samples.length%ch!==0||x.samples.length/ch>32768||
 Reflect.ownKeys(x.samples).length!==x.samples.length+1)refuse();
 const n=x.samples.length,chain=validateChain(x.chain,rate);
 const signal=Float64Array.from({length:n},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(x.samples,String(i));
  if(!d?.enumerable||!Object.hasOwn(d,'value')||!Number.isInteger(d.value)||d.value< -32768||d.value>32767)refuse();
  return d.value/32768;
 });
  const originalMetrics=measure(signal),stages=[];
  for(const s of chain){
   let minGain=1;
   if(s.type==='gain'){const g=db(s.db);for(let i=0;i<n;i++)signal[i]*=g;}
   else if(s.type==='compressor'){
    // Stereo linked peak detector; causal attack/release. Not a true-peak or lookahead limiter.
    const attack=Math.exp(-1/(rate*s.attackMs/1000)),release=Math.exp(-1/(rate*s.releaseMs/1000));
    const threshold=db(s.thresholdDb);let g=1;
    for(let i=0;i<n;i+=ch){
     let peak=0;for(let c=0;c<ch;c++)peak=Math.max(peak,Math.abs(signal[i+c]));
     const desired=peak>threshold?(peak/threshold)**(1/s.ratio-1):1;
     const a=desired<g?attack:release;g=a*g+(1-a)*desired;minGain=Math.min(minGain,g);
     for(let c=0;c<ch;c++)signal[i+c]*=g;
    }
   }else{
    const [b0,b1,b2,a1,a2]=coefficients(s,rate),z1=new Float64Array(ch),z2=new Float64Array(ch);
    for(let i=0;i<n;i++){const c=i%ch,v=signal[i],y=b0*v+z1[c];z1[c]=b1*v-a1*y+z2[c];z2[c]=b2*v-a2*y;signal[i]=y;}
   }
   stages.push(Object.freeze({settings:s,metrics:measure(signal),minimumCompressorGain:s.type==='compressor'?minGain:null}));
  }
  // Offline global sample-peak ceiling; no hard clipping and no claim of true-peak limiting.
  const pre=measure(signal),ceiling=Math.floor(32767*db(ceilingDb)),gain=pre.peak?Math.min(1,ceiling/(32768*pre.peak)):1;
  const output=new Float64Array(n);
  for(let i=0;i<n;i++){const v=Math.sign(signal[i])*Math.round(Math.abs(signal[i])*32768*gain);
   if(!Number.isSafeInteger(v)||Math.abs(v)>ceiling)refuse();output[i]=v===0?0:v/32768;}

 return Object.freeze({stages:Object.freeze(stages),originalMetrics,outputMetrics:measure(output),ceilingSample:ceiling,peakProtectionGain:gain,
 outputSamples:Object.freeze(Array.from(output,v=>v*32768)),operationsEnabled:false});
}
export function linearDspResponse(chain,rate){
 if(!Number.isSafeInteger(rate)||rate<8000||rate>96000)refuse();
 const stages=validateChain(chain,rate),max=Math.min(20000,rate*.45);
 return Object.freeze(Array.from({length:129},(_,i)=>{
  const hz=20*(max/20)**(i/128),w=2*Math.PI*hz/rate,c=Math.cos(w),s=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w);
  let magnitude=1;
  for(const t of stages){
   if(t.type==='compressor')continue;
   if(t.type==='gain'){magnitude*=db(t.db);continue;}
   const [b0,b1,b2,a1,a2]=coefficients(t,rate);
   magnitude*=Math.hypot(b0+b1*c+b2*c2,b1*s+b2*s2)/Math.hypot(1+a1*c+a2*c2,a1*s+a2*s2);
  }
  return Object.freeze({hz,db:20*Math.log10(Math.max(1e-12,magnitude))});
 }));
}

// SS09.3 — stage state survives arbitrary frame-aligned blocks. Offline two-pass ceiling.
export function processDspBlocks(input){
 const x=exact(input,['samples','rate','channels','chain','ceilingDb','blockFrames']);
 const {rate,channels:ch,ceilingDb,blockFrames}=x;
 if(!Number.isSafeInteger(rate)||rate<8000||rate>96000||![1,2].includes(ch)||!finite(ceilingDb,-24,0)||
 !Number.isSafeInteger(blockFrames)||blockFrames<1||blockFrames>32768||
 !Array.isArray(x.samples)||Object.getPrototypeOf(x.samples)!==Array.prototype||x.samples.length<ch||
 x.samples.length%ch!==0||x.samples.length/ch>32768||Reflect.ownKeys(x.samples).length!==x.samples.length+1)refuse();
 const n=x.samples.length,chain=validateChain(x.chain,rate),signal=new Float64Array(n);
 for(let i=0;i<n;i++){
  const d=Object.getOwnPropertyDescriptor(x.samples,String(i));
  if(!d?.enumerable||!Object.hasOwn(d,'value')||!Number.isInteger(d.value)||d.value< -32768||d.value>32767)refuse();
  signal[i]=d.value/32768;
 }
 const originalMetrics=measure(signal),stages=[];
 const block=blockFrames*ch;
 for(const s of chain){
  let minGain=1,g=1;
  if(s.type==='gain'){
   const factor=db(s.db);
   for(let start=0;start<n;start+=block)for(let i=start;i<Math.min(n,start+block);i++)signal[i]*=factor;
  }else if(s.type==='compressor'){
   const attack=Math.exp(-1/(rate*s.attackMs/1000)),release=Math.exp(-1/(rate*s.releaseMs/1000)),threshold=db(s.thresholdDb);
   for(let start=0;start<n;start+=block){
    const end=Math.min(n,start+block);
    for(let i=start;i<end;i+=ch){
     let peak=0;for(let c=0;c<ch;c++)peak=Math.max(peak,Math.abs(signal[i+c]));
     const desired=peak>threshold?(peak/threshold)**(1/s.ratio-1):1;
     const a=desired<g?attack:release;g=a*g+(1-a)*desired;minGain=Math.min(minGain,g);
     for(let c=0;c<ch;c++)signal[i+c]*=g;
    }
   }
  }else{
   const [b0,b1,b2,a1,a2]=coefficients(s,rate),z1=new Float64Array(ch),z2=new Float64Array(ch);
   for(let start=0;start<n;start+=block){
    const end=Math.min(n,start+block);
    for(let i=start;i<end;i++){const c=i%ch,v=signal[i],y=b0*v+z1[c];z1[c]=b1*v-a1*y+z2[c];z2[c]=b2*v-a2*y;signal[i]=y;}
   }
  }
  stages.push(Object.freeze({settings:s,metrics:measure(signal),minimumCompressorGain:s.type==='compressor'?minGain:null}));
 }
 // Global ceiling requires full-signal observation before quantization; not independent block normalization.
 const pre=measure(signal),ceiling=Math.floor(32767*db(ceilingDb)),gain=pre.peak?Math.min(1,ceiling/(32768*pre.peak)):1;
 const output=new Float64Array(n);
 for(let start=0;start<n;start+=block)for(let i=start;i<Math.min(n,start+block);i++){
  const v=Math.sign(signal[i])*Math.round(Math.abs(signal[i])*32768*gain);
  if(!Number.isSafeInteger(v)||Math.abs(v)>ceiling)refuse();output[i]=v===0?0:v/32768;
 }
 return Object.freeze({stages:Object.freeze(stages),originalMetrics,outputMetrics:measure(output),ceilingSample:ceiling,peakProtectionGain:gain,
  outputSamples:Object.freeze(Array.from(output,v=>v*32768)),operationsEnabled:false});
}

// R03.3: private causal state per pass, bounded in-place Float64 block processing.
export function createDspBlockProcessor(rate,ch,settings){
 if(!Number.isSafeInteger(rate)||rate<8000||rate>96000||![1,2].includes(ch))refuse();
 const chain=validateChain(settings,rate);
 const apply=chain.map(s=>{
  if(s.type==='gain'){const factor=db(s.db);return b=>{for(let i=0;i<b.length;i++)b[i]*=factor;};}
  if(s.type==='compressor'){
   const attack=Math.exp(-1/(rate*s.attackMs/1000)),release=Math.exp(-1/(rate*s.releaseMs/1000)),threshold=db(s.thresholdDb);let g=1;
   return b=>{for(let i=0;i<b.length;i+=ch){let peak=0;for(let c=0;c<ch;c++)peak=Math.max(peak,Math.abs(b[i+c]));const desired=peak>threshold?(peak/threshold)**(1/s.ratio-1):1;const a=desired<g?attack:release;g=a*g+(1-a)*desired;for(let c=0;c<ch;c++)b[i+c]*=g;}};
  }
  const [b0,b1,b2,a1,a2]=coefficients(s,rate),z1=new Float64Array(ch),z2=new Float64Array(ch);
  return b=>{for(let i=0;i<b.length;i++){const c=i%ch,v=b[i],y=b0*v+z1[c];z1[c]=b1*v-a1*y+z2[c];z2[c]=b2*v-a2*y;b[i]=y;}};
 });
 let invalid=false;
 return block=>{
  if(invalid)refuse();
  try{
   if(!(block instanceof Float64Array)||block.length<ch||block.length%ch||block.length/ch>32768)refuse();
   for(const x of block)if(!finite(x,-1,1))refuse();
   for(const stage of apply){stage(block);for(const x of block)if(!finite(x,-1e6,1e6))refuse();}
   return block;
  }catch{invalid=true;refuse();}
 };
}
