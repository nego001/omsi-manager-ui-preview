// SS05: bounded offline mono-track to stereo mixer. No filesystem, playback or native API.
const fail=()=>{throw Error('FIXTURE_MIX_REFUSED');};
const finite=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
function record(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();out[k]=d.value;}return out;
}
function dense(a,min,max,read){
 if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||!integer(a.length,min,max)||Reflect.ownKeys(a).length!==a.length+1)fail();
 return Array.from({length:a.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(a,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();return read(d.value);});
}
const db=v=>10**(v/20);
function metrics(a){
 let peak=0,power=0;for(const x of a){peak=Math.max(peak,Math.abs(x));power+=x*x;}
 return Object.freeze({peak,rms:Math.sqrt(power/a.length),peakDbfs:peak?20*Math.log10(peak):null});
}
export function mixFixtureTracks(input){
 const x=record(input,['scope','rate','frames','tracks','masterDb','ceilingDb']);
 if(x.scope!=='synthetic-fixture'||!integer(x.rate,8000,96000)||!integer(x.frames,1,32768)||!finite(x.masterDb,-60,12)||!finite(x.ceilingDb,-24,0))fail();
 const tracks=dense(x.tracks,1,8,t=>{
  const q=record(t,['id','samples','offset','gainDb','pan','mute','solo','fadeIn','fadeOut']);
  if(typeof q.id!=='string'||!/^[a-z][a-z0-9-]{0,31}$/.test(q.id)||!integer(q.offset,0,x.frames-1)||!finite(q.gainDb,-60,12)||!finite(q.pan,-1,1)||typeof q.mute!=='boolean'||typeof q.solo!=='boolean')fail();
  const samples=dense(q.samples,1,x.frames-q.offset,v=>{if(!integer(v,-32768,32767))fail();return v;});
  if(!integer(q.fadeIn,0,samples.length)||!integer(q.fadeOut,0,samples.length)||q.fadeIn+q.fadeOut>samples.length)fail();
  return {...q,samples};
 });
 if(new Set(tracks.map(t=>t.id)).size!==tracks.length)fail();
 const solo=tracks.some(t=>t.solo),left=new Float64Array(x.frames),right=new Float64Array(x.frames),reports=[];
 for(const t of tracks){
  const active=!t.mute&&(!solo||t.solo),angle=(t.pan+1)*Math.PI/4,g=db(t.gainDb),l=t.pan===1?0:Math.cos(angle)*g,r=t.pan===-1?0:Math.sin(angle)*g;
  let peak=0,power=0;
  if(active)for(let i=0;i<t.samples.length;i++){
   const fade=Math.min(t.fadeIn?Math.min(1,i/t.fadeIn):1,t.fadeOut?Math.min(1,(t.samples.length-1-i)/t.fadeOut):1);
   const v=t.samples[i]/32768*fade,a=v*l,b=v*r;
   left[t.offset+i]+=a;right[t.offset+i]+=b;
   peak=Math.max(peak,Math.abs(a),Math.abs(b));power+=a*a+b*b;
  }
  reports.push(Object.freeze({id:t.id,active,offset:t.offset,frames:t.samples.length,peak,rms:Math.sqrt(power/(2*x.frames)),pan:t.pan}));
 }
 const master=db(x.masterDb),pre=new Float64Array(x.frames*2);
 for(let i=0;i<x.frames;i++){pre[i*2]=left[i]*master;pre[i*2+1]=right[i]*master;}
 const preMetrics=metrics(pre),ceilingSample=Math.floor(32767*db(x.ceilingDb));
 const protection=preMetrics.peak?Math.min(1,ceilingSample/(32768*preMetrics.peak)):1;
 const output=Array.from(pre,v=>{const n=Math.sign(v)*Math.round(Math.abs(v)*32768*protection);if(!integer(n,-ceilingSample,ceilingSample))fail();return n===0?0:n;});
 const post=metrics(output.map(v=>v/32768));
 return Object.freeze({scope:x.scope,rate:x.rate,frames:x.frames,channels:2,tracks:Object.freeze(reports),samples:Object.freeze(output),preMetrics,outputMetrics:post,ceilingSample,peakProtectionGain:protection,sourcePreserved:true,truePeakVerified:false,operationsEnabled:false});
}
