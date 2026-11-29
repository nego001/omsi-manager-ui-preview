// F4.05A.8: numeric constant and curve evidence, not physics simulation.
import {createHash} from 'node:crypto';
import {indexVariantRows,indexMatchedRoles} from './omsi-variant-index.mjs';
import {scopedDependencies as analyzeFixtureOmsiDependencies} from './omsi-evidence-scope.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_PHYSICS_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const numeric=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12;
const nameOk=v=>typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(v);
const order=(a,b)=>a<b?-1:a>b?1:0;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function array(v,max){
 if(!Array.isArray(v)||v.length>max||Reflect.ownKeys(v).length!==v.length+1)refuse();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!Object.hasOwn(d,'value'))refuse();return d.value;});
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function number(token){
 if(typeof token!=='string'||token.length>64||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(token))return null;
 const v=Number(token);return numeric(v)?(v===0?0:v):null;
}
export function inspectFixtureOmsiPhysics(input){
 try{
  const x=exact(input,['scope','packagePath','files','encoding','textureRoots','ranges','limits']);
  const l=exact(x.limits,['maxDependencies','maxDeclarations','maxPoints','maxFindings','maxReportBytes']);
  if(x.scope!=='synthetic-fixture'||!int(l.maxDependencies,0,4096)||!int(l.maxDeclarations,0,8192)||
   !int(l.maxPoints,0,8192)||!int(l.maxFindings,0,8192)||!int(l.maxReportBytes,1,2*1024*1024))refuse();
  const rules=new Map();
  for(const v of array(x.ranges,128)){
   const q=exact(v,['kind','name','min','max']);
   if(!['constant','curve-x','curve-y'].includes(q.kind)||!nameOk(q.name)||!numeric(q.min)||!numeric(q.max)||q.min>q.max)refuse();
   const key=q.kind+':'+q.name;if(rules.has(key))refuse();rules.set(key,q);
  }
  let bytes=0;
  const files=array(x.files,256).map(v=>{
   const f=exact(v,['path','bytes','cfgKind']);
   if(typeof f.path!=='string'||!Buffer.isBuffer(f.bytes)||f.bytes.length>16*1024*1024-bytes)refuse();
   bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
  });
  const dep=analyzeFixtureOmsiDependencies({scope:x.scope,packagePath:x.packagePath,files,encoding:x.encoding,textureRoots:x.textureRoots,
   limits:{maxReferences:l.maxDependencies,maxReportBytes:2*1024*1024}});
  const byPath=new Map(files.map(f=>[f.path,f])),nodes=new Map(dep.nodes.map(n=>[n.path,n]));
  const selected=new Map(),variants=[],findings=[];let declarations=0,points=0;
  function finding(code,path,line,name,affectedVariants,detail={}){
   if(findings.length>=l.maxFindings)refuse();
   findings.push({code,path,line,name,affectedVariants:[...new Set(affectedVariants)].sort(order),detail,kind:'static-review',runtimeImpactVerified:false});
  }
  const edgeIndex=indexVariantRows(dep.variants.map(v=>v.path),dep.edges);
  for(const root of dep.variants){
   const v={path:root.path,sources:[],missingInputs:[],roleConflicts:[],status:'no-matched-constants',declarations:0,curves:0};
   const edges=edgeIndex.get(v.path),roleIndex=indexMatchedRoles(edges);
   for(const e of edges.filter(e=>e.role==='constants')){
    if(e.status!=='matched'){v.missingInputs.push({from:e.from,reference:e.reference,status:e.status});continue;}
    const roles=roleIndex.get(e.target);
    if(roles.length>1){
     if(!v.roleConflicts.some(c=>c.path===e.target))v.roleConflicts.push({path:e.target,roles});
     continue;
    }
    if(!v.sources.includes(e.target))v.sources.push(e.target);
    if(!selected.has(e.target))selected.set(e.target,new Set());
    selected.get(e.target).add(v.path);
   }
   v.sources.sort(order);variants.push(v);
  }
  const reports=[];
  for(const path of [...selected.keys()].sort(order)){
   const affected=[...selected.get(path)].sort(order),f=byPath.get(path),sha256=createHash('sha256').update(f.bytes).digest('hex');
   if(nodes.get(path).sha256!==sha256)refuse();
   const r={path,sha256,affectedVariants:affected,status:'parsed-subset',constants:[],curves:[],opaqueSections:0};
   const issue=(code,line,name,detail)=>finding(code,path,line,name,affected,detail);
   let rows;
   try{
    if(f.bytes.length>262144)throw Error('size');
    const s=new TextDecoder(x.encoding,{fatal:true}).decode(f.bytes);
    if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/u.test(s)||/\r(?!\n)/.test(s))throw Error('text');
    rows=s.split(/\r?\n/);if(rows.length>8192||rows.some(s=>s.length>2048))throw Error('lines');
   }catch{r.status='subset-refused';issue('CONSTANT_FILE_SUBSET_REFUSED',null,null,{});reports.push(r);continue;}
   const sections=[];let current=null;
   for(let i=0;i<rows.length;i++){
    const value=rows[i].trim();if(!value||value.startsWith("'"))continue;
    if(/^\[[^\[\]]+\]$/.test(value)){current={tag:value,line:i+1,values:[]};sections.push(current);}
    else if(current)current.values.push({value,line:i+1});
    else r.opaqueSections++;
   }
   let curve=null;
   const range=(kind,name,value,line)=>{
    const q=rules.get(kind+':'+name);
    if(q&&(value<q.min||value>q.max))issue('OUTSIDE_DECLARED_REVIEW_RANGE',line,name,{kind,value,min:q.min,max:q.max});
   };
   function finish(){
    if(!curve)return;
    if(curve.points.length<2)issue('CURVE_TOO_FEW_POINTS',curve.line,curve.name,{count:curve.points.length});
    curve.strictlyIncreasingX=curve.points.every((p,i)=>i===0||p.x>curve.points[i-1].x);
    if(curve.points.length){
     curve.extents={minX:Math.min(...curve.points.map(p=>p.x)),maxX:Math.max(...curve.points.map(p=>p.x)),minY:Math.min(...curve.points.map(p=>p.y)),maxY:Math.max(...curve.points.map(p=>p.y))};
    }
    curve=null;
   }
   for(const s of sections){
    const v=s.values;
    if(s.tag==='[const]'){
     finish();
     const name=v[0]?.value,n=number(v[1]?.value);
     if(v.length!==2||!nameOk(name)||n===null){issue('INVALID_CONSTANT_SUBSET',s.line,null,{});continue;}
     if(++declarations>l.maxDeclarations)refuse();
     r.constants.push({name,value:n,line:s.line,valueLine:v[1].line});range('constant',name,n,v[1].line);
    }else if(s.tag==='[newcurve]'){
     finish();
     const name=v[0]?.value;
     if(v.length!==1||!nameOk(name)){issue('INVALID_CURVE_DECLARATION',s.line,null,{});continue;}
     if(++declarations>l.maxDeclarations)refuse();
     curve={name,line:s.line,points:[],strictlyIncreasingX:null,extents:null};r.curves.push(curve);
    }else if(s.tag==='[pnt]'){
     if(!curve){issue('POINT_WITHOUT_RECOGNIZED_CURVE',s.line,null,{});continue;}
     const a=number(v[0]?.value),b=number(v[1]?.value);
     if(v.length!==2||a===null||b===null){issue('INVALID_CURVE_POINT_SUBSET',s.line,curve.name,{});continue;}
     if(++points>l.maxPoints)refuse();
     const prior=curve.points.at(-1);
     if(prior&&a<=prior.x)issue('CURVE_X_NOT_STRICTLY_INCREASING',s.line,curve.name,{previousX:prior.x,x:a});
     curve.points.push({x:a,y:b,line:s.line});
     range('curve-x',curve.name,a,v[0].line);range('curve-y',curve.name,b,v[1].line);
    }else{finish();r.opaqueSections++;}
   }
   finish();reports.push(r);
  }
  const reportMap=new Map(reports.map(r=>[r.path,r]));
  for(const v of variants){
   const symbols=new Map();
   for(const path of v.sources){
    const r=reportMap.get(path);
    for(const [kind,list] of [['constant',r.constants],['curve',r.curves]])for(const d of list){
     const k=kind+':'+d.name;if(!symbols.has(k))symbols.set(k,[]);
     symbols.get(k).push({path,line:d.line});v.declarations++;if(kind==='curve')v.curves++;
    }
   }
   for(const [key,origins] of symbols)if(origins.length>1){
    const [kind,name]=key.split(':');finding('DUPLICATE_NUMERIC_DECLARATION',origins[0].path,origins[0].line,name,[v.path],{kind,origins});
   }
   for(const c of v.roleConflicts)finding('CONSTANT_FILE_ROLE_CONFLICT',c.path,null,null,[v.path],{roles:c.roles});
   v.status=v.roleConflicts.length?'role-conflict':v.sources.some(p=>reportMap.get(p).status==='subset-refused')?'subset-refused':
    v.missingInputs.length?'missing-inputs':v.sources.length?'parsed-subset':'no-matched-constants';
  }
  const body={schema:'negresco.omsi-physics-fixture.v1',scope:x.scope,packagePath:x.packagePath,dependencyDigest:dep.analysisDigest,
   ranges:[...rules.values()].sort((a,b)=>order(a.kind+':'+a.name,b.kind+':'+b.name)),summary:{files:reports.length,variants:variants.length,declarations,points,findings:findings.length},
   files:reports,variants,findings,rangePolicy:'caller-declared-review-only',numberPolicy:'finite-decimal-absolute-max-1e12',
   unitsVerified:false,curveInterpolationVerified:false,physicsSimulated:false,realismVerified:false,compatibilityVerified:false,
   realReadsPerformed:false,automaticFixPerformed:false,operationsEnabled:false};
  const report={...body,analysisDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
