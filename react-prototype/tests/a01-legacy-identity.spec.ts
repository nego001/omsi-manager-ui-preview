import {test,expect} from '@playwright/test';

// Disposable browser contexts, never user profile data. Seed the historical
// key names explicitly so a branding-only change cannot silently rename them.
const prefs='omsi-manager-preview:prefs:v1';
const startup='omsi-preview-steam-discovery-at-startup-v1';
const preferred='omsi-preview-preferred-steam-v1-omsi';

test('historical demo preferences survive the Negresco display identity and reload',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Seu universo de simulação, organizado.'})).toBeVisible();
 const saved={favorites:['omsi-bus'],sidebar:true,dense:true,catalogScope:'demo'};
 await page.evaluate(({prefs,saved})=>localStorage.setItem(prefs,JSON.stringify(saved)),{prefs,saved});
 await page.reload();
 await expect(page).toHaveTitle('Negresco Tools — Gerenciador de Simuladores');
 const nav=page.getByRole('navigation',{name:'Navegação principal'});
 await nav.getByRole('button',{name:'Minha biblioteca'}).click();
 await expect(page.getByText('1 favorito exibido')).toBeVisible();
 await expect(page.getByRole('button',{name:'Ônibus Urbano Clássico',exact:true})).toBeVisible();
 await nav.getByRole('button',{name:'Configurações'}).click();
 const dense=page.getByRole('checkbox',{name:/Cards compactos/});
 await expect(dense).toBeChecked();
 await dense.uncheck();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'null'),prefs))
  .toEqual({...saved,dense:false});
 await page.reload();
 await nav.getByRole('button',{name:'Configurações'}).click();
 await expect(dense).not.toBeChecked();
 await nav.getByRole('button',{name:'Minha biblioteca'}).click();
 await expect(page.getByText('1 favorito exibido')).toBeVisible();
});

test('historical Steam preference remains a hint and explicit forget removes only that key',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Seu universo de simulação, organizado.'})).toBeVisible();
 await page.evaluate(({startup,preferred})=>{
  localStorage.setItem(startup,'false');
  localStorage.setItem(preferred,'a'.repeat(64));
  localStorage.setItem('omsi-preview-preferred-steam-v1-ets2','b'.repeat(64));
 },{startup,preferred});
 await page.reload();
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Jogos'}).click();
 const omsi=page.locator('.inspection-game').filter({has:page.locator('#simulator-inspection-omsi')});
 await expect(omsi.getByText('Preferência salva; detecte novamente',{exact:true})).toBeVisible();
 await expect(omsi.getByRole('button',{name:'Selecionar pasta e inspecionar'})).toBeDisabled();
 await expect(omsi.locator('.inspection-result')).toHaveCount(0);
 await omsi.getByRole('button',{name:'Esquecer instalação preferida'}).click();
 await expect(omsi.getByText('Preferência salva; detecte novamente',{exact:true})).toHaveCount(0);
 expect(await page.evaluate(({startup,preferred})=>({
  startup:localStorage.getItem(startup),omsi:localStorage.getItem(preferred),
  ets2:localStorage.getItem('omsi-preview-preferred-steam-v1-ets2')
 }),{startup,preferred})).toEqual({startup:'false',omsi:null,ets2:'b'.repeat(64)});
 await page.reload();
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Jogos'}).click();
 await expect(omsi.getByRole('button',{name:'Esquecer instalação preferida'})).toHaveCount(0);
});
