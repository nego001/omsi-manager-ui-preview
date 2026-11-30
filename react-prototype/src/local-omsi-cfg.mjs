// R04.1: browser-safe, read-only inventory of explicitly selected OMSI CFG bytes.
export const MAX_LOCAL_CFG_BYTES=1048576;
const fail=()=>{throw Error('LOCAL_OMSI_CFG_REFUSED');};
const known=new Set(['sound','loopsound','3d','dir','viewpoint','trigger','noloop','volcurve','pnt','conditionSingle','conditionInt','conditionBool']);
function pathStatus(raw){
 if(!raw||raw.length>1024||!/\.wav$/i.test(raw))return 'invalid-reference';
 const p=raw.replace(/\\/g,'/');
 if(p.startsWith('/')||/[:*?"<>|\x00-\x1f\x7f]/u.test(p)||p.split('/').some(x=>!x||x==='.'||x==='..'||/[. ]$/.test(x)))return 'unsafe-path';
 return 'declared-relative';
}
const numeric=(s,min,max)=>typeof s==='string'&&/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)&&Number.isFinite(Number(s))&&Number(s)>=min&&Number(s)<=max?Number(s):null;
export function inspectLocalOmsiCfg(bytes,encoding='windows-1252'){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>MAX_LOCAL_CFG_BYTES||!['utf-8','windows-1252'].includes(encoding))fail();
 let text;try{text=new TextDecoder(encoding,{fatal:true}).decode(bytes);}catch{fail();}
 if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/u.test(text)||/\r(?!\n)/.test(text))fail();
 const lines=text.split(/\r?\n/);if(lines.length>16384||lines.some(s=>s.length>2048))fail();
 const blocks=[];let block=null,preambleLines=0;
 for(let i=0;i<lines.length;i++){
  const s=lines[i].trim();if(!s)continue;
  const m=/^\[([A-Za-z0-9_]{1,80})\]$/.exec(s);
  if(m){if(blocks.length>=4096)fail();block={tag:m[1],line:i+1,values:[]};blocks.push(block);}
  else if(block)block.values.push({text:s,line:i+1});else preambleLines++;
 }
 if(!blocks.length)fail();
 const layers=[],issues=[],directives=[];let layerLine=null;
 for(const b of blocks){
  const {tag,line,values}=b,isLayer=tag==='sound'||tag==='loopsound';
  if(isLayer){
   layerLine=line;
   const raw=values[0]?.text??'',status=pathStatus(raw),expected=tag==='sound'?2:5;
   const volume=numeric(values[expected-1]?.text,0,16);
   let pitch=null;
   if(tag==='loopsound'){
    const sampleRate=numeric(values[1]?.text,100,384000),reference=numeric(values[3]?.text,Number.MIN_VALUE,1e9),variable=values[2]?.text??'';
    if(Number.isSafeInteger(sampleRate)&&reference!==null&&/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(variable))pitch=Object.freeze({sampleRate,reference,variable});
   }
   layers.push(Object.freeze({kind:tag,line,referenceLine:values[0]?.line??null,path:raw.replace(/\\/g,'/'),referenceStatus:status,volume,pitch,extraLines:Math.max(0,values.length-expected)}));
   if(status!=='declared-relative')issues.push(Object.freeze({line,code:status}));
   if(values.length<expected||volume===null||(tag==='loopsound'&&!pitch))issues.push(Object.freeze({line,code:'layer-parameters-unverified'}));
   if(values.length>expected)issues.push(Object.freeze({line,code:'extra-layer-lines-uninterpreted'}));
  }else if(!known.has(tag))issues.push(Object.freeze({line,code:'unknown-directive'}));
  else if(layerLine===null)issues.push(Object.freeze({line,code:'directive-before-layer'}));
  directives.push(Object.freeze({tag,line,layerLine,status:isLayer?'layer-inventory':known.has(tag)?'recognized-not-evaluated':'unknown',valueCount:values.length}));
 }
 return Object.freeze({encoding,lineCount:lines.length,preambleLines,layers:Object.freeze(layers),directives:Object.freeze(directives),issues:Object.freeze(issues),sourceText:text,dependenciesResolved:false,scriptsExecuted:false,simulatorCompatibilityVerified:false,sourceModified:false});
}
