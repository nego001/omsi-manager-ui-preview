import {useState} from 'react';
import {LockKeyhole,Search} from 'lucide-react';
import projection from 'virtual:negresco-fixture-library';
const games={all:'Todos',omsi:'OMSI 2',ets2:'ETS2',ats:'ATS'} as const;
const states={all:'Todos',probable:'Provável',unknown:'Desconhecida',ambiguous:'Ambígua',incomplete:'Incompleta',blocked:'Bloqueada','multiple-snapshots':'Análises divergentes'} as const;
const gateLabels={'fixture-pass':'Triagem fictícia aprovada','fixture-refused':'Triagem fictícia recusada','fixture-incomplete':'Triagem fictícia incompleta'} as const;
const moduleLabels:Record<string,string>={structure:'Estrutura',metadata:'Metadados',definitions:'Definições',resources:'Recursos',audio:'Áudio',media:'Mídia',compatibility:'Compatibilidade'};
const moduleStates={complete:'Completa',incomplete:'Incompleta',blocked:'Bloqueada'} as const;
const signalLabels={'format-specific':'Formato específico',structural:'Estrutural',declared:'Declarado',filename:'Nome de arquivo'} as const;
const changeLabels={absent:'Ausente em ambos',added:'Adicionado',removed:'Removido',changed:'Alterado',unchanged:'Sem alteração'} as const;
const comparisonGates={'fixture-pass':'Aprovada na simulação','fixture-refused':'Recusada na simulação','fixture-incomplete':'Incompleta na simulação'} as const;
function SnapshotComparison({sourceDigest}:{sourceDigest:string}){
 const [direction,setDirection]=useState(0);
 const options=projection.comparisons[sourceDigest];
 const result=options[direction];
 return <details>
  <summary>Comparar snapshots fictícios</summary>
  <section aria-label="Comparação fictícia de snapshots" data-operations-enabled="false">
   <p>Ordem dos snapshots escolhida para comparação, sem indicar data, confiança ou versão definitiva.</p>
   <label>Sentido da comparação <select value={direction} onChange={e=>setDirection(e.target.value==='1'?1:0)}>
    {options.map((c,i)=><option value={i} key={c.comparisonDigest}>{c.beforeSnapshotId.slice(0,12)} → {c.afterSnapshotId.slice(0,12)}</option>)}
   </select></label>
   <p data-testid="fixture-comparison-gate">Triagem: {comparisonGates[result.beforeGate]} → {comparisonGates[result.afterGate]}</p>
   <p>Estado: {states[result.beforeStatus]} → {states[result.afterStatus]}</p>
   <p>Candidato: {result.beforeCandidate?games[result.beforeCandidate]:'Não determinado'} → {result.afterCandidate?games[result.afterCandidate]:'Não determinado'}</p>
   <p data-testid="fixture-comparison-count">{result.changedModuleCount} módulos alterados</p>
   <ul>{result.modules.map(m=><li key={m.moduleId} data-testid={'fixture-comparison-'+m.moduleId}>
    <strong>{moduleLabels[m.moduleId]??m.moduleId}</strong> · {changeLabels[m.change]}
    {m.change!=='unchanged'&&m.change!=='absent'&&<>
     <p>Regra: {m.beforeRule??'Ausente'} → {m.afterRule??'Ausente'}</p>
     <p>Estado do módulo: {m.beforeState?moduleStates[m.beforeState]:'Ausente'} → {m.afterState?moduleStates[m.afterState]:'Ausente'}</p>
     {m.evidenceAdded.length>0&&<p>Adicionada: {m.evidenceAdded.map(e=>games[e.game]+' · '+signalLabels[e.signal]).join('; ')}</p>}
     {m.evidenceRemoved.length>0&&<p>Removida: {m.evidenceRemoved.map(e=>games[e.game]+' · '+signalLabels[e.signal]).join('; ')}</p>}
    </>}
   </li>)}</ul>
   <p>Comparação de declarações fictícias; não comprova compatibilidade, origem ou instalação.</p>
  </section>
 </details>;
}
export type FixtureLibraryContext={game:keyof typeof games;status:keyof typeof states;page:number;sourceDigest:string};
export default function FixtureLibraryPreview({onDiagnostic,initialContext}:{onDiagnostic:(snapshotId:string,context:FixtureLibraryContext)=>void;initialContext:FixtureLibraryContext|null}){
 const [game,setGame]=useState<keyof typeof games>(initialContext?.game??'all');
 const [status,setStatus]=useState<keyof typeof states>(initialContext?.status??'all');
 const [page,setPage]=useState(initialContext?.page??0);
 const [expanded,setExpanded]=useState(initialContext!==null);
 const [openSources,setOpenSources]=useState<string[]>(initialContext?[initialContext.sourceDigest]:[]);
 const pages=projection.views[game+':'+status];
 const current=pages[page];
 return <section className="library-by-game" role="region" aria-label="Biblioteca inteligente fictícia" data-real-reads="false" data-operations-enabled="false">
  <div className="library-by-game-heading"><strong><Search size={16} aria-hidden="true"/> Biblioteca inteligente · laboratório</strong>
   <span>Snapshots fictícios recuperados de um SQLite descartável durante a geração da demonstração. Não representam mods encontrados no computador.</span></div>
  <details open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}><summary>Explorar análises de demonstração</summary>
   <p data-testid="fixture-library-storage">SQLite V{projection.history.schemaVersion} · {projection.history.snapshotCount} snapshots · {projection.history.recordedOccurrences} ocorrências registradas</p>
   {!projection.history.historyComplete&&<p>Parte do histórico migrado está incompleta. As contagens registradas são limites inferiores nessas fontes.</p>}
   <p>O banco de demonstração foi descartado antes de entregar os dados à interface. Não há banco ativo no aplicativo.</p>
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
    {!entry.historyComplete&&<p>Histórico migrado incompleto desta fonte.</p>}
    <details open={openSources.includes(entry.sourceDigest)} onToggle={e=>{const open=e.currentTarget.open;setOpenSources(prev=>open?(prev.includes(entry.sourceDigest)?prev:[...prev,entry.sourceDigest]):prev.filter(id=>id!==entry.sourceDigest));}}>
     <summary>Ver detalhes da fonte fictícia {entry.sourceDigest.slice(0,8)}</summary>
     <section aria-label={'Detalhes fictícios '+entry.sourceDigest.slice(0,8)}>
      {entry.status==='multiple-snapshots'&&<p>Há análises diferentes para a mesma identidade declarada. Nenhuma foi escolhida como definitiva.</p>}
      {projection.details[entry.sourceDigest].map(analysis=><article key={analysis.snapshotId} aria-label={'Snapshot fictício '+analysis.snapshotId.slice(0,12)}>
       <h5>Snapshot {analysis.snapshotId.slice(0,12)}</h5>
       <p>{states[analysis.status]} · {gateLabels[analysis.gate]} · {analysis.occurrences} ocorrência(s) registrada(s)</p>
       <p>{analysis.historyComplete?'Histórico completo no laboratório V3.':'Histórico anterior incompleto; contagem mínima registrada.'}</p>
       <p>Candidato desta análise: {analysis.gameCandidate?games[analysis.gameCandidate]:'Não determinado'}</p>
       <ul>{analysis.observations.map(observation=><li key={observation.moduleId}>
        {moduleLabels[observation.moduleId]??observation.moduleId} · Regra {observation.ruleVersion} · {moduleStates[observation.state]}
        {observation.evidence.length>0&&<ul>{observation.evidence.map(e=><li key={e.game+':'+e.signal}>{games[e.game]} · {signalLabels[e.signal]}</li>)}</ul>}
       </li>)}</ul>
       {analysis.missingModules.length>0&&<p>Módulos ausentes: {analysis.missingModules.map(id=>moduleLabels[id]??id).join(', ')}</p>}
       <p>Compatibilidade desconhecida · instalação não verificada.</p>
       <button type="button" className="btn secondary" onClick={()=>onDiagnostic(analysis.snapshotId,{game,status,page,sourceDigest:entry.sourceDigest})}>Consultar diagnóstico deste snapshot</button>
      </article>)}
      {projection.comparisons[entry.sourceDigest]&&<SnapshotComparison key={entry.sourceDigest} sourceDigest={entry.sourceDigest}/>}
     </section>
    </details>
   </li>)}</ul>}
   <div className="library-quick-navigation">
    <button type="button" className="btn secondary" disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>Página anterior da demonstração</button>
    <button type="button" className="btn secondary" disabled={page+1>=pages.length} onClick={()=>setPage(p=>Math.min(pages.length-1,p+1))}>Próxima página da demonstração</button>
   </div>
   <p><LockKeyhole size={14} aria-hidden="true"/> Sem leitura real, compatibilidade verificada ou autorização de instalação.</p>
  </details>
 </section>;
}
