import {useEffect,useRef} from 'react';
import projection from 'virtual:negresco-fixture-library';
import FixtureReviewPlan from './FixtureReviewPlan';
import FixtureWorkspacePreview from './FixtureWorkspacePreview';
const states={probable:'Provável',unknown:'Desconhecida',ambiguous:'Ambígua',incomplete:'Incompleta',blocked:'Bloqueada'} as const;
const games={omsi:'OMSI 2',ets2:'ETS2',ats:'ATS'} as const;
const gates={'fixture-pass':'Aprovada na simulação','fixture-refused':'Recusada na simulação','fixture-incomplete':'Incompleta na simulação'} as const;
const modules:Record<string,string>={structure:'Estrutura',metadata:'Metadados',definitions:'Definições',resources:'Recursos',audio:'Áudio',media:'Mídia',compatibility:'Compatibilidade'};
const moduleStates={complete:'Completa',incomplete:'Incompleta',blocked:'Bloqueada'} as const;
const signals={'format-specific':'Formato específico',structural:'Estrutural',declared:'Declarado',filename:'Nome de arquivo'} as const;
export default function SharedFixtureDiagnostic({snapshotId,onReturn}:{snapshotId:string|null;onReturn:()=>void}){
 const heading=useRef<HTMLHeadingElement>(null);
 const d=snapshotId&&Object.hasOwn(projection.diagnostics,snapshotId)?projection.diagnostics[snapshotId]:null;
 useEffect(()=>{if(d)heading.current?.focus();},[d]);
 if(!d)return null;
 const corpus=d.snapshotId===projection.omsiCorpus.diagnostic.snapshotId?projection.omsiCorpus:null;
 const scs=d.snapshotId===projection.scsCorpus.diagnostic.snapshotId?projection.scsCorpus:null;
 return <section className="library-by-game" aria-label="Diagnóstico compartilhado fictício" data-operations-enabled="false" data-snapshot-id={d.snapshotId}>
  <div className="library-by-game-heading"><h2 ref={heading} tabIndex={-1}>Diagnóstico do snapshot selecionado</h2><span>{(corpus||scs)?'Mesmo snapshot do corpus calculado, sem nova classificação.':'Mesmo retrato recuperado do SQLite de demonstração, sem nova classificação.'}</span></div>
  <p>Fonte fictícia {d.sourceDigest.slice(0,8)} · Snapshot {d.snapshotId.slice(0,12)}</p>
  <p data-testid="shared-fixture-diagnostic-state">{states[d.status]} · {d.gameCandidate?games[d.gameCandidate]:'Jogo não determinado'}</p>
  <p>Triagem: {gates[d.gate]}</p>
  <p>{d.status==='blocked'?'A triagem ou um módulo recusou a análise fictícia.':d.status==='incomplete'?'A análise fictícia possui lacunas.':d.status==='ambiguous'?'Há indícios de mais de um jogo.':d.status==='probable'?'Há indício específico de formato, sem comprovação real.':'Os indícios são insuficientes para identificar um jogo.'}</p>
  <details><summary>Evidências do mesmo snapshot</summary>
   <ul>{d.observations.map(o=><li key={o.moduleId}>{modules[o.moduleId]??o.moduleId} · Regra {o.ruleVersion} · {moduleStates[o.state]}
    {o.evidence.length>0&&<ul>{o.evidence.map(e=><li key={e.game+':'+e.signal}>{games[e.game]} · {signals[e.signal]}</li>)}</ul>}
   </li>)}</ul>
   {d.missingModules.length>0&&<p>Módulos ausentes: {d.missingModules.map(id=>modules[id]??id).join(', ')}</p>}
  </details>
  {corpus&&<section aria-label="Procedência e dependências do corpus">
   <h3>Dependências vinculadas à análise</h3>
   <p>Relatório {corpus.analysisDigest.slice(0,12)} · {corpus.references.length} referências não resolvidas · {corpus.unreadable.length} arquivos ilegíveis ou não suportados</p>
   <ul>{corpus.references.map(e=><li key={e.id}>{e.reference} · {e.variants.join(', ')}</li>)}</ul>
   <p>Categoria candidata: veículo por estrutura. Autor e versão desconhecidos. Mídia não inspecionada.</p>
  </section>}
  {scs&&<section aria-label="Procedência e dependências SCS">
   <h3>Definições compartilhadas por ETS2 e ATS</h3>
   <p>Jogo não determinado. Nenhum destino escolhido.</p>
   <p>Relatório {scs.evidenceDigest.slice(0,12)} · {scs.summary.findings} achados no corpus</p>
   <ul>{scs.findings.map(x=><li key={x.id}>{x.code}{x.reference?' · '+x.reference:''} · {x.affectedRoots.join(', ')}</li>)}</ul>
  </section>}
  {(corpus||scs)&&<FixtureReviewPlan key={d.snapshotId} snapshotId={d.snapshotId}/>}
  {corpus&&<FixtureWorkspacePreview key={d.snapshotId} snapshotId={d.snapshotId}/>}
  <p>Compatibilidade desconhecida. Instalação não verificada. Nenhuma operação real autorizada.</p>
  <button type="button" className="btn secondary" onClick={onReturn}>Voltar à Biblioteca Inteligente</button>
 </section>;
}
