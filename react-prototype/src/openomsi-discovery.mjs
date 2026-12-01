// R05.5A — strict local observation report; imported data is not attestation.
export const MAX_DISCOVERY_REPORT_BYTES=8192;
const fail=()=>{throw Error('OPENOMSI_DISCOVERY_REFUSED');};
const oneOf=(x,a)=>a.includes(x);
const exact=(x,keys)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function inspectOpenOmsiHeader(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength>4096)fail();
 const d=new DataView(bytes),n=d.byteLength;
 if(n>=64&&d.getUint32(0,false)===0x7f454c46&&d.getUint8(4)===2&&d.getUint8(5)===1&&d.getUint8(6)===1&&d.getUint32(20,true)===1&&d.getUint16(52,true)===64&&[2,3].includes(d.getUint16(16,true))){
  const machine=d.getUint16(18,true);
  if(machine===62||machine===183)return Object.freeze({format:'elf64',architecture:machine===62?'x64':'arm64'});
 }
 if(n>=64&&d.getUint16(0,false)===0x4d5a){
  const p=d.getUint32(60,true);
  if(p>=64&&p+26<=n&&d.getUint32(p,true)===0x4550&&d.getUint16(p+20,true)>=112&&p+24+d.getUint16(p+20,true)<=n&&d.getUint16(p+24,true)===0x20b&&(d.getUint16(p+22,true)&2)!==0&&(d.getUint16(p+22,true)&0x2000)===0){
   const machine=d.getUint16(p+4,true);
   if(machine===0x8664||machine===0xaa64)return Object.freeze({format:'pe64',architecture:machine===0x8664?'x64':'arm64'});
  }
 }
 return Object.freeze({format:'unrecognized',architecture:null});
}
export function parseOpenOmsiDiscovery(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).byteLength>MAX_DISCOVERY_REPORT_BYTES)fail();
 let x;try{x=JSON.parse(text);}catch{fail();}
 if(!exact(x,['schema','host','binary','content','runtimeStarted','versionVerified','liveTelemetryVerified','installationVerified'])||
 x.schema!=='NEGRESCO_OPENOMSI_DISCOVERY_V1'||!oneOf(x.host,['linux','win32'])||
 x.runtimeStarted!==false||x.versionVerified!==false||x.liveTelemetryVerified!==false||x.installationVerified!==false||
 !exact(x.binary,['name','format','architecture','headerBytes','hostMatch','executeBit'])||
 !oneOf(x.binary.name,['openomsi','openomsi.exe'])||!oneOf(x.binary.format,['elf64','pe64','unrecognized'])||
 !oneOf(x.binary.architecture,['x64','arm64',null])||!Number.isSafeInteger(x.binary.headerBytes)||x.binary.headerBytes<0||x.binary.headerBytes>4096||
 typeof x.binary.hostMatch!=='boolean'||!oneOf(x.binary.executeBit,[true,false,null])||
 !exact(x.content,['omsiExe','maps','vehicles'])||Object.values(x.content).some(v=>!oneOf(v,['observed','missing','refused'])))fail();
 const b=x.binary;
 if((b.format==='unrecognized')!==(b.architecture===null)||
 b.format!=='unrecognized'&&b.headerBytes<64||
 b.hostMatch&&!(x.host==='linux'&&b.format==='elf64'&&b.name==='openomsi'||x.host==='win32'&&b.format==='pe64'&&b.name==='openomsi.exe')||
 (x.host==='win32')!==(b.executeBit===null))fail();
 return Object.freeze({...x,binary:Object.freeze({...b}),content:Object.freeze({...x.content})});
}
