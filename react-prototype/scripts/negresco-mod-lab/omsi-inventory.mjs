// F4.05A.1: bounded OMSI layout inventory from synthetic buffers only.
import {createHash} from 'node:crypto';
import {buildFixtureIndex} from '../negresco-reader/index.mjs';
import {identifyFixtureFormat} from '../negresco-reader/format.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_INVENTORY_REFUSED');};
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const kinds=Object.freeze({vehicles:'vehicle',maps:'map',sceneryobjects:'scenery',splines:'spline'});
const roles=Object.freeze({bus:'vehicle-definition',ovh:'vehicle-definition',cfg:'configuration',osc:'script',o3d:'model',dds:'texture',png:'texture',jpg:'texture',jpeg:'texture',bmp:'texture',tga:'texture',wav:'audio',ogg:'audio',sco:'scenery-definition',sli:'spline-definition',map:'map-tile',hof:'destination-data',zip:'archive',rar:'archive','7z':'archive',cti:'repaint-config',txt:'text'});
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function extension(path){const name=path.split('/').at(-1),i=name.lastIndexOf('.');const ext=i>0?name.slice(i+1).toLowerCase():'';return /^[a-z0-9]{1,12}$/.test(ext)?ext:'';}
function freezeReport(value){if(value&&typeof value==='object'){for(const v of Object.values(value))freezeReport(v);Object.freeze(value);}return value;}
export function inventoryFixtureOmsiMod(input){
 try{
  const x=exact(input,['scope','entries','maxReportBytes']);
  if(x.scope!=='synthetic-fixture'||!int(x.maxReportBytes,1,2*1024*1024)||!Array.isArray(x.entries)||x.entries.length>256||Reflect.ownKeys(x.entries).length!==x.entries.length+1)refuse();
  const entries=[];let totalBytes=0;
  for(let i=0;i<x.entries.length;i++){
   const d=Object.getOwnPropertyDescriptor(x.entries,String(i));if(!d||!Object.hasOwn(d,'value'))refuse();
   const e=exact(d.value,['path','kind','bytes']);
   if(e.kind==='file'){
    if(!Buffer.isBuffer(e.bytes)||e.bytes.length>16*1024*1024-totalBytes)refuse();
    totalBytes+=e.bytes.length;entries.push({...e,bytes:Buffer.from(e.bytes)});
   }else if(e.kind==='directory'&&e.bytes===null)entries.push(e);else refuse();
  }
  const idx=buildFixtureIndex({scope:x.scope,entries,limits:{maxEntries:256,maxNodes:4096,maxDepth:32,maxBytes:16*1024*1024,maxEntryBytes:16*1024*1024}});
  const raw=new Map(entries.map(e=>[e.path,e]));
  const groups=new Map(),files=[],outside=[];
  for(const e of idx.entries){
   const parts=e.path.split('/'),kind=Object.hasOwn(kinds,parts[0].toLowerCase())?kinds[parts[0].toLowerCase()]:null;
   // A top-level file or a file directly under a category is not a package folder.
   const groupPath=kind&&(parts.length>=3||(parts.length===2&&e.kind==='directory'))?parts.slice(0,2).join('/'):null;
   let group=null;
   if(groupPath){
    if(!groups.has(groupPath))groups.set(groupPath,{path:groupPath,kind,files:0,bytes:0,vehicleDefinitions:[],roles:{}});
    group=groups.get(groupPath);
   }
   if(e.kind!=='file')continue;
   const ext=extension(e.path),role=Object.hasOwn(roles,ext)?roles[ext]:'other';
   const signature=identifyFixtureFormat({scope:x.scope,bytes:raw.get(e.path).bytes,extension:ext});
   const vehicleDefinitionCandidate=group?.kind==='vehicle'&&parts.length===3&&role==='vehicle-definition';
   if(group){
    group.files++;group.bytes+=e.size;group.roles[role]=(group.roles[role]||0)+1;
    if(vehicleDefinitionCandidate)group.vehicleDefinitions.push(e.path);
   }else outside.push(e.path);
   files.push({path:e.path,size:e.size,sha256:e.contentDigest,group:groupPath,extension:ext,roleHint:role,
    signatureStatus:signature.status,signatureFormat:signature.format,extensionMatch:signature.extensionMatch,
    vehicleDefinitionCandidate:Boolean(vehicleDefinitionCandidate),fullFormatValidated:false});
  }
  const packages=[...groups.values()].map(g=>({...g,roles:Object.fromEntries(Object.entries(g.roles).sort(([a],[b])=>a<b?-1:a>b?1:0))}));
  const body={schema:'negresco.omsi-inventory-fixture.v1',scope:x.scope,indexDigest:idx.indexDigest,
   summary:{entries:idx.entryCount,files:files.length,bytes:idx.totalBytes,packages:packages.length,ungroupedFiles:outside.length,
    vehicleDefinitionCandidates:files.filter(f=>f.vehicleDefinitionCandidate).length,
    signatureMismatches:files.filter(f=>f.extensionMatch===false).length},
   packages,files,ungroupedFiles:outside,layoutValidated:true,gameIdentityVerified:false,fullAnalysisComplete:false,
   compatibilityVerified:false,realReadsPerformed:false,operationsEnabled:false};
  const report={...body,inventoryDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>x.maxReportBytes)refuse();
  return freezeReport(report);
 }catch{refuse();}
}
