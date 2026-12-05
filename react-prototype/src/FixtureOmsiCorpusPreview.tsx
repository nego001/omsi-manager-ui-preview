import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
const labels:Record<string,string>={missing:'Ausente no corpus',ambiguous:'Ambígua','case-mismatch':'Diferença de maiúsculas/minúsculas','kind-mismatch':'Tipo divergente','search-policy-unresolved':'Busca não definida'};
export default function FixtureOmsiCorpusPreview({onDiagnostic,initialVariant}:{onDiagnostic:(snapshotId:string,variant:string)=>void;initialVariant:string|null}){
 const r=projection.omsiCorpus;
 const [variant,setVariant]=useState(initialVariant??'all');
 const [expanded,setExpanded]=useState(initialVariant!==null);
 const variants=r.variants.filter(v=>variant==='all'||v.id===variant);
 const refs=r.references.filter(e=>variant==='all'||e.variants.includes(variant));
 const unreadable=r.unreadable.filter(e=>variant==='all'||e.variants.includes(variant));
 return <section className="library-by-game" aria-label="Corpus OMSI de dependências" data-operations-enabled="false">
  <div className="library-by-game-heading"><h2>Dependências de um veículo de exemplo</h2><span>CORPUS CONTROLADO · resultados calculados pelo leitor na geração da prévia</span></div>
  <p>Pacote fictício com snapshot próprio, separado dos registros SQLite de demonstração acima. Categoria candidata: veículo, baseada na estrutura do corpus. Autor, versão e origem comercial não verificados.</p>
  <details open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}><summary>Consultar dependências calculadas</summary>
   <p>Inventário {r.inventoryDigest.slice(0,12)} · Relatório {r.analysisDigest.slice(0,12)}</p>
   <p data-testid="omsi-corpus-snapshot">Snapshot {r.provenance.snapshotId.slice(0,12)}</p>
   <details><summary>Identidade e procedência do corpus</summary>
    <dl><dt>Origem</dt><dd>Buffers fictícios fixos</dd><dt>Índice de conteúdo</dt><dd><code style={{overflowWrap:'anywhere'}}>{r.provenance.sourceDigest}</code></dd>
    <dt>Autor</dt><dd>Desconhecido</dd><dt>Versão</dt><dd>Desconhecida</dd><dt>Mídia</dt><dd>Não inspecionada</dd></dl>
    <p>Hash de conteúdo não comprova autoria ou autenticidade de um mod real.</p>
   </details>
   <button type="button" className="btn secondary" onClick={()=>onDiagnostic(r.diagnostic.snapshotId,variant)}>Consultar diagnóstico do corpus</button>
   <p>{r.files} arquivos de exemplo · {r.bytes} bytes · {r.variants.length} variantes · {r.sharedFiles} arquivos compartilhados</p>
   <label>Variante do corpus <select value={variant} onChange={e=>setVariant(e.target.value)}>
    <option value="all">Todas</option>{r.variants.map(v=><option key={v.id} value={v.id}>{v.id}</option>)}
   </select></label>
   <p role="status">{refs.length} referências não resolvidas · {unreadable.length} arquivos ilegíveis ou não suportados</p>
   <ul>{variants.map(v=><li key={v.id}><strong>{v.id}</strong> · {v.reachableFiles} arquivos alcançados · {v.unmatchedReferences} referências não resolvidas · {v.unreadableFiles} ilegíveis ou não suportados</li>)}</ul>
   <h3>Referências a conferir</h3>
   {refs.length===0?<p>Nenhuma referência não resolvida nesta seleção.</p>:<ul>{refs.map(e=><li key={e.id}><strong>{e.reference}</strong> · {labels[e.status]??e.status} · Origem: {e.from} · Variantes: {e.variants.join(', ')}</li>)}</ul>}
   <h3>Arquivos encontrados, mas ilegíveis ou não suportados</h3>
   {unreadable.length===0?<p>Nenhum nesta seleção.</p>:<ul>{unreadable.map(e=><li key={e.path}>{e.path} · Variantes: {e.variants.join(', ')}</li>)}</ul>}
   <p>{r.unreachedFiles} arquivos não alcançados no pacote; isso não significa que possam ser excluídos.</p>
   <p>Referências avaliadas somente no corpus fornecido. Scripts não executados, compatibilidade desconhecida e nenhuma operação real autorizada.</p>
  </details>
 </section>;
}
