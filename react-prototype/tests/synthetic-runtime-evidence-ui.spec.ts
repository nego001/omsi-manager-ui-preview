import {test,expect,type Page} from '@playwright/test';

async function openPreview(page:Page){
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Navegação principal'});
 await nav.getByRole('button',{name:'Minha biblioteca'}).click();
 const panel=page.getByRole('region',{name:'Negresco Intelligent Reader: diagnóstico experimental'});
 await expect(panel).toBeVisible();
 await panel.getByText('Negresco Intelligent Reader · Segurança experimental',{exact:true}).click();
 return {panel,nav};
}
test('runtime preview starts with six missing domains and no runtime connection',async({page})=>{
 const {panel}=await openPreview(page);
 await expect(panel).toHaveAttribute('data-demo-only','true');
 await expect(panel).toHaveAttribute('data-runtime-connected','false');
 await expect(panel).toHaveAttribute('data-operations-enabled','false');
 await expect(panel.getByRole('status')).toContainText('0 de 6 domínios declarados');
 await expect(panel.getByRole('listitem')).toHaveCount(6);
 await expect(panel).toContainText('Não são resultados atuais da CI');
});
test('runtime preview changes synthetic scenario without granting real authority',async({page})=>{
 const {panel,nav}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 for(const [id,notice] of [['network','Timeout não comprova'],['cpu','medição zerada'],['quarantine','quarentena não pode'],['complete','Completude fictícia não comprova']]){
  await chooser.selectOption(id);
  await expect(panel.getByRole('status')).toContainText(notice);
  await expect(panel.getByRole('status')).toContainText('Acesso real bloqueado');
  await expect(panel).toHaveAttribute('data-operations-enabled','false');
 }
 await expect(panel.getByRole('status')).toContainText('6 de 6 domínios declarados');
 await nav.getByRole('button',{name:'Detalhes'}).click();
 await expect(page.getByRole('button',{name:'Instalar (bloqueado)'})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Remover (bloqueado)'})).toBeDisabled();
});

test('resource preview never invents telemetry and preserves the blocked state',async({page})=>{
 const {panel}=await openPreview(page);
 await panel.getByRole('tab',{name:'Recursos',exact:true}).click();
 const resources=panel.getByRole('region',{name:'Recursos e recuperação simulados'});
 await expect(resources).toBeVisible();
 await expect(resources.getByText('Sem evidência',{exact:true})).toHaveCount(4);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 for(const id of ['missing','network','cpu','quarantine','complete']){
  await chooser.selectOption(id);
  await expect(resources).toContainText('Consumo real: indisponível');
  await expect(resources).toContainText('Utilização real: indisponível');
  await expect(resources).toContainText('Processo real: não conectado');
  await expect(panel).toHaveAttribute('data-runtime-connected','false');
  await expect(panel).toHaveAttribute('data-operations-enabled','false');
  if(id==='cpu')await expect(resources).toContainText('Amostra inválida');
  if(id==='quarantine')await expect(resources).toContainText('Quarentena simulada');
 }
 await page.reload();
 const reopened=page.getByRole('region',{name:'Negresco Intelligent Reader: diagnóstico experimental'});
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca'}).click();
 const summary=reopened.getByText('Negresco Intelligent Reader · Segurança experimental',{exact:true});
 if(!(await reopened.getByRole('combobox').isVisible()))await summary.click();
 await expect(reopened.getByRole('combobox')).toHaveValue('missing');
});
test('resource cards fit narrow and wide panels and capture synthetic previews',async({page},testInfo)=>{
 const {panel}=await openPreview(page);
 await panel.getByRole('tab',{name:'Recursos',exact:true}).click();
 const resources=panel.getByRole('region',{name:'Recursos e recuperação simulados'});
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 await chooser.selectOption('quarantine');
 for(const width of [1440,800]){
  await page.setViewportSize({width,height:1000});
  await expect(resources).toBeVisible();
  expect(await resources.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await resources.screenshot({path:testInfo.outputPath('reader-resources-'+width+'.png'),animations:'disabled'});
 }
});

test('synthetic event timeline filters severity without changing sequence or granting authority',async({page})=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 await panel.getByRole('tab',{name:'Eventos',exact:true}).click();
 const events=panel.getByRole('region',{name:'Histórico de eventos simulados'});
 await expect(events).toHaveAttribute('data-source','synthetic');
 await expect(events.locator('article')).toHaveCount(3);
 await events.getByRole('button',{name:'Erros (0)',exact:true}).click();
 await expect(events.locator('article')).toHaveCount(0);
 await expect(events).toContainText('Nenhum evento fictício nesta categoria.');
 await chooser.selectOption('quarantine');
 await expect(events.getByRole('button',{name:'Todos (4)',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(events.locator('article')).toHaveCount(4);
 await events.getByRole('button',{name:'Erros (1)',exact:true}).click();
 await expect(events.locator('article')).toHaveCount(1);
 await expect(events.locator('article')).toHaveAttribute('data-sequence','2');
 await expect(events).toContainText('Interrupção do supervisor');
 await events.getByRole('button',{name:'Avisos (2)',exact:true}).click();
 await expect(events.locator('article')).toHaveCount(2);
 await expect(events.locator('article').first()).toHaveAttribute('data-sequence','3');
 await expect(events.locator('article').last()).toHaveAttribute('data-sequence','4');
 await expect(panel).toHaveAttribute('data-operations-enabled','false');
 await expect(panel).toHaveAttribute('data-runtime-connected','false');
});
test('timeline replaces scenarios and preserves fail-closed evidence at responsive widths',async({page},testInfo)=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 await panel.getByRole('tab',{name:'Eventos',exact:true}).click();
 const events=panel.getByRole('region',{name:'Histórico de eventos simulados'});
 for(const [id,title,count] of [['network','Timeout de rede',4],['cpu','Amostra de CPU inválida',3],['complete','Seis domínios declarados',3]] as const){
  await chooser.selectOption(id);
  await expect(events).toContainText(title);
  await expect(events.locator('article')).toHaveCount(count);
  await expect(events.locator('article').last()).toContainText('Acesso real bloqueado');
  await expect(panel).toHaveAttribute('data-operations-enabled','false');
 }
 await expect(events).not.toContainText('Timeout de rede');
 await expect(events).not.toContainText('Amostra de CPU inválida');
 await expect(events).toContainText('sem horário real, persistência, logs do sistema ou conexão IPC');
 await chooser.selectOption('quarantine');
 for(const width of [1440,800]){
  await page.setViewportSize({width,height:1000});
  await expect(events).toBeVisible();
  expect(await events.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await events.screenshot({path:testInfo.outputPath('reader-events-'+width+'.png'),animations:'disabled'});
 }
});

test('synthetic report reconciles all domains without claiming verification',async({page})=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 await panel.getByRole('tab',{name:'Relatórios',exact:true}).click();
 const report=panel.getByRole('region',{name:'Relatório de diagnóstico simulado'});
 const table=report.getByRole('table',{name:'Comparação de domínios fictícios'});
 await expect(table.getByRole('row')).toHaveCount(7);
 for(const [id,declared] of [['missing',0],['network',5],['cpu',5],['quarantine',5],['complete',6]] as const){
  await chooser.selectOption(id);
  await expect(report.locator('[data-field=declared]')).toHaveText(declared+'/6');
  await expect(report.locator('[data-field=pending]')).toHaveText((6-declared)+'/6');
  await expect(report.locator('[data-field=verified]')).toHaveText('0/6');
  await expect(report).toHaveAttribute('data-operations-enabled','false');
  await expect(panel).toHaveAttribute('data-runtime-connected','false');
  await expect(report).toContainText('Acesso real bloqueado');
  await report.getByText('Prévia JSON demonstrativa',{exact:true}).click();
  const json=JSON.parse(await report.locator('pre').innerText());
  expect(json).toMatchObject({source:'synthetic',scenario:id,declared,pending:6-declared,verified:0,operationsEnabled:false,runtimeConnected:false});
  expect(json.domains).toHaveLength(6);
  expect(json.domains.filter((d:{state:string})=>d.state==='pending')).toHaveLength(6-declared);
  await report.getByText('Prévia JSON demonstrativa',{exact:true}).click();
 }
});
test('report compares scenario declarations and resets reference on scenario change',async({page},testInfo)=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 await panel.getByRole('tab',{name:'Relatórios',exact:true}).click();
 const report=panel.getByRole('region',{name:'Relatório de diagnóstico simulado'});
 await chooser.selectOption('network');
 await expect(report).toContainText('5 de 6 domínios com declaração diferente');
 const options=report.getByRole('group',{name:'Cenário de referência do relatório'});
 await options.getByRole('button',{name:'Amostra de CPU inválida',exact:true}).click();
 await expect(report).toContainText('2 de 6 domínios com declaração diferente');
 await expect(options.getByRole('button',{name:'Amostra de CPU inválida',exact:true})).toHaveAttribute('aria-pressed','true');
 await options.getByRole('button',{name:'Rede Windows inconclusiva',exact:true}).click();
 await expect(report).toContainText('0 de 6 domínios com declaração diferente');
 await chooser.selectOption('complete');
 await expect(options.getByRole('button',{name:'Sem evidências',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(report).toContainText('6 de 6 domínios com declaração diferente');
 await expect(report.locator('[data-field=verified]')).toHaveText('0/6');
 for(const width of [1440,800]){
  await page.setViewportSize({width,height:1000});
  await expect(report).toBeVisible();
  expect(await report.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await report.screenshot({path:testInfo.outputPath('reader-report-'+width+'.png'),animations:'disabled'});
 }
});

test('dashboard keyboard navigation exposes only the selected panel and retains the global safety state',async({page})=>{
 const {panel}=await openPreview(page);
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 const security=tabs.getByRole('tab',{name:'Segurança'});
 const resources=tabs.getByRole('tab',{name:'Recursos'});
 const events=tabs.getByRole('tab',{name:'Eventos'});
 const reports=tabs.getByRole('tab',{name:'Relatórios'});
 await expect(tabs.getByRole('tab')).toHaveCount(4);
 await expect(security).toHaveAttribute('aria-selected','true');
 await expect(panel.getByRole('tabpanel')).toHaveCount(1);
 await security.focus();
 await page.keyboard.press('ArrowRight');
 await expect(resources).toBeFocused();
 await expect(resources).toHaveAttribute('aria-selected','true');
 await expect(panel.getByRole('tabpanel',{name:'Recursos'})).toBeVisible();
 await expect(security).toHaveAttribute('tabindex','-1');
 await page.keyboard.press('End');
 await expect(reports).toBeFocused();
 await page.keyboard.press('ArrowRight');
 await expect(security).toBeFocused();
 await page.keyboard.press('ArrowLeft');
 await expect(reports).toBeFocused();
 await page.keyboard.press('Home');
 await expect(security).toBeFocused();
 await events.click();
 await expect(panel.getByRole('tabpanel')).toHaveCount(1);
 await expect(panel.getByRole('status')).toContainText('Acesso real bloqueado');
 await expect(panel).toHaveAttribute('data-runtime-connected','false');
 await expect(panel).toHaveAttribute('data-operations-enabled','false');
});
test('dashboard keeps local tab state across navigation and resets scenario-specific controls',async({page},testInfo)=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 await chooser.selectOption('quarantine');
 await tabs.getByRole('tab',{name:'Eventos'}).click();
 const events=panel.getByRole('region',{name:'Histórico de eventos simulados'});
 await events.getByRole('button',{name:'Erros (1)',exact:true}).click();
 await tabs.getByRole('tab',{name:'Relatórios'}).click();
 const report=panel.getByRole('region',{name:'Relatório de diagnóstico simulado'});
 await report.getByRole('button',{name:'Todos os contratos declarados',exact:true}).click();
 await tabs.getByRole('tab',{name:'Eventos'}).click();
 await expect(events.getByRole('button',{name:'Erros (1)',exact:true})).toHaveAttribute('aria-pressed','true');
 await tabs.getByRole('tab',{name:'Relatórios'}).click();
 await expect(report.getByRole('button',{name:'Todos os contratos declarados',exact:true})).toHaveAttribute('aria-pressed','true');
 await chooser.selectOption('complete');
 await expect(report.getByRole('button',{name:'Sem evidências',exact:true})).toHaveAttribute('aria-pressed','true');
 await tabs.getByRole('tab',{name:'Eventos'}).click();
 await expect(events.getByRole('button',{name:'Todos (3)',exact:true})).toHaveAttribute('aria-pressed','true');
 for(const width of [1440,800]){
  await page.setViewportSize({width,height:1000});
  for(const label of ['Segurança','Recursos','Eventos','Relatórios']){
   await tabs.getByRole('tab',{name:label,exact:true}).click();
   const active=panel.getByRole('tabpanel',{name:label,exact:true});
   await expect(active).toBeVisible();
   expect(await active.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   await expect(panel.getByRole('status')).toContainText('Acesso real bloqueado');
  }
  await panel.screenshot({path:testInfo.outputPath('reader-dashboard-'+width+'.png'),animations:'disabled'});
 }
});
