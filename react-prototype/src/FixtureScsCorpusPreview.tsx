import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
const labels:Record<string,string>={MISSING_REFERENCE:'Referência ausente no corpus',CASE_MISMATCH:'Diferença de maiúsculas/minúsculas',MATCHED_UNREADABLE_TARGET:'Referência encontrada, conteúdo ilegível ou não suportado',UNREADABLE_SUBSET:'Definição ilegível ou não suportada'};
export default function FixtureScsCorpusPreview({initialRoot,onDiagnostic}:{initialRoot:string|null;onDiagnostic:(id:string,root:string)=>void}){
 const r=projection.scsCorpus;
 const [root,setRoot]=useState(initialRoot??'all');
 const [open,setOpen]=useState(initialRoot!==null);
 const findings=r.findings.filter(x=>root==='all'||x.affectedRoots.includes(root));
 return <section className="library-by-game" aria-label="Corpus SCS de dependências" data-operations-enabled="false">
  <div className="library-by-game-heading"><h2>Definições compartilhadas por ETS2 e ATS</h2><span>CORPUS CONTROLADO · SII/SUI</span></div>
  <p>O formato compartilhado não distingue ETS2 de ATS. Jogo e categoria não determinados; nenhum destino escolhido.</p>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Consultar diagnóstico SCS calculado</summary>
   <p>{r.files} arquivos fictícios · {r.bytes} bytes · {r.roots.length} raízes de definição</p>
   <p data-testid="scs-corpus-snapshot">Snapshot {r.diagnostic.snapshotId.slice(0,12)}</p>
   <p>Relatório {r.evidenceDigest.slice(0,12)} · {r.summary.errors} referências ausentes ou divergências classificadas como erro no corpus · {r.summary.warnings} avisos · {r.summary.unknown} indícios inconclusivos</p>
   <label>Raiz SCS <select value={root} onChange={e=>setRoot(e.target.value)}><option value="all">Todas</option>{r.roots.map(id=><option key={id} value={id}>{id}</option>)}</select></label>
   <p role="status">{findings.length} achados nesta seleção</p>
   <ul>{findings.map(x=><li key={x.id} data-code={x.code}><strong>{labels[x.code]??x.code}</strong>{x.reference&&<> · {x.reference}</>}<p>Origem: {x.origins.join(', ')} · Raízes: {x.affectedRoots.join(', ')}</p></li>)}</ul>
   <p>Autor, versão e categoria desconhecidos. Mídia não inspecionada. Compatibilidade e impacto no jogo não verificados.</p>
   <button className="btn secondary" type="button" onClick={()=>onDiagnostic(r.diagnostic.snapshotId,root)}>Consultar diagnóstico compartilhado SCS</button>
  </details>
 </section>;
}
