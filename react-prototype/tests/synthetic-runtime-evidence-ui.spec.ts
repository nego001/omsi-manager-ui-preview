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

test('reader quality audit checks contrast and text size across all scenario panels',async({page})=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 for(const scenario of ['missing','network','cpu','quarantine','complete']){
  await chooser.selectOption(scenario);
  for(const label of ['Segurança','Recursos','Eventos','Relatórios']){
   await tabs.getByRole('tab',{name:label,exact:true}).click();
   const active=panel.getByRole('tabpanel',{name:label,exact:true});
   const audit=await active.evaluate(root=>{
    const parse=(value:string)=>{
     const m=value.match(/^rgba?\(([^)]+)\)$/);
     if(!m)return null;
     const p=m[1].split(',').map(Number);
     return p.length===3?[...p,1]:p.length===4?p:null;
    };
    const luminance=(rgb:number[])=>rgb.slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0);
    const failures:string[]=[];
    let checked=0;
    for(const el of root.querySelectorAll('h4,h5,li,dt,dd,small,p,button,th,td,.reader-event-index,.reader-event-severity')){
     if(!el.getClientRects().length||!el.textContent?.trim())continue;
     const style=getComputedStyle(el);
     const fg=parse(style.color);
     let bg:number[]|null=null;
     let parent:Element|null=el;
     while(parent){
      const s=getComputedStyle(parent),color=parse(s.backgroundColor);
      if(s.backgroundImage!=='none'){bg=null;break;}
      if(color&&color[3]===1){bg=color;break;}
      if(color&&color[3]!==0){bg=null;break;}
      parent=parent.parentElement;
     }
     if(!fg||fg[3]!==1||!bg){failures.push('unsupported color: '+el.tagName);continue;}
     const a=luminance(fg),b=luminance(bg),ratio=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
     const size=parseFloat(style.fontSize);
     checked++;
     if(ratio<4.5||size<12)failures.push(el.tagName+' contrast='+ratio.toFixed(2)+' size='+size);
    }
    return {checked,failures};
   });
   expect(audit.checked).toBeGreaterThan(0);
   expect(audit.failures,scenario+' '+label).toEqual([]);
  }
 }
});
test('reader quality audit checks control dimensions and horizontal containment',async({page})=>{
 const {panel}=await openPreview(page);
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 await panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'}).selectOption('quarantine');
 for(const width of [800,1024,1440]){
  await page.setViewportSize({width,height:1000});
  for(const label of ['Segurança','Recursos','Eventos','Relatórios']){
   await tabs.getByRole('tab',{name:label,exact:true}).click();
   const active=panel.getByRole('tabpanel',{name:label,exact:true});
   expect(await active.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   const controls=await panel.locator('button:visible,select:visible').evaluateAll(elements=>elements.map(el=>{
    const r=el.getBoundingClientRect();return {w:r.width,h:r.height,text:el.textContent?.trim()||el.getAttribute('aria-label')};
   }));
   expect(controls.length).toBeGreaterThanOrEqual(5);
   for(const control of controls){
    expect(control.w,control.text||'control').toBeGreaterThanOrEqual(24);
    expect(control.h,control.text||'control').toBeGreaterThanOrEqual(44);
   }
   await expect(panel.getByRole('status')).toContainText('Acesso real bloqueado');
  }
 }
});
test('reader quality audit checks focus visibility and tab relationships',async({page})=>{
 const {panel}=await openPreview(page);
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 const security=tabs.getByRole('tab',{name:'Segurança'});
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 await chooser.focus();
 await page.keyboard.press('Tab');
 await expect(security).toBeFocused();
 for(let i=0;i<4;i++){
  const active=tabs.locator('[aria-selected=true]');
  await expect(active).toBeFocused();
  const ids=await active.evaluate(el=>({tab:el.id,panel:el.getAttribute('aria-controls')}));
  const visible=panel.getByRole('tabpanel');
  await expect(visible).toHaveAttribute('id',ids.panel!);
  await expect(visible).toHaveAttribute('aria-labelledby',ids.tab);
  const focusStyle=await active.evaluate(el=>{const s=getComputedStyle(el);return {style:s.outlineStyle,width:parseFloat(s.outlineWidth),offset:parseFloat(s.outlineOffset),color:s.outlineColor,keyboard:el.matches(':focus-visible')};});
  expect(focusStyle.keyboard).toBe(true);
  expect(focusStyle.style).toBe('solid');
  expect(focusStyle.width).toBeGreaterThanOrEqual(2);
  expect(focusStyle.offset).toBeGreaterThanOrEqual(2);
  expect(focusStyle.color).toBe('rgb(165, 200, 251)');
  await page.keyboard.press('Tab');
  await expect(visible).toBeFocused();
  const panelFocus=await visible.evaluate(el=>{const s=getComputedStyle(el);return el.matches(':focus-visible')&&s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2;});
  expect(panelFocus).toBe(true);
  await page.keyboard.press('Shift+Tab');
  await expect(active).toBeFocused();
  await page.keyboard.press('ArrowRight');
 }
 await expect(security).toBeFocused();
 await expect(panel).toHaveAttribute('data-operations-enabled','false');
 await expect(panel).toHaveAttribute('data-runtime-connected','false');
});

test('reader dashboard repeated tab navigation preserves mounted panels and bounded DOM',async({page})=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 await chooser.selectOption('quarantine');
 await tabs.getByRole('tab',{name:'Eventos'}).click();
 const eventPanel=panel.getByRole('region',{name:'Histórico de eventos simulados'});
 await eventPanel.getByRole('button',{name:'Erros (1)',exact:true}).click();
 await tabs.getByRole('tab',{name:'Relatórios'}).click();
 const report=panel.getByRole('region',{name:'Relatório de diagnóstico simulado'});
 await report.getByRole('button',{name:'Todos os contratos declarados',exact:true}).click();
 const initial=await panel.evaluate(root=>({nodes:root.querySelectorAll('*').length,ids:[...root.querySelectorAll('[role=tabpanel]')].map(el=>el.id)}));
 const handles=await panel.locator('[role=tabpanel]').elementHandles();
 expect(handles).toHaveLength(4);
 for(let i=0;i<12;i++){
  for(const label of ['Segurança','Recursos','Eventos','Relatórios']){
   await tabs.getByRole('tab',{name:label,exact:true}).click();
   await expect(panel.getByRole('tabpanel',{name:label,exact:true})).toBeVisible();
   await expect(panel.getByRole('tabpanel')).toHaveCount(1);
  }
 }
 const final=await panel.evaluate(root=>({nodes:root.querySelectorAll('*').length,ids:[...root.querySelectorAll('[role=tabpanel]')].map(el=>el.id)}));
 expect(final).toEqual(initial);
 for(const handle of handles){expect(await handle.evaluate(el=>el.isConnected)).toBe(true);await handle.dispose();}
 await expect(report.getByRole('button',{name:'Todos os contratos declarados',exact:true})).toHaveAttribute('aria-pressed','true');
 await tabs.getByRole('tab',{name:'Eventos'}).click();
 await expect(eventPanel.getByRole('button',{name:'Erros (1)',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(panel).toHaveAttribute('data-operations-enabled','false');
});
test('reader dashboard repeated scenario changes reset local state without accumulating events',async({page})=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 const sizes=new Map<string,number>();
 for(let cycle=0;cycle<5;cycle++){
  for(const [id,count] of [['missing',3],['network',4],['cpu',3],['quarantine',4],['complete',3]] as const){
   await chooser.selectOption(id);
   await tabs.getByRole('tab',{name:'Eventos'}).click();
   const events=panel.getByRole('region',{name:'Histórico de eventos simulados'});
   await expect(events.locator('article')).toHaveCount(count);
   await expect(events.getByRole('button',{name:'Todos ('+count+')',exact:true})).toHaveAttribute('aria-pressed','true');
   await tabs.getByRole('tab',{name:'Relatórios'}).click();
   const report=panel.getByRole('region',{name:'Relatório de diagnóstico simulado'});
   await expect(report.getByRole('button',{name:id==='missing'?'Todos os contratos declarados':'Sem evidências',exact:true})).toHaveAttribute('aria-pressed','true');
   const nodes=await panel.evaluate(el=>el.querySelectorAll('*').length);
   if(cycle===0)sizes.set(id,nodes);else expect(nodes).toBe(sizes.get(id));
   await expect(panel).toHaveAttribute('data-runtime-connected','false');
   await expect(panel).toHaveAttribute('data-operations-enabled','false');
  }
 }
});

test('reader final report reconciles every ordered scenario pair without authorization',async({page})=>{
 test.setTimeout(60000);
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 await panel.getByRole('tab',{name:'Relatórios'}).click();
 const report=panel.getByRole('region',{name:'Relatório de diagnóstico simulado'});
 const cases=[
  {id:'missing',label:'Sem evidências',pending:['Leitura nativa','Memória','CPU','Ciclo de vida','Rede e permissões','Recuperação']},
  {id:'network',label:'Rede Windows inconclusiva',pending:['Rede e permissões']},
  {id:'cpu',label:'Amostra de CPU inválida',pending:['CPU']},
  {id:'quarantine',label:'Supervisor em quarentena',pending:['Recuperação']},
  {id:'complete',label:'Todos os contratos declarados',pending:[]}
 ];
 for(const current of cases){
  await chooser.selectOption(current.id);
  const summary=report.getByText('Prévia JSON demonstrativa',{exact:true});
  if(!(await report.locator('pre').isVisible()))await summary.click();
  for(const reference of cases){
   await report.getByRole('button',{name:reference.label,exact:true}).click();
   const json=JSON.parse(await report.locator('pre').innerText());
   const delta=current.pending.filter(d=>!reference.pending.includes(d)).length+reference.pending.filter(d=>!current.pending.includes(d)).length;
   expect(json).toMatchObject({schema:'negresco.synthetic-diagnostic.v1',source:'synthetic',scenario:current.id,reference:reference.id,declared:6-current.pending.length,pending:current.pending.length,verified:0,operationsEnabled:false,runtimeConnected:false,comparison:{declared:6-reference.pending.length,pending:reference.pending.length,verified:0,differentDomains:delta}});
   expect(json.domains.filter((d:{state:string})=>d.state==='pending').map((d:{domain:string})=>d.domain)).toEqual(current.pending);
   await expect(report.locator('[data-field=verified]')).toHaveText('0/6');
   await expect(report).toContainText(delta+' de 6 domínios com declaração diferente');
   await expect(panel).toHaveAttribute('data-operations-enabled','false');
  }
 }
});
test('reader synthetic controls do not request network data download or change browser storage',async({page})=>{
 const {panel}=await openPreview(page);
 const chooser=panel.getByRole('combobox',{name:'Cenário experimental do Intelligent Reader'});
 const tabs=panel.getByRole('tablist',{name:'Painéis do Intelligent Reader'});
 const snapshot=()=>page.evaluate(()=>{
  const entries=(s:Storage)=>Object.keys(s).sort().map(k=>[k,s.getItem(k)]);
  return {local:entries(localStorage),session:entries(sessionStorage)};
 });
 const before=await snapshot();
 const requests:string[]=[],downloads:string[]=[],errors:string[]=[];
 page.on('request',req=>{if(['fetch','xhr','eventsource'].includes(req.resourceType()))requests.push(req.resourceType());});
 page.on('download',d=>downloads.push(d.suggestedFilename()));
 page.on('pageerror',err=>errors.push(err.name));
 for(const id of ['missing','network','cpu','quarantine','complete']){
  await chooser.selectOption(id);
  for(const label of ['Segurança','Recursos','Eventos','Relatórios']){
   await tabs.getByRole('tab',{name:label,exact:true}).click();
   await expect(panel.getByRole('status')).toContainText('Acesso real bloqueado');
  }
  const report=panel.getByRole('region',{name:'Relatório de diagnóstico simulado'});
  await report.getByText('Prévia JSON demonstrativa',{exact:true}).click();
  await expect(report.locator('pre')).toBeVisible();
  await report.getByRole('button',{name:'Amostra de CPU inválida',exact:true}).click();
  await expect(report).toHaveAttribute('data-operations-enabled','false');
 }
 expect(await snapshot()).toEqual(before);
 expect(requests).toEqual([]);
 expect(downloads).toEqual([]);
 expect(errors).toEqual([]);
 await expect(panel).toHaveAttribute('data-runtime-connected','false');
});
