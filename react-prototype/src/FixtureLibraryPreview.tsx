import {useState} from 'react';
import {LockKeyhole,Search} from 'lucide-react';
import projection from 'virtual:negresco-fixture-library';
const games={all:'Todos',omsi:'OMSI 2',ets2:'ETS2',ats:'ATS'} as const;
const states={all:'Todos',probable:'Provável',unknown:'Desconhecida',ambiguous:'Ambígua',incomplete:'Incompleta',blocked:'Bloqueada','multiple-snapshots':'Análises divergentes'} as const;
export default function FixtureLibraryPreview(){
 const [game,setGame]=useState<keyof typeof games>('all');
 const [status,setStatus]=useState<keyof typeof states>('all');
 const [page,setPage]=useState(0);
 const pages=projection.views[game+':'+status];
 const current=pages[page];
 return <section className="library-by-game" role="region" aria-label="Biblioteca inteligente fictícia" data-real-reads="false" data-operations-enabled="false">
  <div className="library-by-game-heading"><strong><Search size={16} aria-hidden="true"/> Biblioteca inteligente · laboratório</strong>
   <span>Snapshots fictícios gerados pelo Core. Não representam mods encontrados no computador.</span></div>
  <details><summary>Explorar análises de demonstração</summary>
   <div className="library-quick-navigation">
    <label>Jogo candidato <select value={game} onChange={e=>{setGame(e.target.value as keyof typeof games);setPage(0);}}>
     {(Object.keys(games) as (keyof typeof games)[]).map(k=><option key={k} value={k}>{games[k]}</option>)}</select></label>
    <label>Estado da análise <select value={status} onChange={e=>{setStatus(e.target.value as keyof typeof states);setPage(0);}}>
     {(Object.keys(states) as (keyof typeof states)[]).map(k=><option key={k} value={k}>{states[k]}</option>)}</select></label>
    <button className="btn secondary" type="button" onClick={()=>{setGame('all');setStatus('all');setPage(0);}}>Limpar filtros de demonstração</button>
   </div>
   <p role="status" aria-live="polite">{current.matchedCount} {current.matchedCount===1?'fonte fictícia':'fontes fictícias'} · Página {page+1} de {pages.length}</p>
   {current.entries.length===0?<p>Nenhuma análise fictícia corresponde aos filtros.</p>:<ul>{current.entries.map(entry=><li key={entry.sourceDigest}>
    <strong>Fonte fictícia {entry.sourceDigest.slice(0,8)}</strong> — {states[entry.status]} · {entry.gameCandidate?games[entry.gameCandidate]:'Jogo não determinado'} · {entry.analysisCount} análises distintas · {entry.occurrences} ocorrências
   </li>)}</ul>}
   <div className="library-quick-navigation">
    <button type="button" className="btn secondary" disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>Página anterior da demonstração</button>
    <button type="button" className="btn secondary" disabled={page+1>=pages.length} onClick={()=>setPage(p=>Math.min(pages.length-1,p+1))}>Próxima página da demonstração</button>
   </div>
   <p><LockKeyhole size={14} aria-hidden="true"/> Sem leitura real, compatibilidade verificada ou autorização de instalação.</p>
  </details>
 </section>;
}
