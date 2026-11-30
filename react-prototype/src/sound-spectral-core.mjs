// SS03: bounded, browser-safe FFT/STFT for synthetic PCM16 sample arrays.
// No IO, audio playback, codec decoding, or operational authority.
const refuse=()=>{throw Error('FIXTURE_SPECTRUM_REFUSED');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function fft(re,im){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){
  let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
  if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}
 }
 for(let len=2;len<=n;len*=2){
  const half=len/2,angle=-2*Math.PI/len;
  for(let j=0;j<half;j++){
   const c=Math.cos(angle*j),s=Math.sin(angle*j);
   for(let i=j;i<n;i+=len){
    const k=i+half,tr=c*re[k]-s*im[k],ti=c*im[k]+s*re[k];
    re[k]=re[i]-tr;im[k]=im[i]-ti;re[i]+=tr;im[i]+=ti;
   }
  }
 }
}
const toDb=a=>a>0?Math.max(-120,20*Math.log10(a)):-120;
export function analyzeFixtureSpectrum(input){
 const x=exact(input,['samples','rate','channels','channel','fftSize']);
 const {rate,channels,channel,fftSize:n}=x;
 if(!Number.isSafeInteger(rate)||rate<8000||rate>96000||![1,2].includes(channels)||!Number.isInteger(channel)||channel<0||channel>=channels||
 ![256,512,1024,2048].includes(n)||!Array.isArray(x.samples)||Object.getPrototypeOf(x.samples)!==Array.prototype||
 x.samples.length%channels!==0||x.samples.length/channels<n||x.samples.length/channels>32768||Reflect.ownKeys(x.samples).length!==x.samples.length+1)refuse();
 const count=x.samples.length/channels,signal=new Float64Array(count);
 for(let i=0;i<x.samples.length;i++){
  const d=Object.getOwnPropertyDescriptor(x.samples,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value')||!Number.isInteger(d.value)||d.value< -32768||d.value>32767)refuse();
  if(i%channels===channel)signal[Math.floor(i/channels)]=d.value/32768;
 }
 const hop=n/2,bins=n/2+1,window=Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/n));
 const windowSum=window.reduce((a,b)=>a+b,0),powers=new Float64Array(bins),frames=[];
 const re=new Float64Array(n),im=new Float64Array(n);
 for(let start=0;start+n<=count;start+=hop){
  im.fill(0);for(let i=0;i<n;i++)re[i]=signal[start+i]*window[i];
  fft(re,im);
  const magnitude=Array.from({length:bins},(_,k)=>Math.hypot(re[k],im[k])*(k===0||k===n/2?1:2)/windowSum);
  for(let k=0;k<bins;k++)powers[k]+=magnitude[k]**2;
  frames.push(Object.freeze({timeSeconds:(start+n/2)/rate,dbfs:Object.freeze(magnitude.map(toDb))}));
 }
 const averaged=Array.from(powers,p=>Math.sqrt(p/frames.length));
 let peakBin=null;for(let k=1;k<bins;k++)if(averaged[k]>1e-6&&(peakBin===null||averaged[k]>averaged[peakBin]))peakBin=k;
 const spectrum=Object.freeze(averaged.map((v,k)=>Object.freeze({hz:k*rate/n,dbfs:toDb(v)})));
 return Object.freeze({fftSize:n,hopSize:hop,window:'periodic-hann',binSpacingHz:rate/n,rate,channel,frameCount:frames.length,
  coveredSamples:n+(frames.length-1)*hop,uncoveredTailSamples:count-(n+(frames.length-1)*hop),
  spectrum,frames:Object.freeze(frames),dominantBin:peakBin===null?null:spectrum[peakBin],operationsEnabled:false});
}
