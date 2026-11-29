import {useState} from 'react';
import {LockKeyhole,ShieldAlert} from 'lucide-react';
import './synthetic-runtime-preview.css';
import SyntheticRuntimeEventTimeline from './SyntheticRuntimeEventTimeline';

const scenarios={
 missing:{label:'Sem evidências',missing:['Leitura nativa','Memória','CPU','Ciclo de vida','Rede e permissões','Recuperação'],notice:'Nenhum relatório apresentado.'},
 network:{label:'Rede Windows inconclusiva',missing:['Rede e permissões'],notice:'Timeout não comprova recusa explícita de conexão.'},
 cpu:{label:'Amostra de CPU inválida',missing:['CPU'],notice:'Uma medição zerada não comprova o limite de CPU.'},
 quarantine:{label:'Supervisor em quarentena',missing:['Recuperação'],notice:'Encerramento pendente. A quarentena não pode ser removida automaticamente.'},
 complete:{label:'Todos os contratos declarados',missing:[],notice:'Completude fictícia não comprova isolamento nem concede autoridade.'}
} as const;
type Scenario=keyof typeof scenarios;
const domains=['Leitura nativa','Memória','CPU','Ciclo de vida','Rede e permissões','Recuperação'] as const;

export default function SyntheticRuntimeEvidencePreview(){
 const [scenario,setScenario]=useState<Scenario>('missing');
 const selected=scenarios[scenario];
 const missing:readonly string[]=selected.missing;
 return <section className="synthetic-gate-lab" role="region"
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
   <ul aria-label="Domínios do diagnóstico fictício">
    {domains.map(domain=><li key={domain}>
     <strong>{domain}</strong> — {missing.includes(domain)?'Pendente no exemplo':'Declarado no exemplo · não verificado'}
    </li>)}
   </ul>

   <section className="reader-resource-preview" aria-label="Recursos e recuperação simulados">
    <h4>Recursos e recuperação</h4>
    <p>Dados demonstrativos · não há telemetria ativa, limites medidos ou processo conectado.</p>
    <dl className="reader-resource-grid">
     <div><dt>Memória</dt><dd>{scenario==='missing'?'Sem evidência':'Limite declarado · não verificado'}</dd><small>Consumo real: indisponível</small></div>
     <div><dt>CPU</dt><dd>{scenario==='cpu'?'Amostra inválida':scenario==='missing'?'Sem evidência':'Limite declarado · não verificado'}</dd><small>Utilização real: indisponível</small></div>
     <div><dt>Ciclo de vida</dt><dd>{scenario==='missing'?'Sem evidência':'Contrato declarado · não verificado'}</dd><small>Processo real: não conectado</small></div>
     <div><dt>Recuperação</dt><dd>{scenario==='quarantine'?'Quarentena simulada':scenario==='missing'?'Sem evidência':'Contrato declarado · não verificado'}</dd><small>{scenario==='quarantine'?'Encerramento pendente no exemplo':'Nenhuma recuperação real executada'}</small></div>
    </dl>
    <p className="reader-resource-note">Ações de recuperação, reinício e leitura real indisponíveis nesta demonstração.</p>
   </section>
   <SyntheticRuntimeEventTimeline key={scenario} scenario={scenario}/>
   <p className="synthetic-gate-warning"><LockKeyhole size={15} aria-hidden="true"/>
    Sem atestação independente, sem isolamento comprovado e sem autorização operacional.</p>
  </details>
 </section>;
}
