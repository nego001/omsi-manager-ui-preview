// Explicit untrusted loopback datagram projection. Never interpret paths as filesystem locations.
export const BRIDGE_PORT=47836,MAX_BRIDGE_BYTES=8192;
const refuse=()=>{throw Error('BRIDGE_PACKET_REFUSED');};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const ranges={speed:[-1000,1000],rpm:[0,100000],gear:[-1,128],throttle:[0,1],brake:[0,1],clutch:[0,1]};
const flags=['engine','electrics','doors_open','handbrake','horn','stop_request'];
const fields=new Set(['version','source','sequence','active','busFile','custom',...Object.keys(ranges),...flags]);
const ident=k=>/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(k);
export function decodeBridgePacket(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<1||bytes.byteLength>MAX_BRIDGE_BYTES)refuse();
 let p;try{p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{refuse();}
 if(!obj(p)||Object.keys(p).some(k=>!fields.has(k))||p.version!==1||p.source!=='negresco-openomsi-bridge'||!Number.isSafeInteger(p.sequence)||p.sequence<1||typeof p.active!=='boolean')refuse();
 if(!p.active&&Object.keys(p).length!==4)refuse();
 const signals={};
 for(const [k,[a,b]] of Object.entries(ranges)){
  if(Object.hasOwn(p,k)&&(!num(p[k],a,b)||(k==='gear'&&!Number.isInteger(p[k]))))refuse();
  signals[k]=p[k]??null;
 }
 for(const k of flags){if(Object.hasOwn(p,k)&&typeof p[k]!=='boolean')refuse();signals[k]=p[k]??null;}
 let busFile=null;
 if(Object.hasOwn(p,'busFile')){
  if(typeof p.busFile!=='string'||p.busFile.length<1||p.busFile.length>512)refuse();
  busFile=p.busFile.replace(/\\/g,'/');
  if(/[:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(busFile)||!busFile.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[. ]$/.test(s))||!/\.(bus|ovh)$/i.test(busFile))refuse();
 }
 const custom=Object.create(null);
 if(Object.hasOwn(p,'custom')){
  if(!obj(p.custom)||Object.keys(p.custom).length>16)refuse();
  for(const [k,v] of Object.entries(p.custom)){if(!ident(k)||!num(v,-1e9,1e9))refuse();custom[k]=v;}
 }
 return Object.freeze({source:p.source,sequence:p.sequence,active:p.active,busFile,signals:Object.freeze(signals),custom:Object.freeze(custom),runtimeAttested:false,vehicleIdentityVerified:false,audioMeasured:false});
}
export function trackBridgeSequence(packet,previous){
 const same=previous!==null&&previous!==undefined;
 const delta=same?packet.sequence-previous:0;
 return Object.freeze({sequence:packet.sequence,order:!same?'first':delta===0?'duplicate':delta<0?'regressed-or-restarted':delta>1?'gap':'next',missingEstimate:delta>1?delta-1:0});
}
