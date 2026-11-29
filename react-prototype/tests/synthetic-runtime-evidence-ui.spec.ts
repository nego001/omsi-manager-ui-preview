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
