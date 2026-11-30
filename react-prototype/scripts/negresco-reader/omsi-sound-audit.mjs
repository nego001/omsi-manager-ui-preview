// SS08.5: cross-check supplied synthetic inventory, configuration and symbol manifest.
import {inspectFixtureSoundGraph} from './sound-graph.mjs';
import {inspectFixtureOmsiSoundModel} from './omsi-sound-model.mjs';
const fail=()=>{throw Error('FIXTURE_OMSI_SOUND_AUDIT_REFUSED');};
const freeze=Object.freeze;
function symbols(v){
 if(!Array.isArray(v)||Object.getPrototypeOf(v)!==Array.prototype||v.length>4096||Reflect.ownKeys(v).length!==v.length+1)fail();
 const out=new Set();
 for(let i=0;i<v.length;i++){
  const d=Object.getOwnPropertyDescriptor(v,String(i));
  if(!d?.enumerable||!Object.hasOwn(d,'value')||typeof d.value!=='string'||!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(d.value)||out.has(d.value))fail();
  out.add(d.value);
 }
 return out;
}
export function auditFixtureOmsiSound(input,manifest){
 try{
  if(!manifest||Object.getPrototypeOf(manifest)!==Object.prototype||Reflect.ownKeys(manifest).length!==2)fail();
  const get=k=>{const d=Object.getOwnPropertyDescriptor(manifest,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();return symbols(d.value);};
  const vars=get('variables'),triggers=get('triggers');
  const graph=inspectFixtureSoundGraph(input);
  if(!/\.cfg$/i.test(graph.root))fail();
  const issues=[],layers=[],usedVars=new Set(),usedTriggers=new Set();
  const issue=(severity,code,extra)=>issues.push(freeze({severity,code,...extra}));
  for(const i of graph.issues)issue('error',i.code,{...i});
  const root=input.files.find(f=>f.path===graph.root);
  let model=null;
  try{model=inspectFixtureOmsiSoundModel({scope:graph.scope,path:graph.root,bytes:root.bytes,encoding:input.encoding,limits:{maxBytes:Math.min(input.limits.maxBytes,1048576),maxLines:16384,maxReferences:input.limits.maxReferences}});}
  catch(e){if(e?.message!=='FIXTURE_OMSI_SOUND_MODEL_REFUSED')fail();issue('error','CONFIG_SEMANTIC_SUBSET_REFUSED',{path:graph.root});}
  if(model){
   const nodes=new Map(graph.nodes.map(n=>[n.path,n]));
   const parent=graph.root.slice(0,graph.root.lastIndexOf('/')+1);
   const edges=new Map(graph.edges.map(e=>[e.target,e]));
   for(const u of model.unsupported)issue('warning','UNSUPPORTED_DIRECTIVE',{line:u.line,tag:u.tag});
   for(const l of model.layers){
    const target=parent+l.path,edge=edges.get(target),node=nodes.get(target);
    if(!edge)fail();
    const refs=new Set([...(l.pitch?[l.pitch.variable]:[]),...l.curves.map(c=>c.variable),...l.conditions.map(c=>c.variable)]);
    for(const v of [...refs].sort()){
     usedVars.add(v);if(!vars.has(v))issue('warning','VARIABLE_NOT_IN_MANIFEST',{line:l.line,variable:v});
    }
    if(l.trigger!==null){usedTriggers.add(l.trigger);if(!triggers.has(l.trigger))issue('warning','TRIGGER_NOT_IN_MANIFEST',{line:l.line,trigger:l.trigger});}
    const audio=node?.status==='parsed-subset'?node:null;
    if(audio&&l.pitch&&audio.sampleRate!==l.pitch.sampleRate)issue('warning','CONFIG_RATE_DIFFERS_FROM_WAV',{line:l.line,target,configuredRate:l.pitch.sampleRate,wavRate:audio.sampleRate});
    if(audio&&l.position&&audio.channels!==1)issue('warning','SPATIAL_NON_MONO_REVIEW',{line:l.line,target,channels:audio.channels});
    if(l.volume===0||l.curves.some(c=>c.points.every(p=>p.y===0)))issue('warning','STATIC_ZERO_GAIN',{line:l.line});
    if(l.trigger!==null&&l.conditions.length)issue('warning','TRIGGER_CONDITION_REVIEW',{line:l.line});
    layers.push(freeze({line:l.line,target,referenceStatus:edge.status,audioStatus:node?.status??'not-inspected',channels:audio?.channels??null,sampleRate:audio?.sampleRate??null,durationSeconds:audio?.durationSeconds??null,variables:freeze([...refs].sort()),trigger:l.trigger}));
   }
  }
  const errors=issues.filter(i=>i.severity==='error').length,warnings=issues.length-errors;
  const report=freeze({schemaVersion:1,scope:graph.scope,root:graph.root,inventoryDigest:graph.digest,sourceEvidence:graph.sources,
   layers:freeze(layers),issues:freeze(issues),errors,warnings,verdict:errors?'blocked':warnings?'review':'no-findings-in-subset',
   unusedWavFiles:freeze(graph.unreferencedFiles.filter(p=>/\.wav$/i.test(p))),
   unusedDeclaredVariables:freeze([...vars].filter(v=>!usedVars.has(v)).sort()),
   unusedDeclaredTriggers:freeze([...triggers].filter(v=>!usedTriggers.has(v)).sort()),
   manifestCompleteVerified:false,realReadsPerformed:false,scriptsExecuted:false,audioPlayed:false,simulatorCompatibilityVerified:false,operationsEnabled:false});
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>input.limits.maxReportBytes)fail();
  return report;
 }catch{fail();}
}
