// AI07.05A — explicit local decision memory, not an execution authority.
import {engineeringSettings,ENGINEERING_CRITERIA,ENGINEERING_DECISION_REASONS} from './local-audio-engineering.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
export const PROJECT_MEMORY_KEY='negresco.sound-studio.project-memory.v1';
export const MAX_MEMORY_PROJECTS=12,MAX_MEMORY_DECISIONS=16,MAX_MEMORY_BYTES=256*1024;
const fail=()=>{throw Error('PROJECT_MEMORY_REFUSED');};
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const bounded=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();}
 return v;
}
export function projectMemoryScope(name,inputSha256){
 if(typeof name!=='string'||name.length>48||name!==name.trim()||!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,47}$/u.test(name)||!hash(inputSha256))fail();
 return Object.freeze({name,inputSha256});
}
export async function identifyMemorySource(bytes){
 inspectLocalPcmWav(bytes);
 if(!globalThis.crypto?.subtle)fail();
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
const recordKeys=['id','inputSha256','outputSha256','goal','settings','rate','channels','frames','reason','criterion','beforePeak','afterPeak','beforeRms','afterRms','physicalListeningVerified'];
function validateRecord(r,scope){
 exact(r,recordKeys);
 if(!uuid(r.id)||r.inputSha256!==scope.inputSha256||!hash(r.outputSha256)||!integer(r.rate,8000,96000)||![1,2].includes(r.channels)||!integer(r.frames,1,4194304)||!ENGINEERING_CRITERIA.includes(r.criterion)||!ENGINEERING_DECISION_REASONS.includes(r.reason)||r.physicalListeningVerified!==false||r.reason==='metric-priority'&&r.criterion==='manual'||![r.beforePeak,r.afterPeak,r.beforeRms,r.afterRms].every(v=>bounded(v,0,1))||r.beforeRms>r.beforePeak+1e-12||r.afterRms>r.afterPeak+1e-12)fail();
 const settings=engineeringSettings(r.goal,r.rate,r.settings);
 return Object.freeze({...r,settings});
}
function fromDecision(decision,scope){
 const p=decision?.selected,r=decision?.review;
 if(decision?.schemaVersion!==1||decision.origin!=='explicit-user-approval'||decision.sourceModified!==false||decision.physicalListeningVerified!==false||p?.schemaVersion!==1||p.sourceModified!==false||p.physicalListeningVerified!==false||r?.inputSha256!==p.inputSha256||r.goal!==p.goal||r.automaticSelection!==false||r.perceptualQualityVerified!==false||!Array.isArray(r.rows)||r.rows.length<1||r.rows.length>3||!r.rows.some(x=>x.id===p.id&&x.outputSha256===p.outputSha256)||decision.reason==='metric-priority'&&!r.preferredIds?.includes(p.id))fail();
 return validateRecord({id:p.id,inputSha256:p.inputSha256,outputSha256:p.outputSha256,goal:p.goal,settings:p.settings,rate:p.rate,channels:p.channels,frames:p.frames,reason:decision.reason,criterion:r.criterion,beforePeak:p.before.peak,afterPeak:p.after.peak,beforeRms:p.before.rms,afterRms:p.after.rms,physicalListeningVerified:false},scope);
}
const same=(a,b)=>a.name===b.name&&a.inputSha256===b.inputSha256;
function readStore(storage){
 const raw=storage.getItem(PROJECT_MEMORY_KEY);
 if(raw===null)return [];
 if(typeof raw!=='string'||raw.length>MAX_MEMORY_BYTES||new TextEncoder().encode(raw).byteLength>MAX_MEMORY_BYTES)fail();
 let store;try{store=JSON.parse(raw);}catch{fail();}
 exact(store,['schemaVersion','projects']);if(store.schemaVersion!==1||!Array.isArray(store.projects)||store.projects.length>MAX_MEMORY_PROJECTS)fail();
 const projects=store.projects.map(p=>{
  exact(p,['name','inputSha256','records']);const scope=projectMemoryScope(p.name,p.inputSha256);
  if(!Array.isArray(p.records)||p.records.length<1||p.records.length>MAX_MEMORY_DECISIONS)fail();
  const records=p.records.map(r=>validateRecord(r,scope));if(new Set(records.map(r=>r.id)).size!==records.length)fail();
  return {...scope,records};
 });
 if(new Set(projects.map(p=>JSON.stringify([p.name,p.inputSha256]))).size!==projects.length)fail();
 return projects;
}
// Scoped JSON backup: untrusted metadata, never an executable plan.
export function parseProjectMemoryBackup(raw,scope){
 const target=projectMemoryScope(scope.name,scope.inputSha256);
 if(typeof raw!=='string'||raw.length>MAX_MEMORY_BYTES||new TextEncoder().encode(raw).byteLength>MAX_MEMORY_BYTES)fail();
 let data;try{data=JSON.parse(raw);}catch{fail();}
 exact(data,['schemaVersion','kind','scope','records']);
 exact(data.scope,['name','inputSha256']);
 if(data.schemaVersion!==1||data.kind!=='negresco-project-memory-backup'||!same(projectMemoryScope(data.scope.name,data.scope.inputSha256),target)||!Array.isArray(data.records)||data.records.length>MAX_MEMORY_DECISIONS)fail();
 const records=data.records.map(r=>validateRecord(r,target));
 if(new Set(records.map(r=>r.id)).size!==records.length)fail();
 return Object.freeze(records);
}
export function retrieveProjectMemory(records,scope,goal='all'){
 if(!Array.isArray(records)||records.length>MAX_MEMORY_DECISIONS||!['all','peak-headroom','low-cut','parametric-eq'].includes(goal))fail();
 const target=projectMemoryScope(scope.name,scope.inputSha256),validated=records.map(r=>validateRecord(r,target));
 if(new Set(validated.map(r=>r.id)).size!==validated.length)fail();
 return Object.freeze(validated.filter(r=>goal==='all'||r.goal===goal).reverse());
}
// AI07.05C: descriptive history only. No learned weights, execution or inferred quality.
export function summarizeProjectMemory(records,scope){
 const rows=retrieveProjectMemory(records,scope);
 const goals=['peak-headroom','low-cut','parametric-eq'].map(goal=>{
  const selected=rows.filter(r=>r.goal===goal),settingsGroups=new Map(),outputGroups=new Map();
  for(const r of selected){
   const key=JSON.stringify(r.settings);
   let group=settingsGroups.get(key);
   if(!group){group={settings:r.settings,ids:[],outputs:new Set(),declaredListeningCount:0};settingsGroups.set(key,group);}
   group.ids.push(r.id);group.outputs.add(r.outputSha256);
   if(r.reason==='listening-preference')group.declaredListeningCount++;
   // Exact output identity can be repeated across distinct approved settings.
   const measured=JSON.stringify([r.afterPeak,r.afterRms]);
   if(!outputGroups.has(r.outputSha256))outputGroups.set(r.outputSha256,new Set());
   outputGroups.get(r.outputSha256).add(measured);
  }
  const groups=Object.freeze([...settingsGroups.values()].map(g=>Object.freeze({settings:g.settings,recordIds:Object.freeze(g.ids),recordCount:g.ids.length,distinctOutputs:g.outputs.size,declaredListeningCount:g.declaredListeningCount,repeatedConfiguration:g.ids.length>1})));
  const reasons=Object.freeze(Object.fromEntries(ENGINEERING_DECISION_REASONS.map(reason=>[reason,selected.filter(r=>r.reason===reason).length])));
  // Same input hash should have the same format and measured baseline. Imported
  // records can disagree; surface that discrepancy, do not resolve it by voting.
  const baselineKeys=new Set(rows.map(r=>JSON.stringify([r.rate,r.channels,r.frames,r.beforePeak,r.beforeRms])));
  const inconsistent=baselineKeys.size>1||groups.some(g=>g.distinctOutputs>1)||[...outputGroups.values()].some(values=>values.size>1);
  return Object.freeze({goal,recordCount:selected.length,distinctSettings:groups.length,distinctOutputs:outputGroups.size,reasons,groups,divergentSettings:groups.length>1,inconsistentRecords:inconsistent,status:selected.length===0?'empty':inconsistent?'review-required':groups.length>1?'divergent':selected.length>1?'repeated':'single'});
 });
 return Object.freeze({schemaVersion:1,scope:projectMemoryScope(scope.name,scope.inputSha256),recordCount:rows.length,distinctOutputCount:new Set(rows.map(r=>r.outputSha256)).size,goals:Object.freeze(goals),origin:'untrusted-local-history',independentEvidenceVerified:false,physicalListeningVerified:false,automaticRecommendation:false,automaticAction:false});
}

function writeStore(storage,projects){
 if(!projects.length){storage.removeItem(PROJECT_MEMORY_KEY);return;}
 const raw=JSON.stringify({schemaVersion:1,projects});
 if(new TextEncoder().encode(raw).byteLength>MAX_MEMORY_BYTES)fail();
 storage.setItem(PROJECT_MEMORY_KEY,raw);
}
export function openProjectMemory(storage,scope){
 exact(scope,['name','inputSha256']);const target=projectMemoryScope(scope.name,scope.inputSha256);
 return Object.freeze({
  read(){const p=readStore(storage).find(p=>same(p,target));return Object.freeze([...(p?.records??[])]);},
  retrieve(goal='all'){const p=readStore(storage).find(p=>same(p,target));return retrieveProjectMemory(p?.records??[],target,goal);},
  backup(){
   const p=readStore(storage).find(p=>same(p,target));
   const raw=JSON.stringify({schemaVersion:1,kind:'negresco-project-memory-backup',scope:target,records:p?.records??[]},null,2);
   parseProjectMemoryBackup(raw,target);return raw;
  },
  mergeBackup(raw,{approved=false}={}){
   if(approved!==true)fail();
   const incoming=parseProjectMemoryBackup(raw,target),projects=readStore(storage);
   let p=projects.find(p=>same(p,target));
   if(!incoming.length)return Object.freeze([...(p?.records??[])]);
   if(!p){if(projects.length>=MAX_MEMORY_PROJECTS)fail();p={...target,records:[]};projects.push(p);}
   const byId=new Map(p.records.map(r=>[r.id,r]));
   // Canonical comparison independent of input JSON property order.
   const canonical=r=>JSON.stringify(recordKeys.map(k=>r[k]));
   for(const r of incoming){
    const previous=byId.get(r.id);
    if(previous&&canonical(previous)!==canonical(r))fail();
    if(!previous)byId.set(r.id,r);
   }
   if(byId.size>MAX_MEMORY_DECISIONS)fail();
   p.records=[...byId.values()];writeStore(storage,projects);return Object.freeze([...p.records]);
  },
  save(decision,{approved=false}={}){
   if(approved!==true)fail();
   const record=fromDecision(decision,target),projects=readStore(storage);
   let p=projects.find(p=>same(p,target));
   if(!p){if(projects.length>=MAX_MEMORY_PROJECTS)fail();p={...target,records:[]};projects.push(p);}
   const previous=p.records.find(r=>r.id===record.id);
   if(previous){if(JSON.stringify(previous)!==JSON.stringify(record))fail();return Object.freeze([...p.records]);}
   if(p.records.length>=MAX_MEMORY_DECISIONS)fail();
   p.records.push(record);writeStore(storage,projects);return Object.freeze([...p.records]);
  },
  remove(id,{approved=false}={}){
   if(approved!==true||!uuid(id))fail();
   const projects=readStore(storage),p=projects.find(p=>same(p,target));if(!p)return Object.freeze([]);
   p.records=p.records.filter(r=>r.id!==id);writeStore(storage,projects.filter(p=>p.records.length));return Object.freeze([...p.records]);
  },
  clear({approved=false}={}){
   if(approved!==true)fail();const projects=readStore(storage);writeStore(storage,projects.filter(p=>!same(p,target)));return Object.freeze([]);
  }
 });
}

// AI07.05D — explicit metadata inventory independent of an open audio file.
// Snapshot comparison detects changed stores, not an atomic cross-tab lock.
export const PROJECT_MEMORY_CHANGED_EVENT='negresco-project-memory-changed';
export function createProjectMemoryReview(storage){
 const snapshot=storage.getItem(PROJECT_MEMORY_KEY);
 const projects=readStore({getItem:()=>snapshot});
 const scopes=Object.freeze(projects.map(p=>{
  const scope=projectMemoryScope(p.name,p.inputSha256),records=Object.freeze([...p.records]);
  return Object.freeze({scope,records,profile:summarizeProjectMemory(records,scope)});
 }));
 const current=()=>{if(storage.getItem(PROJECT_MEMORY_KEY)!==snapshot)throw Error('PROJECT_MEMORY_STALE');};
 function locate(scope){
  exact(scope,['name','inputSha256']);const target=projectMemoryScope(scope.name,scope.inputSha256);
  const p=projects.find(p=>same(p,target));if(!p)fail();return p;
 }
 return Object.freeze({
  scopes,
  recordCount:scopes.reduce((n,p)=>n+p.records.length,0),
  storedBytes:snapshot===null?0:new TextEncoder().encode(snapshot).byteLength,
  origin:'untrusted-local-history',
  remove(scope,id,{approved=false}={}){
   if(approved!==true||!uuid(id))fail();current();
   const p=locate(scope);if(!p.records.some(r=>r.id===id))fail();
   const next=projects.map(x=>x===p?{...x,records:x.records.filter(r=>r.id!==id)}:x).filter(x=>x.records.length);
   writeStore(storage,next);
  },
  clearScope(scope,{approved=false}={}){
   if(approved!==true)fail();current();const p=locate(scope);
   writeStore(storage,projects.filter(x=>x!==p));
  },
  clearAll({approved=false}={}){
   if(approved!==true)fail();current();writeStore(storage,[]);
  }
 });
}
