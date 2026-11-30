// SS08.1: read-only semantic projection of a strict synthetic OMSI sound.cfg subset.
import {inspectFixtureSoundReferences} from './sound-references.mjs';
const fail=()=>{throw Error('FIXTURE_OMSI_SOUND_MODEL_REFUSED');};
const freeze=Object.freeze;
const number=(s,min,max)=>{
 if(typeof s!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s))fail();
 const n=Number(s);if(!Number.isFinite(n)||n<min||n>max)fail();return n===0?0:n;
};
const variable=s=>{if(typeof s!=='string'||!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(s))fail();return s;};
const arity=(b,n)=>{if(b.values.length!==n)fail();};
export function inspectFixtureOmsiSoundModel(input){
 try{return inspect(input);}catch{fail();}
}
function inspect(input){
 // Reuse the existing byte, encoding, path, scope and reference limits.
 const evidence=inspectFixtureSoundReferences(input);
 if(evidence.format!=='cfg')fail();
 const lines=new TextDecoder(input.encoding,{fatal:true}).decode(input.bytes).split(/\r?\n/);
 const blocks=[];let b=null;
 for(let i=0;i<lines.length;i++){
  const s=lines[i].trim();if(!s)continue;
  const m=/^\[(3d|[A-Za-z][A-Za-z0-9_]*)\]$/.exec(s);
  if(m){b={tag:m[1],line:i+1,values:[]};blocks.push(b);}
  else if(b)b.values.push(s);
 }
 const layers=[],unsupported=[];let layer=null,curve=null,ref=0;
 const closeCurve=()=>{if(curve&&!curve.points.length)fail();curve=null;};
 const addOnce=(key,value)=>{if(!layer||layer[key]!==null)fail();layer[key]=value;};
 for(const block of blocks){
  const {tag,line,values:v}=block;
  if(tag!=='pnt')closeCurve();
  if(tag==='sound'||tag==='loopsound'){
   arity(block,tag==='sound'?2:5);
   const reference=evidence.references[ref++];
   if(!reference||reference.path!==v[0].replace(/\\/g,'/'))fail();
   const volume=number(v.at(-1),0,16);
   let pitch=null;
   if(tag==='loopsound'){
    const rate=number(v[1],100,384000);if(!Number.isSafeInteger(rate))fail();
    pitch=freeze({sampleRate:rate,variable:variable(v[2]),reference: number(v[3],Number.MIN_VALUE,1e9)});
   }
   layer={kind:tag,line,path:reference.path,volume,pitch,position:null,direction:null,viewpoint:null,trigger:null,noLoop:false,curves:[],conditions:[]};
   layers.push(layer);continue;
  }
  if(!['3d','dir','viewpoint','trigger','noloop','volcurve','pnt','conditionSingle','conditionInt','conditionBool'].includes(tag)){
   unsupported.push(freeze({tag,line,layerLine:layer?.line??null,valueCount:v.length}));
   continue;
  }
  if(!layer)fail();
  switch(tag){
   case '3d':arity(block,4);addOnce('position',freeze({x:number(v[0],-1e6,1e6),y:number(v[1],-1e6,1e6),z:number(v[2],-1e6,1e6),range:number(v[3],Number.MIN_VALUE,1e6)}));break;
   case 'dir':arity(block,3);addOnce('direction',freeze(v.map(s=>number(s,-1e6,1e6))));break;
   case 'viewpoint':{arity(block,1);const mask=number(v[0],1,7);if(!Number.isInteger(mask))fail();addOnce('viewpoint',mask);break;}
   case 'trigger':arity(block,1);addOnce('trigger',variable(v[0]));break;
   case 'conditionSingle':case 'conditionInt':case 'conditionBool':{
    arity(block,tag==='conditionBool'?2:3);
    const value=number(v[1],tag==='conditionBool'?0:-1e9,tag==='conditionBool'?1:1e9);
    if(tag!=='conditionSingle'&&!Number.isInteger(value))fail();
    const relation=tag==='conditionBool'?1:number(v[2],0,5);if(!Number.isInteger(relation))fail();
    layer.conditions.push(freeze({kind:tag,line,variable:variable(v[0]),value,relation}));break;
   }
   case 'noloop':arity(block,0);if(layer.noLoop)fail();layer.noLoop=true;break;
   case 'volcurve':arity(block,1);curve={variable:variable(v[0]),line,points:[]};layer.curves.push(curve);break;
   case 'pnt':{
    arity(block,2);if(!curve)fail();
    const x=number(v[0],-1e9,1e9),y=number(v[1],0,16);
    if(curve.points.length&&x<=curve.points.at(-1).x)fail();
    curve.points.push(freeze({x,y}));break;
   }
  }
 }
 closeCurve();if(!layers.length||ref!==evidence.references.length)fail();
 for(const l of layers){
  for(const c of l.curves){freeze(c.points);freeze(c);}freeze(l.curves);freeze(l.conditions);freeze(l);
 }
 return freeze({schemaVersion:1,scope:evidence.scope,source:evidence.source,layers:freeze(layers),
  unsupported:freeze(unsupported),supportedSubsetComplete:unsupported.length===0,
  realReadsPerformed:false,dependenciesResolved:false,scriptsExecuted:false,audioPlayed:false,
  simulatorCompatibilityVerified:false,operationsEnabled:false});
}
