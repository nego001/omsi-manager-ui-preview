// R05.5E.2A — measurements of selected PCM16 bytes, not proof of simulator origin.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
export const FFT_SIZE=2048,MAX_EVIDENCE_WINDOWS=4096,MAX_TELEMETRY_POINTS=600;
const fail=()=>{throw Error('AUDIO_EVIDENCE_REFUSED');};
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
// One private scratch per measurement iterator. No shared mutable FFT state.
function makeSpectrumScratch(){
 const size=FFT_SIZE,hann=new Float64Array(size),reverse=new Uint16Array(size),stages=[];
 for(let i=0,j=0;i<size;i++){hann[i]=.5-.5*Math.cos(2*Math.PI*i/(size-1));reverse[i]=j;let bit=size>>1;while(bit&&(j&bit)){j^=bit;bit>>=1;}j^=bit;}
 for(let len=2;len<=size;len*=2){const cos=new Float64Array(len/2),sin=new Float64Array(len/2);for(let j=0;j<len/2;j++){const angle=-2*Math.PI*j/len;cos[j]=Math.cos(angle);sin[j]=Math.sin(angle);}stages.push({len,cos,sin});}
 return {hann,reverse,stages,real:new Float64Array(size),imag:new Float64Array(size)};
}
function spectrum(view,m,start,count,c,scratch){
 const size=FFT_SIZE;if(count<size)return null;
 const {real,imag,hann,reverse,stages}=scratch;imag.fill(0);
 const first=start+Math.floor((count-size)/2);
 let mean=0;for(let i=0;i<size;i++)mean+=view.getInt16(m.dataOffset+((first+i)*m.channels+c)*2,true)/32768;mean/=size;
 for(let i=0;i<size;i++){const x=view.getInt16(m.dataOffset+((first+i)*m.channels+c)*2,true)/32768-mean;real[reverse[i]]=x*hann[i];}
 for(const {len,cos,sin} of stages)for(let off=0;off<size;off+=len)for(let j=0;j<len/2;j++){
  const wr=cos[j],wi=sin[j],a=off+j,b=a+len/2,tr=real[b]*wr-imag[b]*wi,ti=real[b]*wi+imag[b]*wr;
  real[b]=real[a]-tr;imag[b]=imag[a]-ti;real[a]+=tr;imag[a]+=ti;
 }
 let max=0,index=0;for(let k=1;k<=size/2;k++){const power=real[k]**2+imag[k]**2;if(power>max){max=power;index=k;}}
 return max>1e-16?{peakBinHz:index*m.rate/size,resolutionHz:m.rate/size,fftFrames:size}:null;
}
const db=v=>v>0?20*Math.log10(v):null;
function* evidenceIterator(bytes,windowMs){
 const m=inspectLocalPcmWav(bytes);
 if(!Number.isInteger(windowMs)||windowMs<100||windowMs>2000)fail();
 const step=Math.max(1,Math.round(m.rate*windowMs/1000)),count=Math.ceil(m.frames/step);if(count>MAX_EVIDENCE_WINDOWS)fail();
 const view=new DataView(bytes),windows=[],scratch=makeSpectrumScratch();
 for(let start=0;start<m.frames;start+=step){
  const frames=Math.min(step,m.frames-start),channels=[];
  for(let c=0;c<m.channels;c++){
   let peak=0,sum=0,squares=0,railSamples=0,zeroSamples=0;
   for(let j=0;j<frames;j++){const raw=view.getInt16(m.dataOffset+((start+j)*m.channels+c)*2,true),x=raw/32768;peak=Math.max(peak,Math.abs(x));sum+=x;squares+=x*x;if(raw===-32768||raw===32767)railSamples++;if(raw===0)zeroSamples++;}
   const rms=Math.sqrt(squares/frames);
   channels.push({channel:c,peak,rms,peakDbfs:db(peak),rmsDbfs:db(rms),dcMean:sum/frames,railSamples,zeroSamples,silent:zeroSamples===frames,spectrum:spectrum(view,m,start,frames,c,scratch)});
  }
  windows.push({firstFrame:start,frames,startMs:start*1000/m.rate,endMs:(start+frames)*1000/m.rate,channels});
  yield;
 }
 return {format:'PCM16',rate:m.rate,channels:m.channels,frames:m.frames,durationMs:m.frames*1000/m.rate,windowMs,windows,source:'operator-selected-wav',audioMeasured:true,runtimeAttested:false,simulatorOriginVerified:false,layerIsolationVerified:false,sourceModified:false};
}

export function measureAudioEvidence(bytes,{windowMs=250}={}){
 const iterator=evidenceIterator(bytes,windowMs);
 for(;;){const next=iterator.next();if(next.done)return next.value;}
}
// A task-queue yield, not a microtask: lets the renderer paint and handle cancel.
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function measureAudioEvidenceCooperative(bytes,{windowMs=250,signal,yieldControl=yieldTask}={}){
 const check=()=>{if(signal?.aborted)throw Error('AUDIO_EVIDENCE_CANCELLED');};
 const iterator=evidenceIterator(bytes,windowMs);
 try{
  let count=0;
  check();
  for(;;){const next=iterator.next();if(next.done){check();return next.value;}if(++count%4===0){await yieldControl();check();}}
 }finally{iterator.return();}
}
export function parseEvidenceTelemetry(snapshot){
 if(!snapshot||!Array.isArray(snapshot.history)||snapshot.history.length>MAX_TELEMETRY_POINTS)fail();
 let lastTime=-1,lastSeq=0;
 return snapshot.history.map(r=>{
  if(!r||!Number.isSafeInteger(r.timeMs)||r.timeMs<0||r.timeMs>3600000||r.timeMs<lastTime||!Number.isSafeInteger(r.sequence)||r.sequence<=lastSeq||typeof r.breakBefore!=='boolean')fail();
  for(const [k,a,b] of [['rpm',0,100000],['speed',-1000,1000],['throttle',0,1],['brake',0,1],['clutch',0,1]])if(r[k]!==null&&!finite(r[k],a,b))fail();
  lastTime=r.timeMs;lastSeq=r.sequence;
  return {timeMs:r.timeMs,sequence:r.sequence,breakBefore:r.breakBefore,rpm:r.rpm,speed:r.speed,throttle:r.throttle,brake:r.brake,clutch:r.clutch};
 });
}
export function alignEvidence(evidence,snapshot,{audioAnchorMs,telemetryAnchorMs,maxSkewMs=150}={}){
 if(!finite(audioAnchorMs,0,evidence.durationMs)||!finite(telemetryAnchorMs,0,3600000)||!Number.isInteger(maxSkewMs)||maxSkewMs<1||maxSkewMs>1000)fail();
 const points=parseEvidenceTelemetry(snapshot);
 if(!points.length||telemetryAnchorMs<points[0].timeMs||telemetryAnchorMs>points.at(-1).timeMs)fail();
 let j=0,aligned=0;
 const rows=evidence.windows.map(w=>{
  const target=(w.startMs+w.endMs)/2-audioAnchorMs+telemetryAnchorMs;
  while(j+1<points.length&&points[j+1].timeMs<=target)j++;
  const a=points[j],b=points[j+1];let status='unmatched',point=null,skewMs=null;
  if(target>=points[0].timeMs&&target<=points.at(-1).timeMs){
   if(b?.breakBefore&&target>a.timeMs&&target<b.timeMs)status='gap';
   else{const candidate=b&&Math.abs(b.timeMs-target)<Math.abs(a.timeMs-target)?b:a;const skew=candidate.timeMs-target;if(Math.abs(skew)<=maxSkewMs){point=candidate;skewMs=skew;status='aligned-estimate';aligned++;}}
  }
  return {firstFrame:w.firstFrame,telemetryTargetMs:target,status,skewMs,point};
 });
 return {method:'manual-offset-nearest',audioAnchorMs,telemetryAnchorMs,maxSkewMs,aligned,total:rows.length,rows,clockSynchronizationVerified:false,driftEstimated:false,runtimeAttested:false,simulatorOriginVerified:false,layerIsolationVerified:false};
}
