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
