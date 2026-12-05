// F4.05A.5: deterministic manual recommendations from re-derived fixture evidence.
import {createHash} from 'node:crypto';
import {indexVariantRows} from './omsi-variant-index.mjs';
import {scopedDependencies as analyzeFixtureOmsiDependencies} from './omsi-evidence-scope.mjs';
import {scopedCrossScripts as analyzeFixtureOmsiCrossScripts} from './omsi-evidence-scope.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_DIAGNOSTICS_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
const rules=Object.freeze({
 MISSING_REFERENCE:['error','Referência ausente no conjunto fornecido.','Confira o caminho e se o arquivo esperado pertence à versão correta do pacote.'],
 CASE_MISMATCH:['warning','O nome encontrado difere em maiúsculas ou minúsculas.','Compare a grafia exata do caminho com o nome do arquivo fornecido.'],
 CFG_KIND_MISMATCH:['error','O tipo de configuração declarado diverge do papel da referência.','Confira a classificação model/sound e a configuração apontada.'],
 AMBIGUOUS_REFERENCE:['warning','Mais de um candidato atende à busca declarada.','Revise os candidatos e a política de busca antes de escolher um destino.'],
 SEARCH_POLICY_UNRESOLVED:['unknown','A política de busca de textura não foi definida.','Forneça raízes de busca explícitas e verificadas para uma nova análise.'],
 UNREADABLE_SUBSET:['unknown','O leitor não conseguiu interpretar o subconjunto suportado.','Verifique a versão e o formato com uma ferramenta compatível; não presuma corrupção.'],
 NOT_DECLARED_IN_FIXTURE:['warning','Símbolo não encontrado nas declarações fornecidas da variante.','Confira as listas e scripts referenciados pela variante antes de acrescentar ou renomear símbolos.'],
 DUPLICATE_DECLARATION:['warning','Declaração repetida no conjunto da variante.','Compare as declarações e suas origens antes de remover qualquer uma.'],
 SCRIPT_STRUCTURE_REVIEW:['warning','Marcador ou estrutura de script requer revisão estática.','Revise o trecho indicado e consulte a gramática da versão do simulador.'],
 SCRIPT_ROLE_CONFLICT:['warning','O mesmo arquivo recebeu papéis de declaração diferentes.','Confira as seções do veículo que referenciam esse arquivo; não escolha automaticamente um tipo.'],
 SCRIPT_SUBSET_REFUSED:['unknown','A análise estática do conjunto de scripts foi recusada.','Confira codificação, formatos e limites do leitor antes de repetir a análise.'],
 CANDIDATE_CYCLE:['warning','Ciclo encontrado nas referências reconhecidas.','Inspecione a cadeia de referências; um ciclo não prova recursão em execução.']
});
const edgeCodes={missing:'MISSING_REFERENCE','case-mismatch':'CASE_MISMATCH','kind-mismatch':'CFG_KIND_MISMATCH',ambiguous:'AMBIGUOUS_REFERENCE','search-policy-unresolved':'SEARCH_POLICY_UNRESOLVED'};
const rank={error:0,warning:1,unknown:2};
export function diagnoseFixtureOmsiMod(input){
 try{
  const x=exact(input,['scope','packagePath','files','encoding','textureRoots','limits']);
  const l=exact(x.limits,['maxDependencies','maxScriptReferences','maxScriptFindings','maxDiagnostics','maxReportBytes']);
  if(x.scope!=='synthetic-fixture'||!int(l.maxDiagnostics,0,8192)||!int(l.maxReportBytes,1,2*1024*1024)||
   !int(l.maxDependencies,0,4096)||!int(l.maxScriptReferences,0,8192)||!int(l.maxScriptFindings,0,8192)||
   !Array.isArray(x.files)||x.files.length>256||Reflect.ownKeys(x.files).length!==x.files.length+1)refuse();
  let bytes=0;
  const files=Array.from({length:x.files.length},(_,i)=>{
   const d=Object.getOwnPropertyDescriptor(x.files,String(i));if(!d||!Object.hasOwn(d,'value'))refuse();
   const f=exact(d.value,['path','bytes','cfgKind']);
   if(typeof f.path!=='string'||!Buffer.isBuffer(f.bytes)||f.bytes.length>16*1024*1024-bytes)refuse();
   bytes+=f.bytes.length;return {...f,bytes:Buffer.from(f.bytes)};
  });
  const common={scope:x.scope,packagePath:x.packagePath,files,encoding:x.encoding,textureRoots:x.textureRoots};
  const deps=analyzeFixtureOmsiDependencies({...common,limits:{maxReferences:l.maxDependencies,maxReportBytes:2*1024*1024}});
  const scripts=analyzeFixtureOmsiCrossScripts({...common,limits:{maxDependencies:l.maxDependencies,maxScriptReferences:l.maxScriptReferences,maxScriptFindings:l.maxScriptFindings,maxReportBytes:2*1024*1024}});
  if(scripts.dependencyDigest!==deps.analysisDigest)refuse();
  const nodes=new Map(deps.nodes.map(n=>[n.path,n])), grouped=new Map();
  function add(code,paths,detail,variants,locator){
   if(!Object.hasOwn(rules,code))refuse();
   const origins=[...new Set(paths)].sort(order).map(path=>{const n=nodes.get(path);if(!n)refuse();return {path,sha256:n.sha256};});
   const id=hash({code,origins,detail});
   let d=grouped.get(id);
   if(!d){
    if(grouped.size>=l.maxDiagnostics)refuse();
    const [severity,explanation,recommendation]=rules[code];
    d={id,code,severity,explanation,recommendation,origins,detail,affectedVariants:new Set(),evidence:[],runtimeImpactVerified:false,automaticFixAvailable:false};
    grouped.set(id,d);
   }
   for(const path of variants)d.affectedVariants.add(path);
   if(d.evidence.length>=8192)refuse();
   d.evidence.push(locator);
  }
  for(const e of deps.edges){
   if(e.status==='matched')continue;
   const code=edgeCodes[e.status];if(!code)refuse();
   add(code,[e.from],{reference:e.reference,target:e.target,role:e.role,candidates:e.candidates},e.affectedVariants,{kind:'dependency-edge',index:e.index,line:e.position});
  }
  for(const n of deps.nodes)if(n.status==='invalid-or-unsupported'){
   add('UNREADABLE_SUBSET',[n.path],{format:n.format},n.affectedVariants,{kind:'dependency-node',path:n.path});
  }
  for(const group of deps.cycles){
   add('CANDIDATE_CYCLE',group,{members:group},group.flatMap(p=>nodes.get(p).affectedVariants),{kind:'dependency-cycle'});
  }
  for(const f of scripts.findings){
   const code=['NOT_DECLARED_IN_FIXTURE','DUPLICATE_DECLARATION'].includes(f.code)?f.code:'SCRIPT_STRUCTURE_REVIEW';
   add(code,[f.path],{staticCode:f.code,name:f.name,line:f.line},f.affectedVariants,{kind:'script-finding',path:f.path,line:f.line});
  }
  for(const v of scripts.variants){
   for(const c of v.roleConflicts)add('SCRIPT_ROLE_CONFLICT',[c.path],{kinds:c.kinds},[v.path],{kind:'script-role',path:c.path});
   if(v.status==='script-subset-refused')add('SCRIPT_SUBSET_REFUSED',[v.path],{sourceCount:v.sources.length},[v.path],{kind:'variant-analysis',path:v.path});
  }
  const diagnostics=[...grouped.values()].map(d=>({...d,affectedVariants:[...d.affectedVariants].sort(order)}))
   .sort((a,b)=>rank[a.severity]-rank[b.severity]||b.affectedVariants.length-a.affectedVariants.length||order(a.id,b.id))
   .map((d,i)=>({...d,priority:i+1}));
  const diagnosticIndex=indexVariantRows(scripts.variants.map(v=>v.path),diagnostics);
  const variants=scripts.variants.map(v=>({path:v.path,scriptStatus:v.status,diagnosticCount:diagnosticIndex.get(v.path).length,compatibilityVerified:false}));
  const summary={diagnostics:diagnostics.length,errors:diagnostics.filter(d=>d.severity==='error').length,
   warnings:diagnostics.filter(d=>d.severity==='warning').length,unknown:diagnostics.filter(d=>d.severity==='unknown').length,
   shared:diagnostics.filter(d=>d.affectedVariants.length>1).length,variants:variants.length,analyzedScriptVariants:scripts.summary.analyzedVariants};
  const body={schema:'negresco.omsi-diagnostics-fixture.v1',scope:x.scope,packagePath:x.packagePath,dependencyDigest:deps.analysisDigest,
   crossScriptDigest:scripts.analysisDigest,summary,variants,diagnostics,unreachedSelectedFiles:deps.unreachedSelectedFiles,
   priorityPolicy:'severity-then-affected-variant-count-then-id',recommendationMode:'manual-review-only',
   allDependenciesKnown:false,fullAnalysisComplete:false,compatibilityVerified:false,runtimeImpactVerified:false,
   scriptsExecuted:false,realReadsPerformed:false,automaticFixPerformed:false,operationsEnabled:false};
  const report={...body,analysisDigest:hash(body)};
  if(Buffer.byteLength(JSON.stringify(report),'utf8')>l.maxReportBytes)refuse();
  return freeze(report);
 }catch{refuse();}
}
