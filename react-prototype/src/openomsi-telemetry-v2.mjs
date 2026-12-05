// R05.5D.1 — public openOMSI telemetry v2 projection. No simulator control.
export const MAX_TELEMETRY_BYTES=2*1024*1024;
const reject=()=>{throw Error('TELEMETRY_REFUSED');};
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function decodeOpenOmsiTelemetry(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<1||bytes.byteLength>MAX_TELEMETRY_BYTES)reject();
 let v;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{reject();}
 if(!obj(v)||v.version!==2||!Number.isSafeInteger(v.pid)||v.pid<1||v.pid>4294967295||!num(v.updated,1,1e11)||typeof v.paused!=='boolean'||!Object.hasOwn(v,'player'))reject();
 const p=v.player;
 if(p!==null&&(!obj(p)||!num(p.speed_kmh,-1000,1000)||!Number.isSafeInteger(p.passengers)||p.passengers<0||p.passengers>100000||!num(p.delay_s,-1e9,1e9)))reject();
 return Object.freeze({version:2,pid:v.pid,updated:v.updated,paused:v.paused,player:p===null?null:Object.freeze({speedKmh:p.speed_kmh,passengers:p.passengers,delaySeconds:p.delay_s})});
}
export function assessTelemetry(snapshot,previous,nowSeconds){
 if(!num(nowSeconds,1,1e11)||!snapshot)reject();
 const ageSeconds=nowSeconds-snapshot.updated;
 const same=previous?.pid===snapshot.pid;
 const clockRegression=Boolean(same&&snapshot.updated<previous.updated);
 const sessionChanged=Boolean(previous&&previous.pid!==snapshot.pid);
 const freshness=ageSeconds< -2?'future':ageSeconds>5?'stale':clockRegression?'regressed':same&&snapshot.updated===previous.updated?'same-timestamp':'fresh';
 return Object.freeze({source:'openomsi-telemetry-v2',freshness,ageSeconds,sessionChanged,paused:snapshot.paused,player:snapshot.player,rpm:null,gear:null,pitchRatio:null,gain:null,runtimeAttested:false,vehicleIdentityVerified:false,sourceModified:false});
}
