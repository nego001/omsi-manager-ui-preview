import {memo,useState} from 'react';

type Severity='info'|'warning'|'error';
import type {Scenario} from './synthetic-runtime-scenarios';
type Event=Readonly<{id:string;severity:Severity;title:string;detail:string}>;
const labels={info:'Informação',warning:'Aviso',error:'Erro'} as const;
const filters=['all','info','warning','error'] as const;
type Filter=typeof filters[number];
const filterLabels={all:'Todos',info:'Informações',warning:'Avisos',error:'Erros'} as const;
const blocked:Event={id:'blocked',severity:'warning',title:'Acesso real bloqueado',detail:'Nenhuma evidência demonstrativa concede autorização operacional.'};
const start:Event={id:'start',severity:'info',title:'Início do diagnóstico fictício',detail:'Sequência ilustrativa; nenhum processo foi iniciado.'};
const examples:Readonly<Record<Scenario,readonly Event[]>>={
 missing:[{id:'missing',severity:'warning',title:'Evidências ausentes',detail:'Os seis domínios permanecem sem declaração no exemplo.'}],
 network:[{id:'controls',severity:'info',title:'Controles positivos declarados',detail:'Exemplo de controles de conexão, sem atestação neste painel.'},{id:'timeout',severity:'warning',title:'Timeout de rede',detail:'A ausência de conexão observada não equivale a recusa explícita.'}],
 cpu:[{id:'cpu',severity:'error',title:'Amostra de CPU inválida',detail:'Uma medição zerada não comprova o limite de CPU.'}],
 quarantine:[{id:'interrupt',severity:'error',title:'Interrupção do supervisor',detail:'Encerramento pendente no cenário fictício.'},{id:'quarantine',severity:'warning',title:'Quarentena simulada',detail:'Recuperação automática não autorizada.'}],
 complete:[{id:'declared',severity:'info',title:'Seis domínios declarados',detail:'Completude fictícia não comprova isolamento.'}]
};

export default memo(function SyntheticRuntimeEventTimeline({scenario}:{scenario:Scenario}){
 const [filter,setFilter]=useState<Filter>('all');
 const events=[start,...examples[scenario],blocked];
 const visible=events.map((event,index)=>({event,position:index+1})).filter(({event})=>filter==='all'||event.severity===filter);
 return <section className="reader-resource-preview reader-event-preview" aria-label="Histórico de eventos simulados" data-source="synthetic">
  <h4>Central de eventos</h4>
  <p>Sequência fictícia por cenário · sem horário real, persistência, logs do sistema ou conexão IPC.</p>
  <div className="reader-event-filters" role="group" aria-label="Filtrar eventos por gravidade">
   {filters.map(id=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{filterLabels[id]} ({id==='all'?events.length:events.filter(e=>e.severity===id).length})</button>)}
  </div>
  <p className="reader-event-count" aria-live="polite">{visible.length} de {events.length} eventos fictícios exibidos</p>
  <div className="reader-event-list">
   {visible.map(({event,position})=><article key={event.id} data-severity={event.severity} data-sequence={position} className="reader-event-item">
    <span className="reader-event-index" aria-label={'Etapa '+position}>{String(position).padStart(2,'0')}</span>
    <div><span className="reader-event-severity">{labels[event.severity]}</span><h5>{event.title}</h5><p>{event.detail}</p></div>
   </article>)}
   {visible.length===0&&<p>Nenhum evento fictício nesta categoria.</p>}
  </div>
  <p className="reader-resource-note">Trocar de cenário substitui a sequência e reinicia o filtro. Nenhum histórico real é armazenado.</p>
 </section>;
});
