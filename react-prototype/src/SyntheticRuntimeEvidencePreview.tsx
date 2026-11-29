import {memo,useId,useRef,useState} from 'react';
import {LockKeyhole,ShieldAlert} from 'lucide-react';
import './synthetic-runtime-preview.css';
import SyntheticRuntimeEventTimeline from './SyntheticRuntimeEventTimeline';

import {scenarios,domains,type Scenario} from './synthetic-runtime-scenarios';
import SyntheticRuntimeReport from './SyntheticRuntimeReport';

const tabs=[{id:'security',label:'Segurança'},{id:'resources',label:'Recursos'},{id:'events',label:'Eventos'},{id:'reports',label:'Relatórios'}] as const;
type Tab=typeof tabs[number]['id'];

const SyntheticRuntimeResources=memo(function SyntheticRuntimeResources({scenario}:{scenario:Scenario}){
 return <section className="reader-resource-preview" aria-label="Recursos e recuperação simulados">
    <h4>Recursos e recuperação</h4>
    <p>Dados demonstrativos · não há telemetria ativa, limites medidos ou processo conectado.</p>
    <dl className="reader-resource-grid">
     <div><dt>Memória</dt><dd>{scenario==='missing'?'Sem evidência':'Limite declarado · não verificado'}</dd><small>Consumo real: indisponível</small></div>
     <div><dt>CPU</dt><dd>{scenario==='cpu'?'Amostra inválida':scenario==='missing'?'Sem evidência':'Limite declarado · não verificado'}</dd><small>Utilização real: indisponível</small></div>
     <div><dt>Ciclo de vida</dt><dd>{scenario==='missing'?'Sem evidência':'Contrato declarado · não verificado'}</dd><small>Processo real: não conectado</small></div>
     <div><dt>Recuperação</dt><dd>{scenario==='quarantine'?'Quarentena simulada':scenario==='missing'?'Sem evidência':'Contrato declarado · não verificado'}</dd><small>{scenario==='quarantine'?'Encerramento pendente no exemplo':'Nenhuma recuperação real executada'}</small></div>
    </dl>
    <p className="reader-resource-note">Ações de recuperação, reinício e leitura real indisponíveis nesta demonstração.</p>
   </section>;
});

export default function SyntheticRuntimeEvidencePreview(){
 const [scenario,setScenario]=useState<Scenario>('missing');
 const [tab,setTab]=useState<Tab>('security');
 const tabPrefix=useId();
 const tabRefs=useRef<Array<HTMLButtonElement|null>>([]);
 const selected=scenarios[scenario];
 const missing:readonly string[]=selected.missing;
 return <section className="synthetic-gate-lab reader-runtime-dashboard" role="region"
  aria-label="Negresco Intelligent Reader: diagnóstico experimental"
  data-demo-only="true" data-operations-enabled="false" data-runtime-connected="false">
  <details>
   <summary>Negresco Intelligent Reader · Segurança experimental</summary>
   <p className="eyebrow">F4.03 · DEMONSTRAÇÃO SINTÉTICA</p>
   <h3><ShieldAlert size={18} aria-hidden="true"/> Diagnóstico de segurança</h3>
   <p>Exemplos fixos para apresentar estados do futuro leitor. Não são resultados atuais da CI. Nenhum processo nativo, arquivo de mod ou IPC é acessado por este painel.</p>
   <label>Cenário experimental
    <select aria-label="Cenário experimental do Intelligent Reader" value={scenario}
     onChange={e=>{if(Object.hasOwn(scenarios,e.target.value))setScenario(e.target.value as Scenario);}}>
     {(Object.keys(scenarios) as Scenario[]).map(id=><option key={id} value={id}>{scenarios[id].label}</option>)}
    </select>
   </label>
   <div className="synthetic-gate-outcome incomplete" role="status" aria-live="polite">
    <LockKeyhole size={19} aria-hidden="true"/>
    <div><strong>Acesso real bloqueado</strong>
     <p>{selected.notice}</p>
     <small>{domains.length-missing.length} de 6 domínios declarados no exemplo · nenhum verificado neste painel</small>
    </div>
   </div>
   <div className="reader-dashboard-tabs" role="tablist" aria-label="Painéis do Intelligent Reader">
    {tabs.map(({id,label},index)=><button key={id} type="button" role="tab" id={tabPrefix+'-tab-'+id}
     aria-controls={tabPrefix+'-panel-'+id} aria-selected={tab===id} tabIndex={tab===id?0:-1}
     ref={el=>{tabRefs.current[index]=el;}} onClick={()=>setTab(id)}
     onKeyDown={e=>{
      let next=index;
      if(e.key==='ArrowRight')next=(index+1)%tabs.length;
      else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
      else if(e.key==='Home')next=0;
      else if(e.key==='End')next=tabs.length-1;
      else return;
      e.preventDefault();
      setTab(tabs[next].id);
      tabRefs.current[next]?.focus();
     }}>{label}</button>)}
   </div>
   <div className="reader-dashboard-panel" role="tabpanel" id={tabPrefix+'-panel-security'} aria-labelledby={tabPrefix+'-tab-security'} hidden={tab!=='security'} tabIndex={0}>
    <h4>Visão geral de segurança</h4>
   <ul aria-label="Domínios do diagnóstico fictício">
    {domains.map(domain=><li key={domain}>
     <strong>{domain}</strong> — {missing.includes(domain)?'Pendente no exemplo':'Declarado no exemplo · não verificado'}
    </li>)}
   </ul>
   </div>
   <div className="reader-dashboard-panel" role="tabpanel" id={tabPrefix+'-panel-resources'} aria-labelledby={tabPrefix+'-tab-resources'} hidden={tab!=='resources'} tabIndex={0}>
    <SyntheticRuntimeResources scenario={scenario}/>
   </div>
   <div className="reader-dashboard-panel" role="tabpanel" id={tabPrefix+'-panel-events'} aria-labelledby={tabPrefix+'-tab-events'} hidden={tab!=='events'} tabIndex={0}>
    <SyntheticRuntimeEventTimeline key={scenario} scenario={scenario}/>
   </div>
   <div className="reader-dashboard-panel" role="tabpanel" id={tabPrefix+'-panel-reports'} aria-labelledby={tabPrefix+'-tab-reports'} hidden={tab!=='reports'} tabIndex={0}>
    <SyntheticRuntimeReport key={scenario} scenario={scenario}/>
   </div>
   <p className="synthetic-gate-warning"><LockKeyhole size={15} aria-hidden="true"/>
    Sem atestação independente, sem isolamento comprovado e sem autorização operacional.</p>
  </details>
 </section>;
}
