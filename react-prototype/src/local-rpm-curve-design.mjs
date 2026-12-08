// R05.4D.3: complementary linear candidate curves; never writes configuration.
import {evaluateLocalRpmLayers,MAX_RPM_LAYERS} from './local-omsi-rpm.mjs';
const fail=()=>{throw Error('LOCAL_RPM_CURVE_REFUSED');};
export function designLocalRpmCurves(layers,overlapPercent){
 if(!Array.isArray(layers)||layers.length<2||layers.length>MAX_RPM_LAYERS||new Set(layers.map(l=>l.line)).size!==layers.length||
 !Number.isSafeInteger(overlapPercent)||overlapPercent<20||overlapPercent>100)fail();
 evaluateLocalRpmLayers(layers,1200);
 const sorted=[...layers].sort((a,b)=>a.pitch.reference-b.pitch.reference);
 if(sorted.some((l,i)=>!Number.isFinite(l.pitch.reference)||l.pitch.reference<1||l.pitch.reference>5000||
 !/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(l.pitch.variable)||(i&&l.pitch.reference-sorted[i-1].pitch.reference<50)))fail();
 const round=n=>Math.round(n*1000)/1000;
 const transitions=Object.freeze(sorted.slice(1).map((l,i)=>{
  const a=sorted[i].pitch.reference,b=l.pitch.reference,mid=(a+b)/2,half=(b-a)*overlapPercent/200;
  return Object.freeze({from:sorted[i].line,to:l.line,start:round(mid-half),end:round(mid+half)});
 }));
 const knots=[...new Set([0,...transitions.flatMap(t=>[t.start,t.end]),5000])].sort((a,b)=>a-b);
 const weights=rpm=>{
  const w=Array(sorted.length).fill(0);
  for(let i=0;i<transitions.length;i++){
   const t=transitions[i];
   if(rpm<t.start){w[i]=1;return w;}
   if(rpm<=t.end){const f=(rpm-t.start)/(t.end-t.start);w[i]=1-f;w[i+1]=f;return w;}
  }
  w[w.length-1]=1;return w;
 };
 const profiles=Object.freeze(sorted.map((l,i)=>{
  const points=Object.freeze(knots.map(x=>Object.freeze({x,y:weights(x)[i]})));
  const cfgBlock=['[volcurve]',l.pitch.variable,...points.flatMap(p=>['[pnt]',String(p.x),String(p.y)])].join('\n');
  return Object.freeze({line:l.line,path:l.path,reference:l.pitch.reference,points,cfgBlock});
 }));
 const candidateLayers=Object.freeze(layers.map(l=>Object.freeze({...l,curves:Object.freeze([profiles.find(p=>p.line===l.line).points])})));
 const sampleRpms=[...new Set([...Array.from({length:101},(_,i)=>i*50),...knots])].sort((a,b)=>a-b);
 const sweep=Object.freeze(sampleRpms.map(rpm=>{
  const original=evaluateLocalRpmLayers(layers,rpm),candidate=evaluateLocalRpmLayers(candidateLayers,rpm);
  return Object.freeze({rpm,originalGain:original.reduce((n,v)=>n+v.gain,0),candidateGain:candidate.reduce((n,v)=>n+v.gain,0),
   candidateActive:candidate.filter(v=>v.rate!==null&&v.gain>.001).length,unsupportedWeighted:sorted.filter((l,i)=>weights(rpm)[i]>0&&candidate.find(v=>v.line===l.line).rate===null).length});
 }));
 return Object.freeze({overlapPercent,profiles,transitions,candidateLayers,sweep,sourceModified:false,simulatorCompatibilityVerified:false});
}
