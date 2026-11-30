import {test,expect} from '@playwright/test';
test('fixture library preview filters and pages without operational actions',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Biblioteca',exact:true}).click();
 const lab=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await expect(lab).toHaveAttribute('data-real-reads','false');
 await lab.getByText('Explorar análises de demonstração',{exact:true}).click();
 await expect(lab.getByRole('status')).toHaveText('5 fontes fictícias · Página 1 de 3');
 await lab.getByRole('button',{name:'Próxima página da demonstração'}).click();
 await expect(lab.getByRole('status')).toHaveText('5 fontes fictícias · Página 2 de 3');
 await lab.getByRole('combobox',{name:'Jogo candidato'}).selectOption('omsi');
 await expect(lab.getByRole('status')).toHaveText('1 fontes fictícias · Página 1 de 1');
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await expect(lab.getByText('Nenhuma análise fictícia corresponde aos filtros.')).toBeVisible();
 await lab.getByRole('button',{name:'Limpar filtros de demonstração'}).click();
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await expect(lab.getByText('Jogo não determinado',{exact:false})).toBeVisible();
 await expect(lab).toHaveAttribute('data-operations-enabled','false');
});
