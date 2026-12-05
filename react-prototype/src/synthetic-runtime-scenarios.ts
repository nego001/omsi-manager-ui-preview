export const scenarios={
 missing:{label:'Sem evidências',missing:['Leitura nativa','Memória','CPU','Ciclo de vida','Rede e permissões','Recuperação'],notice:'Nenhum relatório apresentado.'},
 network:{label:'Rede Windows inconclusiva',missing:['Rede e permissões'],notice:'Timeout não comprova recusa explícita de conexão.'},
 cpu:{label:'Amostra de CPU inválida',missing:['CPU'],notice:'Uma medição zerada não comprova o limite de CPU.'},
 quarantine:{label:'Supervisor em quarentena',missing:['Recuperação'],notice:'Encerramento pendente. A quarentena não pode ser removida automaticamente.'},
 complete:{label:'Todos os contratos declarados',missing:[],notice:'Completude fictícia não comprova isolamento nem concede autoridade.'}
} as const;
export type Scenario=keyof typeof scenarios;
export const domains=['Leitura nativa','Memória','CPU','Ciclo de vida','Rede e permissões','Recuperação'] as const;
export const recommendations:Readonly<Record<Scenario,string>>={
 missing:'Aguardar evidências independentes dos seis domínios; manter acesso bloqueado.',
 network:'Exigir recusa explícita de conexão em evidência independente; timeout não é aprovação.',
 cpu:'Exigir uma amostra válida e não zerada para comprovar o limite de CPU.',
 quarantine:'Manter a quarentena; exigir confirmação independente do encerramento e revisão da recuperação.',
 complete:'Exigir atestação independente e isolamento comprovado antes de qualquer avaliação operacional.'
};
export function describeScenario(scenario:Scenario){
 const missing:readonly string[]=scenarios[scenario].missing;
 return {declared:domains.length-missing.length,pending:missing.length,verified:0 as const,operational:false as const};
}
export function domainDeclared(scenario:Scenario,domain:typeof domains[number]){
 const missing:readonly string[]=scenarios[scenario].missing;
 return !missing.includes(domain);
}

/** Presentation data only. This is not an IPC envelope or an evidence attestation. */
export function buildSyntheticDiagnostic(scenario:Scenario,reference:Scenario){
 const active=describeScenario(scenario),other=describeScenario(reference);
 const differentDomains=domains.filter(domain=>domainDeclared(scenario,domain)!==domainDeclared(reference,domain)).length;
 return {
  schema:'negresco.synthetic-diagnostic.v1',source:'synthetic',scenario,reference,
  declared:active.declared,pending:active.pending,verified:0,
  operationsEnabled:false,runtimeConnected:false,
  domains:domains.map(domain=>({domain,state:domainDeclared(scenario,domain)?'declared_unverified':'pending'})),
  comparison:{declared:other.declared,pending:other.pending,verified:0,differentDomains}
 } as const;
}
