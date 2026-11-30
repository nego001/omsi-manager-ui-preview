import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
const labels:Record<string,string>={missing:'Ausente no corpus',ambiguous:'Ambígua','case-mismatch':'Diferença de maiúsculas/minúsculas','kind-mismatch':'Tipo divergente','search-policy-unresolved':'Busca não definida'};
export default function FixtureOmsiCorpusPreview(){
 const r=projection.omsiCorpus;
 const [variant,setVariant]=useState('all');
 const variants=r.variants.filter(v=>variant==='all'||v.id===variant);
 const refs=r.references.filter(e=>variant==='all'||e.variants.includes(variant));
 const unreadable=r.unreadable.filter(e=>variant==='all'||e.variants.includes(variant));
 return <section className="library-by-game" aria-label="Corpus OMSI de dependências" data-operations-enabled="false">
  <div className="library-by-game-heading"><h2>Dependências de um veículo de exemplo</h2><span>CORPUS CONTROLADO · resultados calculados pelo leitor na geração da prévia</span></div>
  <p>Pacote fictício independente dos snapshots de demonstração acima. Categoria candidata: veículo, baseada na estrutura do corpus. Autor, versão e origem comercial não verificados.</p>
  <details><summary>Consultar dependências calculadas</summary>
   <p>Inventário {r.inventoryDigest.slice(0,12)} · Relatório {r.analysisDigest.slice(0,12)}</p>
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
