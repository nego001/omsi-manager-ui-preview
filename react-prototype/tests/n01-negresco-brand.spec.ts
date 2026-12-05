import {test,expect} from '@playwright/test';
test('Negresco Tools visible brand preserves the ten-route shell including Sound Studio',async({page})=>{
 await page.goto('/');
 await expect(page).toHaveTitle('Negresco Tools — Gerenciador de Simuladores');
 await expect(page.locator('.brand strong')).toHaveText('Negresco Tools');
 await expect(page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button')).toHaveText(['Início','Jogos','Catálogo de mods','Minha biblioteca','Sound Studio','Detalhes','Fila de tarefas','Histórico','Configurações','Segurança']);
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Segurança',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Instalação bloqueada',exact:true})).toBeVisible();
});
