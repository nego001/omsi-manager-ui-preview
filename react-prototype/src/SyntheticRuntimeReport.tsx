import {memo,useMemo,useState} from 'react';
import {scenarios,domains,recommendations,buildSyntheticDiagnostic,domainDeclared,type Scenario} from './synthetic-runtime-scenarios';

export default memo(function SyntheticRuntimeReport({scenario}:{scenario:Scenario}){
 const [reference,setReference]=useState<Scenario>(scenario==='missing'?'complete':'missing');
 const diagnostic=useMemo(()=>buildSyntheticDiagnostic(scenario,reference),[scenario,reference]);
 const reportJson=useMemo(()=>JSON.stringify(diagnostic,null,2),[diagnostic]);
 const changed=diagnostic.comparison.differentDomains;
 return <section className="reader-resource-preview reader-report-preview" aria-label="Relatório de diagnóstico simulado" data-source="synthetic" data-operations-enabled="false">
  <h4>Central de relatórios</h4>
  <p>Prévia estruturada de exemplos fixos. Não é uma auditoria, atestação, medição ou autorização real.</p>
  <dl className="reader-resource-grid">
   <div><dt>Declarados no exemplo</dt><dd data-field="declared">{diagnostic.declared}/6</dd></div>
   <div><dt>Pendentes no exemplo</dt><dd data-field="pending">{diagnostic.pending}/6</dd></div>
   <div><dt>Verificados neste painel</dt><dd data-field="verified">0/6</dd></div>
  </dl>
  <p><strong>Recomendação demonstrativa:</strong> {recommendations[scenario]}</p>
  <div role="group" aria-label="Cenário de referência do relatório" className="reader-event-filters">
   {(Object.keys(scenarios) as Scenario[]).map(id=><button type="button" key={id} aria-pressed={reference===id} onClick={()=>setReference(id)}>{scenarios[id].label}</button>)}
  </div>
  <p aria-live="polite">{changed} de 6 domínios com declaração diferente · nenhuma verificação real</p>
  <div className="reader-report-table-wrap">
   <table className="reader-report-table" aria-label="Comparação de domínios fictícios">
    <thead><tr><th scope="col">Domínio</th><th scope="col">Cenário atual</th><th scope="col">Referência</th></tr></thead>
    <tbody>{domains.map(domain=><tr key={domain}><th scope="row">{domain}</th><td>{domainDeclared(scenario,domain)?'Declarado · não verificado':'Pendente'}</td><td>{domainDeclared(reference,domain)?'Declarado · não verificado':'Pendente'}</td></tr>)}</tbody>
   </table>
  </div>
  <p>Atual: {scenarios[scenario].label} · Referência: {scenarios[reference].label}</p>
  <details className="reader-report-json"><summary>Prévia JSON demonstrativa</summary><pre aria-label="JSON do relatório sintético">{reportJson}</pre></details>
  <p className="reader-resource-note">Acesso real bloqueado. Sem exportação, armazenamento, coleta de dados, IPC ou alteração de permissões.</p>
 </section>;
});
