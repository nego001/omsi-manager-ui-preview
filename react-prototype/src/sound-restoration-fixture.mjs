// Known clean signal is used ONLY for evaluation, never as restoration input.
import {restoreFixtureAudio} from './sound-restoration-core.mjs';
const rate=8192,profileFrames=1024,frames=8192;
export function createRestorationFixture(){
 const clean=Array.from({length:frames},(_,i)=>i<profileFrames?0:(Math.round(10000*Math.sin(2*Math.PI*256*i/rate))||0));
 const noisy=clean.map((v,i)=>v+Math.round(2600*Math.sin(2*Math.PI*2048*i/rate)));
 // Inject at a phase with consistent immediate neighbors; keep challenging phase in regression.
 for(const i of [3074,5122,7170])noisy[i]+=18000;
 const rail=Array.from({length:512},(_,i)=>i>=100&&i<105?32767:i>=200&&i<204?-32768:0);
 return Object.freeze({rate,profileFrames,clean:Object.freeze(clean),noisy:Object.freeze(noisy),rail:Object.freeze(rail)});
}
export function evaluateRestorationFixture({strength,declick}){
 const f=createRestorationFixture(),r=restoreFixtureAudio({scope:'synthetic-fixture',samples:f.noisy,rate:f.rate,noiseProfileFrames:f.profileFrames,strength,declick,clickThreshold:11000});
 // Ignore calibration and first/last 512 samples for the reported evaluation.
 let signal=0,before=0,after=0;
 for(let i=f.profileFrames+512;i<f.clean.length-512;i++){
  signal+=f.clean[i]**2;before+=(f.noisy[i]-f.clean[i])**2;after+=(r.samples[i]-f.clean[i])**2;
 }
 const snr=e=>e===0?null:10*Math.log10(signal/e);
 const baseline=snr(before),treated=snr(after);
 return Object.freeze({fixture:f,result:r,baselineSnrDb:baseline,treatedSnrDb:treated,improvementDb:treated===null||baseline===null?null:treated-baseline,evaluationFrames:f.clean.length-f.profileFrames-1024});
}
