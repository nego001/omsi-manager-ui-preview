// R05.5C: correlate explicitly imported observations, never launch or attest a simulator.
export const MAX_AUDIO_TRACE_BYTES=2*1024*1024,MAX_AUDIO_TRACE_EVENTS=8192;
const refuse=()=>{throw Error('LOCAL_AUDIO_TRACE_REFUSED');};
const shape=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const name=x=>typeof x==='string'&&x.length>0&&x.length<=1024&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(x);
const num=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const key=(kind,parent,line,path)=>JSON.stringify([kind,parent,line,path]);
export function validateRuntimeAudioTrace(bytes,map){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>MAX_AUDIO_TRACE_BYTES||!map||!Array.isArray(map.rows)||map.rows.length>8192)refuse();
 let t;try{t=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{refuse();}
 if(!shape(t,['schemaVersion','source','busPath','events'])||t.schemaVersion!==1||!['operator-recorded','external-export','synthetic-test'].includes(t.source)||!name(t.busPath)||t.busPath!==map.busPath||!Array.isArray(t.events)||!t.events.length||t.events.length>MAX_AUDIO_TRACE_EVENTS)refuse();
 const refs=new Map();
 for(const r of map.rows){
  if(!['wav','trigger-name'].includes(r.kind))continue;
  const k=key(r.kind,r.parent,r.line,r.path),group=refs.get(k)??[];group.push(r);refs.set(k,group);
 }
 const seen=new Set(),results=[];let previous=-1,matched=0,unmatched=0,ambiguous=0,dependencyReview=0,measurements=0,peakGain=null,minPitch=null,maxPitch=null;
 for(const e of t.events){
  if(!shape(e,['timeMs','kind','cfg','line','name','gain','pitchRatio'])||!Number.isSafeInteger(e.timeMs)||e.timeMs<previous||e.timeMs<0||e.timeMs>86400000||!['sample','start','stop','trigger'].includes(e.kind)||!name(e.cfg)||!name(e.name)||!Number.isSafeInteger(e.line)||e.line<1||e.line>16384)refuse();
  previous=e.timeMs;
  const sample=e.kind==='sample';
  if(sample?(!num(e.gain,0,16)||!num(e.pitchRatio,0,64)):(e.gain!==null||e.pitchRatio!==null))refuse();
  const k=key(e.kind==='trigger'?'trigger-name':'wav',e.cfg,e.line,e.name),hits=refs.get(k)??[];
  let status;
  if(!hits.length){status='unmatched';unmatched++;}
  else if(hits.length!==1){status='ambiguous';ambiguous++;}
  else if(!['present-unread','declared-not-executed'].includes(hits[0].status)){status='dependency-review';dependencyReview++;}
  else{status='matched-declaration';matched++;seen.add(k);}
  if(sample&&status==='matched-declaration'){measurements++;peakGain=peakGain===null?e.gain:Math.max(peakGain,e.gain);minPitch=minPitch===null?e.pitchRatio:Math.min(minPitch,e.pitchRatio);maxPitch=maxPitch===null?e.pitchRatio:Math.max(maxPitch,e.pitchRatio);}
  results.push(Object.freeze({...e,status}));
 }
 const eligible=[...refs.values()].filter(x=>x.length===1&&['present-unread','declared-not-executed'].includes(x[0].status)).length;
 return Object.freeze({source:t.source,busPath:t.busPath,eventCount:t.events.length,matched,unmatched,ambiguous,dependencyReview,coveredDeclarations:seen.size,eligibleDeclarations:eligible,measurements,peakGain,minPitch,maxPitch,results:Object.freeze(results),runtimeAttested:false,simulatorCompatibilityVerified:false,sourceModified:false});
}
