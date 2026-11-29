// F4.05A.3: conservative static subset, never evaluates OMSI stack operations.
import {createHash} from 'node:crypto';
import {buildFixtureIndex} from '../negresco-reader/index.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_SCRIPT_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const nameOk=v=>typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(v);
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
const namespaces=Object.freeze({'L.L':'numeric','S.L':'numeric','L.$':'string','S.$':'string','C.L':'constant','F.L':'curve','M.L':'macro','L.S':'system'});
export function analyzeFixtureOmsiScripts(input){
 try{
  const x=exact(input,['scope','files','encoding','limits']);
  const l=exact(x.limits,['maxReferences','maxFindings','maxReportBytes']);
  if(x.scope!=='synthetic-fixture'||!['utf-8','windows-1252'].includes(x.encoding)||
   !int(l.maxReferences,0,8192)||!int(l.maxFindings,0,8192)||!int(l.maxReportBytes,1,2*1024*1024))refuse();
  let bytes=0;
  const files=array(x.files,128).map(v=>{
   const f=exact(v,['path','kind','bytes']);
   if(typeof f.path!=='string'||!['script','numeric-list','string-list','constants'].includes(f.kind)||
    !Buffer.isBuffer(f.bytes)||f.bytes.length>262144||f.bytes.length>2*1024*1024-bytes||
    !f.path.toLowerCase().endsWith(f.kind==='script'?'.osc':'.txt'))refuse();
   bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
  }).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  if(!files.some(f=>f.kind==='script'))refuse();
  const idx=buildFixtureIndex({scope:x.scope,entries:files.map(f=>({path:f.path,kind:'file',bytes:f.bytes})),limits:{maxEntries:128,maxNodes:4096,maxDepth:32,maxBytes:2*1024*1024,maxEntryBytes:262144}});
  const findings=[],references=[],declarations=[],blocks=[],opaque={tokens:0,lines:0};
  const table=new Map();
  function finding(code,path,line,name=null){if(findings.length>=l.maxFindings)refuse();findings.push({code,path,line,name,severity:code==='NOT_DECLARED_IN_FIXTURE'||code==='DUPLICATE_DECLARATION'?'warning':'review'});}
  function declare(kind,name,path,line){
   const key=kind+':'+name,entry={kind,name,path,line};
   if(declarations.length>=8192)refuse();
   declarations.push(entry);
   if(table.has(key))finding('DUPLICATE_DECLARATION',path,line,name);
   else table.set(key,[]);
   table.get(key).push(entry);
  }
  function lines(f){
   const text=new TextDecoder(x.encoding,{fatal:true}).decode(f.bytes);
   if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/u.test(text)||/\r(?!\n)/.test(text))refuse();
   const rows=text.split(/\r?\n/);if(rows.length>8192||rows.some(v=>v.length>2048))refuse();return rows;
  }
  for(const f of files.filter(f=>f.kind!=='script')){
   const rows=lines(f);
   if(f.kind==='constants'){
    // Only declaration names immediately following the exact known tags.
    // Values and curve points remain opaque; no numerical evaluation.
    for(let i=0;i<rows.length;i++){
     const tag=rows[i].trim();if(!['[const]','[newcurve]'].includes(tag))continue;
     let j=i+1;while(j<rows.length&&(!rows[j].trim()||rows[j].trim().startsWith("'")))j++;
     const name=rows[j]?.trim();if(!nameOk(name)){finding('DECLARATION_NAME_UNRECOGNIZED',f.path,i+1);continue;}
     declare(tag==='[const]'?'constant':'curve',name,f.path,j+1);i=j;
    }
   }else{
    for(let i=0;i<rows.length;i++){const name=rows[i].trim();if(!name||name.startsWith("'"))continue;
     if(!nameOk(name)){finding('DECLARATION_NAME_UNRECOGNIZED',f.path,i+1);continue;}
     declare(f.kind==='numeric-list'?'numeric':'string',name,f.path,i+1);
    }
   }
  }
  for(const f of files.filter(f=>f.kind==='script')){
   const rows=lines(f);let block=null;const conditions=[];
   for(let i=0;i<rows.length;i++){
    const line=i+1,text=rows[i];let pos=0;
    while(pos<text.length){
     if(/\s/.test(text[pos])){pos++;continue;}
     if(text[pos]==="'")break;
     if(text[pos]==='"'){
      const end=text.indexOf('"',pos+1);if(end<0){finding('UNTERMINATED_STRING',f.path,line);break;}
      pos=end+1;continue;
     }
     if(text[pos]==='{'||text[pos]==='('){
      const close=text[pos]==='{'?'}':')',end=text.indexOf(close,pos+1);
      if(end<0){finding('UNTERMINATED_TOKEN',f.path,line);break;}
      const token=text.slice(pos,end+1),column=pos+1;pos=end+1;
      if(token[0]==='{'){
       const m=/^\{(macro|trigger):([A-Za-z_][A-Za-z0-9_]{0,127})\}$/.exec(token);
       if(m||token==='{init}'||token==='{frame}'){
        if(block){finding('NESTED_BLOCK',f.path,line);continue;}
        block={path:f.path,kind:m?m[1]:token.slice(1,-1),name:m?m[2]:null,startLine:line,endLine:null};
        if(blocks.length>=8192)refuse();blocks.push(block);
        if(m&&m[1]==='macro')declare('macro',m[2],f.path,line);
       }else if(token==='{end}'){
        if(!block){finding('UNMATCHED_END',f.path,line);continue;}
        if(conditions.length)finding('UNCLOSED_CONDITIONAL',f.path,line);
        conditions.length=0;block.endLine=line;block=null;
       }else if(token==='{if}'){
        if(!block){finding('CONDITIONAL_OUTSIDE_BLOCK',f.path,line);continue;}
        if(conditions.length>=64)refuse();conditions.push({elseSeen:false,line});
       }else if(token==='{else}'){
        const c=conditions.at(-1);if(!c||c.elseSeen)finding('UNMATCHED_OR_DUPLICATE_ELSE',f.path,line);else c.elseSeen=true;
       }else if(token==='{endif}'){
        if(!conditions.length)finding('UNMATCHED_ENDIF',f.path,line);else conditions.pop();
       }else opaque.tokens++;
      }else{
       const m=/^\(([A-Z]\.[A-Z$])\.([A-Za-z_][A-Za-z0-9_]{0,127})\)$/.exec(token);
       if(!m||!Object.hasOwn(namespaces,m[1])){opaque.tokens++;continue;}
       if(references.length>=l.maxReferences)refuse();
       references.push({path:f.path,line,column,namespace:m[1],kind:namespaces[m[1]],name:m[2],block:block?.kind??null});
      }
     }else{
      while(pos<text.length&&!/[\s"'({]/.test(text[pos]))pos++;
      opaque.tokens++;
     }
    }
   }
   if(block)finding('UNCLOSED_BLOCK',f.path,block.startLine,block.name);
   for(const c of conditions)finding('UNCLOSED_CONDITIONAL',f.path,c.line);
  }
  const resolved=references.map(ref=>{
   const matches=table.get(ref.kind+':'+ref.name)||[];
   const status=ref.kind==='system'?'simulator-unverified':matches.length===1?'declared-in-fixture':matches.length>1?'ambiguous-declaration':'not-declared-in-fixture';
   if(status==='not-declared-in-fixture')finding('NOT_DECLARED_IN_FIXTURE',ref.path,ref.line,ref.name);
   return {...ref,status,declaredAt:matches.map(d=>({path:d.path,line:d.line}))};
  });
  const sources=idx.entries.map(e=>({path:e.path,sha256:e.contentDigest,kind:files.find(f=>f.path===e.path).kind}));
  const body={schema:'negresco.omsi-script-fixture.v1',scope:x.scope,encoding:x.encoding,sources,blocks,declarations,references:resolved,findings,
   summary:{scripts:files.filter(f=>f.kind==='script').length,blocks:blocks.length,declarations:declarations.length,references:resolved.length,
    notDeclared:resolved.filter(r=>r.status==='not-declared-in-fixture').length,ambiguous:resolved.filter(r=>r.status==='ambiguous-declaration').length,
    simulatorUnverified:resolved.filter(r=>r.status==='simulator-unverified').length,opaqueTokens:opaque.tokens,findings:findings.length},
   subsetAnalyzed:true,completeGrammarVerified:false,stackSemanticsVerified:false,allDeclarationsKnown:false,compatibilityVerified:false,
   runtimeImpactVerified:false,scriptsExecuted:false,realReadsPerformed:false,operationsEnabled:false};
  const report={...body,analysisDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
