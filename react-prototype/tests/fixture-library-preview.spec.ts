import {test,expect} from '@playwright/test';
test('fixture library preview filters and pages without operational actions',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const lab=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await expect(lab).toHaveAttribute('data-real-reads','false');
 await lab.getByText('Explorar análises de demonstração',{exact:true}).click();
 await expect(lab.getByRole('status')).toHaveText('5 fontes fictícias · Página 1 de 3');
 await lab.getByRole('button',{name:'Próxima página da demonstração'}).click();
 await expect(lab.getByRole('status')).toHaveText('5 fontes fictícias · Página 2 de 3');
 await lab.getByRole('combobox',{name:'Jogo candidato'}).selectOption('omsi');
 await expect(lab.getByRole('status')).toHaveText('1 fonte fictícia · Página 1 de 1');
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await expect(lab.getByText('Nenhuma análise fictícia corresponde aos filtros.')).toBeVisible();
 await lab.getByRole('button',{name:'Limpar filtros de demonstração'}).click();
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await expect(lab.getByText('Jogo não determinado',{exact:false})).toBeVisible();
 await expect(lab).toHaveAttribute('data-operations-enabled','false');
});

test('fixture library preview preserves group uncertainty and page boundaries',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const lab=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await lab.getByText('Explorar análises de demonstração',{exact:true}).click();
 const previous=lab.getByRole('button',{name:'Página anterior da demonstração'});
 const next=lab.getByRole('button',{name:'Próxima página da demonstração'});
 await expect(previous).toBeDisabled();
 await next.click();await next.click();
 await expect(next).toBeDisabled();
 await expect(lab.getByRole('status')).toHaveText('5 fontes fictícias · Página 3 de 3');
 await previous.click();
 await expect(lab.getByRole('status')).toHaveText('5 fontes fictícias · Página 2 de 3');
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await expect(lab.getByRole('status')).toHaveText('1 fonte fictícia · Página 1 de 1');
 await expect(lab.getByText('Jogo não determinado',{exact:false})).toBeVisible();
 await expect(lab.getByText('2 análises distintas',{exact:false})).toBeVisible();
 await expect(previous).toBeDisabled();await expect(next).toBeDisabled();
 await expect(lab.getByRole('button')).toHaveCount(3);
});

test('details show both synthetic analyses without resolving their disagreement',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const lab=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await lab.getByText('Explorar análises de demonstração',{exact:true}).click();
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await lab.getByText('Ver detalhes da fonte fictícia dddddddd',{exact:true}).click();
 const details=lab.getByRole('region',{name:'Detalhes fictícios dddddddd'});
 await expect(details.getByRole('article')).toHaveCount(2);
 await expect(details.getByText('Nenhuma foi escolhida como definitiva.',{exact:false})).toBeVisible();
 await expect(details.getByText('Triagem fictícia recusada',{exact:false})).toBeVisible();
 await expect(details.getByText('Triagem fictícia aprovada',{exact:false})).toBeVisible();
 await expect(details.getByText('Compatibilidade desconhecida · instalação não verificada.')).toHaveCount(2);
 await expect(details.getByRole('button')).toHaveCount(0);
 await lab.getByRole('combobox',{name:'Jogo candidato'}).selectOption('omsi');
 await expect(details).toHaveCount(0);
});
