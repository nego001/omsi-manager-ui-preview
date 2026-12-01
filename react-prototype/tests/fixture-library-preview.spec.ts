import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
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
 await expect(details.getByRole('button',{name:'Consultar diagnóstico deste snapshot'})).toHaveCount(2);
 await expect(details.getByRole('button')).toHaveCount(2);
 await lab.getByRole('combobox',{name:'Jogo candidato'}).selectOption('omsi');
 await expect(details).toHaveCount(0);
});

test('comparison shows actual directional rule and evidence changes in both directions',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const lab=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await lab.getByText('Explorar análises de demonstração',{exact:true}).click();
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await lab.getByText('Ver detalhes da fonte fictícia dddddddd',{exact:true}).click();
 await lab.getByText('Comparar snapshots fictícios',{exact:true}).click();
 const comparison=lab.getByRole('region',{name:'Comparação fictícia de snapshots'});
 await expect(comparison.getByTestId('fixture-comparison-count')).toHaveText('2 módulos alterados');
 const structure=comparison.getByTestId('fixture-comparison-structure');
 const definitions=comparison.getByTestId('fixture-comparison-definitions');
 const initial=await structure.getByText('Regra:',{exact:false}).innerText();
 const gate=await comparison.getByTestId('fixture-comparison-gate').innerText();
 const added=await definitions.getByText('Adicionada:',{exact:false}).innerText();
 const removed=await definitions.getByText('Removida:',{exact:false}).innerText();
 await comparison.getByRole('combobox',{name:'Sentido da comparação'}).selectOption('1');
 const [left,right]=initial.replace('Regra: ','').split(' → ');
 await expect(structure.getByText('Regra:',{exact:false})).toHaveText('Regra: '+right+' → '+left);
 await expect(definitions.getByText('Adicionada:',{exact:false})).toHaveText(removed.replace('Removida:','Adicionada:'));
 await expect(definitions.getByText('Removida:',{exact:false})).toHaveText(added.replace('Adicionada:','Removida:'));
 await expect(comparison.getByTestId('fixture-comparison-gate')).not.toHaveText(gate);
 await expect(comparison).toHaveAttribute('data-operations-enabled','false');
});

test('persisted demonstration labels migrated history as a lower bound, not live storage',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const lab=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await lab.getByText('Explorar análises de demonstração',{exact:true}).click();
 await expect(lab.getByTestId('fixture-library-storage')).toHaveText('SQLite V3 · 6 snapshots · 7 ocorrências registradas');
 await expect(lab.getByText('Não há banco ativo no aplicativo.',{exact:false})).toBeVisible();
 await lab.getByText('Ver detalhes da fonte fictícia aaaaaaaa',{exact:true}).click();
 const details=lab.getByRole('region',{name:'Detalhes fictícios aaaaaaaa'});
 await expect(details.getByText('Histórico anterior incompleto; contagem mínima registrada.')).toBeVisible();
 await expect(details.getByText('2 ocorrência(s) registrada(s)',{exact:false})).toBeVisible();
 await expect(lab).toHaveAttribute('data-operations-enabled','false');
});

test('library opens the same selected snapshot in shared history diagnostics',async({page})=>{
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Navegação principal'});
 await nav.getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const lab=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await lab.getByText('Explorar análises de demonstração',{exact:true}).click();
 await lab.getByRole('combobox',{name:'Estado da análise'}).selectOption('multiple-snapshots');
 await lab.getByText('Ver detalhes da fonte fictícia dddddddd',{exact:true}).click();
 const blocked=lab.getByRole('article').filter({hasText:'Triagem fictícia recusada'});
 const id=(await blocked.getByRole('heading',{level:5}).innerText()).replace('Snapshot ','');
 await blocked.getByRole('button',{name:'Consultar diagnóstico deste snapshot'}).click();
 const diagnostic=page.getByRole('region',{name:'Diagnóstico compartilhado fictício'});
 await expect(diagnostic).toBeVisible();
 await expect(diagnostic).toHaveAttribute('data-snapshot-id',new RegExp('^'+id+'[a-f0-9]{52}$'));
 await expect(diagnostic.getByTestId('shared-fixture-diagnostic-state')).toHaveText('Bloqueada · Jogo não determinado');
 await expect(diagnostic).toHaveAttribute('data-operations-enabled','false');
 await diagnostic.getByText('Evidências do mesmo snapshot',{exact:true}).click();
 await expect(diagnostic.getByText('Estrutura · Regra 2.0.0 · Completa',{exact:true})).toBeVisible();
 await diagnostic.getByRole('button',{name:'Voltar à Biblioteca Inteligente'}).click();
 await expect(lab).toBeVisible();
 await expect(lab.getByRole('combobox',{name:'Estado da análise'})).toHaveValue('multiple-snapshots');
 await expect(lab.getByRole('region',{name:'Detalhes fictícios dddddddd'})).toBeVisible();
});

test('controlled OMSI corpus distinguishes missing and unreadable dependencies by variant',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const corpus=page.getByRole('region',{name:'Corpus OMSI de dependências'});
 await corpus.getByText('Consultar dependências calculadas',{exact:true}).click();
 await expect(corpus.getByRole('status')).toHaveText('2 referências não resolvidas · 1 arquivos ilegíveis ou não suportados');
 await corpus.getByRole('combobox',{name:'Variante do corpus'}).selectOption('a.bus');
 await expect(corpus.getByRole('status')).toHaveText('1 referências não resolvidas · 1 arquivos ilegíveis ou não suportados');
 await expect(corpus.getByText('body.o3d',{exact:true})).toBeVisible();
 await expect(corpus.getByText('other.wav',{exact:true})).toHaveCount(0);
 await corpus.getByRole('combobox',{name:'Variante do corpus'}).selectOption('b.bus');
 await expect(corpus.getByRole('status')).toHaveText('2 referências não resolvidas · 0 arquivos ilegíveis ou não suportados');
 await expect(corpus.getByText('other.wav',{exact:true})).toBeVisible();
 await expect(corpus.getByText('Sound/engine.wav',{exact:false})).toHaveCount(0);
 await expect(corpus).toHaveAttribute('data-operations-enabled','false');
});

test('controlled corpus opens its own shared diagnostic and restores selected variant',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const corpus=page.getByRole('region',{name:'Corpus OMSI de dependências'});
 await corpus.getByText('Consultar dependências calculadas',{exact:true}).click();
 await corpus.getByRole('combobox',{name:'Variante do corpus'}).selectOption('b.bus');
 const prefix=(await corpus.getByTestId('omsi-corpus-snapshot').innerText()).replace('Snapshot ','');
 await corpus.getByText('Identidade e procedência do corpus',{exact:true}).click();
 await expect(corpus.getByText('Não inspecionada',{exact:true})).toBeVisible();
 await corpus.getByRole('button',{name:'Consultar diagnóstico do corpus'}).click();
 const d=page.getByRole('region',{name:'Diagnóstico compartilhado fictício'});
 await expect(d).toHaveAttribute('data-snapshot-id',new RegExp('^'+prefix+'[a-f0-9]{52}$'));
 await expect(d.getByTestId('shared-fixture-diagnostic-state')).toHaveText('Incompleta · Jogo não determinado');
 await expect(d.getByRole('region',{name:'Procedência e dependências do corpus'})).toBeVisible();
 await expect(d).toHaveAttribute('data-operations-enabled','false');
 await d.getByRole('button',{name:'Voltar à Biblioteca Inteligente'}).click();
 await expect(corpus.getByRole('combobox',{name:'Variante do corpus'})).toHaveValue('b.bus');
 await expect(corpus.getByText('other.wav',{exact:true})).toBeVisible();
});

test('SCS corpus preserves game uncertainty and shared diagnostic identity by root',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const c=page.getByRole('region',{name:'Corpus SCS de dependências'});
 await c.getByText('Consultar diagnóstico SCS calculado',{exact:true}).click();
 await expect(c.getByRole('status')).toHaveText('4 achados nesta seleção');
 await c.getByRole('combobox',{name:'Raiz SCS'}).selectOption('def/b.sui');
 await expect(c.getByRole('status')).toHaveText('2 achados nesta seleção');
 const prefix=(await c.getByTestId('scs-corpus-snapshot').innerText()).replace('Snapshot ','');
 await c.getByRole('button',{name:'Consultar diagnóstico compartilhado SCS'}).click();
 const d=page.getByRole('region',{name:'Diagnóstico compartilhado fictício'});
 await expect(d).toHaveAttribute('data-snapshot-id',new RegExp('^'+prefix+'[a-f0-9]{52}$'));
 await expect(d.getByTestId('shared-fixture-diagnostic-state')).toHaveText('Incompleta · Jogo não determinado');
 await expect(d.getByRole('region',{name:'Procedência e dependências SCS'})).toBeVisible();
 await expect(d).toHaveAttribute('data-operations-enabled','false');
 await d.getByRole('button',{name:'Voltar à Biblioteca Inteligente'}).click();
 await expect(c.getByRole('combobox',{name:'Raiz SCS'})).toHaveValue('def/b.sui');
});

test('review checklist remains non executable after all corpus findings are reviewed',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const c=page.getByRole('region',{name:'Corpus OMSI de dependências'});
 await c.getByText('Consultar dependências calculadas',{exact:true}).click();
 await c.getByRole('button',{name:'Consultar diagnóstico do corpus'}).click();
 const diagnostic=page.getByRole('region',{name:'Diagnóstico compartilhado fictício'});
 const p=diagnostic.getByRole('region',{name:'Plano de revisão fictício'});
 await expect(p).toHaveAttribute('data-snapshot-id',(await diagnostic.getAttribute('data-snapshot-id'))!);
 await p.getByText('Preparar revisão do diagnóstico',{exact:true}).click();
 await expect(p.getByRole('status')).toHaveText('0 de 6 itens conferidos nesta simulação');
 for(const checkbox of await p.getByRole('checkbox').all())await checkbox.check();
 await expect(p.getByRole('status')).toHaveText('6 de 6 itens conferidos nesta simulação');
 await expect(p.getByRole('button',{name:'Executar alterações (bloqueado)'})).toBeDisabled();
 await expect(p).toHaveAttribute('data-operations-enabled','false');
 await p.getByRole('button',{name:'Reiniciar revisão'}).click();
 await expect(p.getByRole('status')).toHaveText('0 de 6 itens conferidos nesta simulação');
});

test('workspace rehearsal shows distinct derivative and permits only discarding the preview',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const c=page.getByRole('region',{name:'Corpus OMSI de dependências'});
 await c.getByText('Consultar dependências calculadas',{exact:true}).click();
 await c.getByRole('button',{name:'Consultar diagnóstico do corpus'}).click();
 const d=page.getByRole('region',{name:'Diagnóstico compartilhado fictício'});
 const w=d.getByRole('region',{name:'Workspace descartável fictício'});
 await expect(w).toHaveAttribute('data-source-snapshot',(await d.getAttribute('data-snapshot-id'))!);
 await w.getByRole('button',{name:'Abrir ensaio de cópia de trabalho'}).click();
 await expect(w.getByRole('status')).toHaveText('Cópia fictícia reanalisada · origem preservada');
 const digests=await w.locator('code').allTextContents();expect(digests).toHaveLength(2);expect(digests[0]).not.toBe(digests[1]);
 await expect(w.getByText('1 arquivo alterado · 0 adicionados · 0 removidos')).toBeVisible();
 await expect(w.getByRole('button',{name:'Aplicar no jogo (bloqueado)'})).toBeDisabled();
 await w.getByRole('button',{name:'Descartar visualização da cópia'}).click();
 await expect(w.getByTestId('fixture-workspace-result')).toHaveCount(0);
 await expect(w.getByRole('button',{name:'Abrir ensaio de cópia de trabalho'})).toBeEnabled();
});

test('studio resource inspector filters parsed and unreadable assets without authorizing edits',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Negresco Studio recursos fictícios'});
 await s.getByText('Explorar recursos inspecionados',{exact:true}).click();
 await expect(s.getByRole('status')).toHaveText('5 recursos nesta seleção');
 await s.getByRole('combobox',{name:'Tipo de recurso'}).selectOption('audio');
 await expect(s.getByRole('status')).toHaveText('2 recursos nesta seleção');
 await expect(s.getByRole('article',{name:'Sound/engine.wav'}).getByText('44100 Hz',{exact:true})).toBeVisible();
 await expect(s.getByRole('article',{name:'Sound/broken.wav'}).getByText('Métricas indisponíveis.',{exact:false})).toBeVisible();
 await s.getByRole('combobox',{name:'Tipo de recurso'}).selectOption('texture');
 await expect(s.getByRole('article',{name:'Texture/body.dds'}).getByText('4 × 4 px',{exact:true})).toBeVisible();
 await expect(s.getByText('136 bytes repetidos.',{exact:false})).toBeVisible();
 await s.getByRole('combobox',{name:'Tipo de recurso'}).selectOption('model');
 await expect(s.getByRole('status')).toHaveText('1 recursos nesta seleção');
 await expect(s.getByRole('article',{name:'Model/body.o3d'}).getByText('38 bytes',{exact:true})).toBeVisible();
 await expect(s.getByRole('button',{name:'Editar recurso real (bloqueado)'})).toBeDisabled();
});

test('texture editor previews independently calculated BMP pixels without enabling save',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Editor de textura fictícia'});
 await s.getByText('Comparar textura original e derivada',{exact:true}).click();
 const original=s.getByRole('img',{name:'Pixels da textura original'}),derived=s.getByRole('img',{name:'Pixels da textura derivada'});
 await expect(original.locator('rect')).toHaveCount(28);await expect(derived.locator('rect')).toHaveCount(28);
 await expect(derived.locator('rect').nth(7)).toHaveAttribute('fill','#646464');
 const first=await s.getByTestId('texture-derived-digest').innerText();
 await s.getByRole('combobox',{name:'Transformação de textura'}).selectOption('flip-horizontal');
 await expect(derived.locator('rect').nth(7)).toHaveAttribute('fill','#1e9b69');
 await expect(original.locator('rect').nth(7)).toHaveAttribute('fill','#d23728');
 await expect(s.getByTestId('texture-derived-digest')).not.toHaveText(first);
 await expect(s.getByRole('button',{name:'Salvar textura no jogo (bloqueado)'})).toBeDisabled();
});

test('sound editor compares PCM16 amplitude and limits peak without enabling save',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Editor de áudio fictício'});
 await s.getByText('Comparar áudio original e derivado',{exact:true}).click();
 await expect(s.getByTestId('sound-derived-peak')).toHaveText('12000');
 await s.getByRole('combobox',{name:'Transformação de áudio'}).selectOption('gain-double');
 await expect(s.getByTestId('sound-derived-peak')).toHaveText('32767');
 await expect(s.getByText('Ganho reduzido para evitar saturação.',{exact:false})).toBeVisible();
 await s.getByRole('combobox',{name:'Transformação de áudio'}).selectOption('normalize');
 await expect(s.getByTestId('sound-derived-peak')).toHaveText('29490');
 const wave=s.getByRole('img',{name:'Forma de onda derivada'}).locator('polyline');
 const original=await wave.getAttribute('points');
 await s.getByRole('combobox',{name:'Canal exibido'}).selectOption('1');
 await expect(wave).not.toHaveAttribute('points',original!);
 await expect(s.getByRole('button',{name:'Salvar áudio no jogo (bloqueado)'})).toBeDisabled();
});

test('professional DSP rack shows ordered calculated effects and keeps export blocked',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const rack=page.getByRole('region',{name:'Rack DSP profissional fictício'});
 await rack.getByText('Explorar rack DSP e cadeia de efeitos',{exact:true}).click();
 await expect(rack.getByRole('status')).toHaveText('4 efeitos na cadeia');
 await expect(rack.getByText('EQ paramétrico',{exact:true})).toBeVisible();
 const digest=await rack.getByTestId('dsp-derived-digest').innerText();
 await rack.getByRole('combobox',{name:'Preset DSP'}).selectOption('lowpass');
 await expect(rack.getByRole('status')).toHaveText('1 efeitos na cadeia');
 await expect(rack.getByTestId('dsp-derived-digest')).not.toHaveText(digest);
 await expect(rack.getByRole('button',{name:'Exportar para o jogo (bloqueado)'})).toBeDisabled();
});

test('interactive DSP controls recalculate linear response and actual sample meters',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Controles DSP interativos fictícios'});
 await s.getByText('Ajustar efeitos e resposta de frequência',{exact:true}).click();
 const curve=s.getByTestId('live-dsp-response'),before=await curve.getAttribute('points');
 const rms=s.getByTestId('live-dsp-rms'),old=await rms.innerText();
 await s.getByRole('slider',{name:'Ganho EQ',exact:true}).fill('-12');
 await expect(curve).not.toHaveAttribute('points',before!);
 await expect(rms).not.toHaveText(old);
 await s.getByRole('checkbox',{name:'Bypass de efeitos',exact:false}).check();
 await expect(s.getByRole('slider',{name:'Ganho EQ',exact:true})).toBeDisabled();
 await s.getByRole('button',{name:'Restaurar parâmetros DSP'}).click();
 await expect(curve).toHaveAttribute('points',before!);
 await expect(rms).toHaveText(old);
 await expect(s.getByRole('button',{name:'Exportar edição interativa (bloqueado)'})).toBeDisabled();
});

test('spectral analyzer follows live DSP and switches FFT resolution and channel',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const live=page.getByRole('region',{name:'Controles DSP interativos fictícios'});
 await live.getByText('Ajustar efeitos e resposta de frequência',{exact:true}).click();
 const s=live.getByRole('region',{name:'Analisador espectral fictício'});
 await s.getByText('Analisar frequências e espectrograma',{exact:true}).click();
 await expect(s.getByTestId('spectral-resolution')).toHaveText('43.07 Hz por bin · 7 janelas');
 await expect(s.getByRole('img',{name:'Espectrograma calculado'}).locator('rect')).toHaveCount(336);
 const a=s.getByTestId('spectral-original'),d=s.getByTestId('spectral-derived');
 const original=await a.getAttribute('points'),derived=await d.getAttribute('points');
 await live.getByRole('slider',{name:'Ganho EQ',exact:true}).fill('-12');
 await expect(a).toHaveAttribute('points',original!);await expect(d).not.toHaveAttribute('points',derived!);
 await s.getByRole('combobox',{name:'Resolução FFT'}).selectOption('2048');
 await expect(s.getByTestId('spectral-resolution')).toHaveText('21.53 Hz por bin · 3 janelas');
 await expect(s.getByRole('img',{name:'Espectrograma calculado'}).locator('rect')).toHaveCount(144);
 await s.getByRole('combobox',{name:'Fonte do espectrograma'}).selectOption('original');
 const peak=await s.getByTestId('spectral-dominant').innerText();
 const left=await a.getAttribute('points');
 await s.getByRole('combobox',{name:'Canal espectral'}).selectOption('1');
 await expect(a).not.toHaveAttribute('points',left!);
 await expect(s.getByTestId('spectral-dominant')).not.toHaveText(peak);
 await expect(s).toHaveAttribute('data-operations-enabled','false');
});

test('restoration laboratory compares reference SNR and restores exact bypass',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Laboratório de restauração sonora'});
 await s.getByText('Comparar restauração com referência limpa',{exact:true}).click();
 await expect(s.getByTestId('restoration-clicks')).toHaveText('3 impulsos interpolados · 3 janelas de perfil utilizadas');
 const treated=await s.getByTestId('restoration-snr').innerText();
 await s.getByRole('button',{name:'Comparar sem tratamento'}).click();
 await expect(s.getByTestId('restoration-improvement')).toHaveText('Variação de SNR: 0.00 dB');
 await expect(s.getByTestId('restoration-clicks')).toHaveText('0 impulsos interpolados · 0 janelas de perfil utilizadas');
 await s.getByRole('button',{name:'Restaurar parâmetros de laboratório'}).click();
 await expect(s.getByTestId('restoration-snr')).toHaveText(treated);
 await expect(s.getByRole('button',{name:'Exportar áudio restaurado (bloqueado)'})).toBeDisabled();
});

test('multitrack mixer recalculates master and respects mute solo and reset',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Mixer multitrack fictício'});
 await s.getByText('Abrir sessão multitrack',{exact:true}).click();
 await expect(s.getByRole('status')).toHaveText('3 faixas ativas');
 const before=await s.getByTestId('mix-rms').innerText();
 await s.getByRole('checkbox',{name:'Solo turbo'}).check();
 await expect(s.getByRole('status')).toHaveText('1 faixas ativas');
 await s.getByRole('checkbox',{name:'Mute turbo'}).check();
 await expect(s.getByTestId('mix-peak')).toHaveText('Pico master: −∞ dBFS');
 await s.getByRole('button',{name:'Restaurar sessão multitrack'}).click();
 await expect(s.getByTestId('mix-rms')).toHaveText(before);
 await s.getByRole('slider',{name:'Ganho engine'}).fill('-60');
 await expect(s.getByTestId('mix-rms')).not.toHaveText(before);
 await expect(s.getByRole('button',{name:'Exportar mixagem (bloqueado)'})).toBeDisabled();
});

test('loop editor recalculates crossfade period and playback rate without enabling export',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Editor de loops fictício'});
 await s.getByText('Editar loop e velocidade',{exact:true}).click();
 await expect(s.getByTestId('loop-period')).toHaveText('3840 quadros no ciclo · 3840 quadros processados');
 await s.getByRole('slider',{name:'Velocidade do loop'}).fill('2');
 await expect(s.getByTestId('loop-period')).toHaveText('3840 quadros no ciclo · 1920 quadros processados');
 await s.getByRole('slider',{name:'Crossfade do loop'}).fill('0');
 await expect(s.getByTestId('loop-period')).toHaveText('4096 quadros no ciclo · 2048 quadros processados');
 await s.getByRole('button',{name:'Restaurar loop de laboratório'}).click();
 await expect(s.getByTestId('loop-period')).toHaveText('3840 quadros no ciclo · 3840 quadros processados');
 await expect(s.getByRole('button',{name:'Exportar loop (bloqueado)'})).toBeDisabled();
});

test('independent time pitch editor compares duration and measured spectral peak',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Editor independente de tempo e tom fictício'});
 await s.getByText('Ajustar duração e tonalidade',{exact:true}).click();
 await expect(s.getByTestId('time-pitch-frames')).toHaveText('4096 quadros originais · 6144 quadros derivados');
 await expect(s.getByTestId('time-pitch-bin')).toHaveText('Bin dominante: 256 Hz → 256 Hz');
 await s.getByRole('combobox',{name:'Modo de processamento'}).selectOption('pitch');
 await s.getByRole('slider',{name:'Semitons'}).fill('12');
 await expect(s.getByTestId('time-pitch-frames')).toHaveText('4096 quadros originais · 4096 quadros derivados');
 await expect(s.getByTestId('time-pitch-bin')).toHaveText('Bin dominante: 256 Hz → 512 Hz');
 await s.getByRole('button',{name:'Restaurar identidade tempo e tom'}).click();
 await expect(s.getByTestId('time-pitch-bin')).toHaveText('Bin dominante: 256 Hz → 256 Hz');
 await expect(s.getByRole('button',{name:'Exportar tempo e tom (bloqueado)'})).toBeDisabled();
});

test('engine designer computes RPM load layer envelopes and keeps export blocked',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Designer de motor sintético'});
 await s.getByText('Simular camadas por rotação e carga',{exact:true}).click();
 await expect(s.getByTestId('engine-target')).toHaveText('1400 RPM · 70% de carga');
 await s.getByRole('slider',{name:'Carga do motor'}).fill('0');
 await expect(s.getByTestId('engine-layer-turbo')).toHaveText('Pico da faixa pré-master: 0.00%');
 await s.getByRole('slider',{name:'Carga do motor'}).fill('1');
 await expect(s.getByTestId('engine-layer-turbo')).not.toHaveText('Pico da faixa pré-master: 0.00%');
 const before=await s.getByTestId('engine-master').innerText();
 await s.getByRole('checkbox',{name:'Rampa desde marcha lenta e carga zero'}).check();
 await expect(s.getByTestId('engine-master')).not.toHaveText(before);
 await s.getByRole('button',{name:'Restaurar motor fictício'}).click();
 await expect(s.getByTestId('engine-target')).toHaveText('1400 RPM · 70% de carga');
 await expect(s.getByRole('button',{name:'Exportar motor para o jogo (bloqueado)'})).toBeDisabled();
});

test('vehicle environment renders scheduled events and changes listener perspective',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Ambiente sonoro de veículo fictício'});
 await s.getByText('Simular ambiente e eventos do veículo',{exact:true}).click();
 await expect(s.getByRole('status')).toHaveText('3 eventos na sessão');
 const near=await s.getByTestId('vehicle-rms').innerText();
 await s.getByRole('slider',{name:'Distância do ouvinte'}).fill('10');
 await expect(s.getByTestId('vehicle-perspective')).toHaveText('Exterior · ganho de distância 0.100×');
 await expect(s.getByTestId('vehicle-rms')).not.toHaveText(near);
 await s.getByRole('checkbox',{name:'Ar comprimido'}).uncheck();
 await expect(s.getByRole('status')).toHaveText('2 eventos na sessão');
 await s.getByRole('combobox',{name:'Perspectiva sonora'}).selectOption('interior');
 await expect(s.getByRole('slider',{name:'Distância do ouvinte'})).toBeDisabled();
 await expect(s.getByTestId('vehicle-perspective')).toHaveText('Interior · filtro 700 Hz · ganho −6 dB');
 await expect(s.getByRole('button',{name:'Exportar ambiente (bloqueado)'})).toBeDisabled();
});

test('spatial laboratory recalculates radial Doppler and reflection energy',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Laboratório de áudio espacial fictício'});
 await s.getByText('Simular propagação e reflexões',{exact:true}).click();
 await expect(s.getByTestId('spatial-target')).toHaveText('Frequência prevista: 527.38 Hz');
 await s.getByRole('slider',{name:'Velocidade radial'}).fill('0');
 await expect(s.getByTestId('spatial-target')).toHaveText('Frequência prevista: 512.00 Hz');
 await s.getByRole('slider',{name:'Intensidade das reflexões'}).fill('0');
 await expect(s.getByTestId('spatial-wet')).toHaveText('RMS das reflexões: 0.000000');
 await s.getByRole('button',{name:'Restaurar parâmetros espaciais'}).click();
 await expect(s.getByTestId('spatial-wet')).not.toHaveText('RMS das reflexões: 0.000000');
 await expect(s.getByRole('button',{name:'Exportar áudio espacial (bloqueado)'})).toBeDisabled();
});

test('OMSI configuration studio edits layer gain, conditions and draft independently',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Editor de configuração OMSI fictício'});
 await s.getByText('Editar configuração sonora de demonstração',{exact:true}).click();
 await expect(s.getByTestId('omsi-config-rate')).toHaveText('Taxa prevista: 44100 Hz');
 await s.getByRole('slider',{name:'Referência de pitch OMSI'}).fill('600');
 await expect(s.getByTestId('omsi-config-rate')).toHaveText('Taxa prevista: 88200 Hz');
 await s.getByRole('slider',{name:'Volume da camada OMSI'}).fill('0');
 await expect(s.getByTestId('omsi-config-gain')).toHaveText('Ganho paramétrico: 0.000×');
 await s.getByRole('slider',{name:'Condição RPM mínimo OMSI'}).fill('1500');
 await expect(s.getByRole('status')).toHaveText('Condição: não atendida');
 await s.getByRole('combobox',{name:'Camada sonora OMSI'}).selectOption('high');
 await expect(s.getByTestId('omsi-config-rate')).toHaveText('Taxa prevista: 44100 Hz');
 await s.getByText('Inspecionar configuração gerada',{exact:true}).click();
 await expect(s.getByTestId('omsi-config-text')).toContainText('[conditionSingle]');
 await s.getByRole('button',{name:'Restaurar configuração OMSI'}).click();
 await expect(s.getByRole('status')).toHaveText('Condição: atendida');
 await expect(s.getByRole('button',{name:'Exportar configuração OMSI (bloqueado)'})).toBeDisabled();
});

test('local sound workspace imports explicitly selected PCM WAV and processes a real file input',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});
 await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(52);b.write('RIFF');b.writeUInt32LE(44,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(8,40);[1000,-1000,2000,-2000].forEach((v,i)=>b.writeInt16LE(v,44+i*2));
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await expect(s.getByTestId('local-wav-info')).toHaveText('motor.wav · 48000 Hz · 1 canal(is) · 4 quadros');
 await s.getByRole('slider',{name:'Ganho do WAV local'}).fill('6');
 await s.getByRole('button',{name:'Processar trecho WAV'}).click();
 await expect(s.getByTestId('local-wav-result')).toContainText('Pico processado: 0.1218');
 await expect(s.getByRole('button',{name:'Ouvir processado'})).toBeEnabled();
 await expect(s.getByRole('button',{name:'Salvar no jogo (bloqueado)'})).toBeDisabled();
 await s.getByRole('button',{name:'Fechar arquivo WAV'}).click();
 await expect(s.getByTestId('local-wav-info')).toHaveCount(0);
});

test('local sound workspace exports complete PCM WAV derivative without touching selected source',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});
 await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(44+2*40000);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(80000,40);b.writeInt16LE(2000,44);
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await expect(s.getByTestId('local-wav-info')).toContainText('40000 quadros');
 await s.getByRole('slider',{name:'Ganho do WAV local'}).fill('6');
 await s.getByRole('button',{name:'Processar WAV completo'}).click();
 await expect(s.getByTestId('local-whole-result')).toContainText('40000 quadros · 80044 bytes');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar cópia WAV'}).click();const download=await pending;
 expect(download.suggestedFilename()).toBe('negresco-motor-processado.wav');
 const stream=await download.createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);
 expect(out.length).toBe(b.length);expect(out.readInt16LE(44)).toBe(3991);expect(b.readInt16LE(44)).toBe(2000);
 await s.getByRole('slider',{name:'Ganho do WAV local'}).fill('0');await expect(s.getByRole('button',{name:'Baixar cópia WAV'})).toBeDisabled();
});

test('local sound workspace displays actual waveform and selects frame aligned ranges',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});
 await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(44+80000);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(80000,40);b.writeInt16LE(20000,44);
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await expect(s.getByRole('img',{name:'Forma de onda do WAV local'})).toBeVisible();
 await expect(s.getByTestId('local-selection')).toContainText('0–32768 quadros');
 await s.getByRole('button',{name:'Selecionar WAV inteiro'}).click();
 await expect(s.getByTestId('local-selection')).toContainText('0–40000 quadros');
 await s.getByRole('slider',{name:'Início do trecho WAV'}).fill('1000');
 await s.getByRole('slider',{name:'Fim do trecho WAV'}).fill('2000');
 await expect(s.getByTestId('local-selection')).toContainText('1000–2000 quadros');
 await s.getByRole('combobox',{name:'Zoom do WAV local'}).selectOption('4');
 await s.getByRole('button',{name:'Processar trecho WAV'}).click();
 await expect(s.getByTestId('local-wav-result')).toContainText('Pico processado: 0.0000');
 await expect(s.getByRole('button',{name:'Pausar reprodução'})).toBeDisabled();
});

test('local sound workspace creates and auditions independent range edits without changing the original',async({page})=>{
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(52);b.write('RIFF');b.writeUInt32LE(44,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(8,40);[100,200,300,400].forEach((n,i)=>b.writeInt16LE(n,44+i*2));
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('slider',{name:'Início do trecho WAV'}).fill('1');await s.getByRole('slider',{name:'Fim do trecho WAV'}).fill('3');
 await s.getByRole('button',{name:'Gerar edição WAV'}).click();
 await expect(s.getByTestId('local-edit-result')).toContainText('2 quadros');
 await expect(s.getByRole('img',{name:'Forma de onda da edição WAV'})).toBeVisible();
 await expect(s.getByRole('button',{name:'Ouvir edição WAV'})).toBeEnabled();
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar edição WAV'}).click();const download=await pending;
 expect(download.suggestedFilename()).toBe('negresco-motor-editado.wav');
 const stream=await download.createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);
 expect(out.length).toBe(48);expect(out.readInt16LE(44)).toBe(200);expect(out.readInt16LE(46)).toBe(300);
 await expect(s.getByTestId('local-wav-info')).toContainText('4 quadros');
 await s.getByRole('button',{name:'Descartar edição'}).click();await expect(s.getByTestId('local-edit-result')).toHaveCount(0);
});

test('local full WAV effects rack applies enabled filters and invalidates stale derivative',async({page})=>{
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(44+2*48000);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(96000,40);for(let i=0;i<48000;i++)b.writeInt16LE(i%2?10000:-10000,44+i*2);
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('button',{name:'Processar WAV completo'}).click();await expect(s.getByTestId('local-whole-result')).toContainText('Pico 0.3052');
 await s.getByRole('checkbox',{name:'Ativar passa-baixas'}).check();await expect(s.getByRole('button',{name:'Baixar cópia WAV'})).toBeDisabled();
 await s.getByRole('slider',{name:'Frequência passa-baixas local'}).fill('1000');
 await s.getByRole('button',{name:'Processar WAV completo'}).click();
 await expect(s.getByTestId('local-whole-result')).not.toContainText('Pico 0.3052');await expect(s.getByRole('button',{name:'Baixar cópia WAV'})).toBeEnabled();
 await expect(s.getByRole('img',{name:'Resposta linear dos efeitos locais'})).toBeVisible();
});

test('local spectrum compares imported and processed WAV frequencies and measured levels',async({page})=>{
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(44+8192);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(8192,40);for(let i=0;i<4096;i++)b.writeInt16LE(Math.round(12000*Math.sin(2*Math.PI*32*i/1024)),44+i*2);
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('checkbox',{name:'Ativar análise espectral local'}).check();
 await expect(s.getByTestId('local-spectrum-original-dominant')).toHaveText('1500.00 Hz');
 await expect(s.getByRole('img',{name:'Espectrograma WAV local'})).toBeVisible();
 await s.getByRole('button',{name:'Processar WAV completo'}).click();
 await expect(s.getByTestId('local-spectrum-processed-dominant')).toHaveText('1500.00 Hz');
 await s.getByRole('slider',{name:'Ganho do WAV local'}).fill('-6');
 await expect(s.getByTestId('local-spectrum-processed-dominant')).toHaveCount(0);
 await s.getByRole('slider',{name:'Fim do trecho WAV'}).fill('100');await expect(s.getByText('Seleção curta demais para FFT de 1024 pontos.')).toBeVisible();
});

test('local multitrack mixes independent WAV files and exports a stereo derivative',async({page})=>{
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Abrir sessão multitrack',{exact:true}).click();
 function wav(values:number[]){const b=Buffer.alloc(44+values.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(values.length*2,40);values.forEach((x,i)=>b.writeInt16LE(x,44+i*2));return b;}
 await s.getByLabel('Adicionar trilhas WAV').setInputFiles([{name:'motor.wav',mimeType:'audio/wav',buffer:wav([1000,2000])},{name:'turbo.wav',mimeType:'audio/wav',buffer:wav([3000,4000])}]);
 await expect(s.getByTestId('local-mix-count')).toHaveText('2 trilha(s)');
 await s.getByRole('slider',{name:'Pan trilha 1'}).fill('-1');await s.getByRole('slider',{name:'Pan trilha 2'}).fill('1');await s.getByRole('spinbutton',{name:'Deslocamento trilha 2'}).fill('1');
 await s.getByRole('button',{name:'Gerar mixagem WAV'}).click();await expect(s.getByTestId('local-mix-result')).toContainText('3 quadros · 2 ativa(s)');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar mixagem WAV'}).click();const download=await pending;expect(download.suggestedFilename()).toBe('negresco-mixagem.wav');
 const stream=await download.createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(Array.from({length:6},(_,i)=>out.readInt16LE(44+2*i))).toEqual([1000,0,2000,3000,0,4000]);
 await s.getByRole('checkbox',{name:'Mute trilha 2'}).check();await expect(s.getByRole('button',{name:'Baixar mixagem WAV'})).toBeDisabled();
 await s.getByRole('button',{name:'Gerar mixagem WAV'}).click();await expect(s.getByTestId('local-mix-result')).toContainText('1 ativa(s)');
});

test('local WAV edit history accumulates changes and restores exact undo redo derivatives',async({page})=>{
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(52);b.write('RIFF');b.writeUInt32LE(44,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(8,40);[100,200,300,400].forEach((n,i)=>b.writeInt16LE(n,44+i*2));
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('slider',{name:'Início do trecho WAV'}).fill('1');await s.getByRole('slider',{name:'Fim do trecho WAV'}).fill('3');await s.getByRole('button',{name:'Gerar edição WAV'}).click();
 await s.getByRole('combobox',{name:'Operação de edição WAV'}).selectOption('reverse');await s.getByRole('button',{name:'Gerar edição WAV'}).click();
 await expect(s.getByTestId('local-edit-history')).toContainText('2/2 operações');
 await s.getByRole('button',{name:'Desfazer edição'}).click();await expect(s.getByTestId('local-edit-result')).toContainText('trim');
 await s.getByRole('button',{name:'Refazer edição'}).click();await expect(s.getByTestId('local-edit-result')).toContainText('reverse');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar edição WAV'}).click();const download=await pending;const stream=await download.createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect([out.readInt16LE(44),out.readInt16LE(46)]).toEqual([300,200]);
 await s.getByRole('button',{name:'Desfazer edição'}).click();await s.getByRole('button',{name:'Desfazer edição'}).click();await expect(s.getByTestId('local-edit-result')).toHaveCount(0);await expect(s.getByTestId('local-wav-info')).toContainText('4 quadros');await expect(s.getByRole('button',{name:'Refazer edição'})).toBeEnabled();
});

test('dedicated Sound Studio preserves local edit and multitrack sessions across tool and app navigation',async({page})=>{
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Navegação principal'});
 await nav.getByRole('button',{name:'Sound Studio',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Sound Studio Pro',exact:true})).toBeVisible();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const b=Buffer.alloc(52);b.write('RIFF');b.writeUInt32LE(44,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(8,40);[100,200,300,400].forEach((n,i)=>b.writeInt16LE(n,44+i*2));
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'motor.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('button',{name:'Gerar edição WAV'}).click();await expect(s.getByTestId('local-edit-history')).toContainText('1/1 operações');
 await s.getByRole('button',{name:'Multitrack',exact:true}).click();await expect(s.getByLabel('Selecionar arquivo WAV',{exact:true})).toBeHidden();
 await s.getByText('Abrir sessão multitrack',{exact:true}).click();await s.getByLabel('Adicionar trilhas WAV').setInputFiles({name:'turbo.wav',mimeType:'audio/wav',buffer:b});await expect(s.getByTestId('local-mix-count')).toHaveText('1 trilha(s)');
 await nav.getByRole('button',{name:'Início',exact:true}).click();await expect(s).toBeHidden();
 await nav.getByRole('button',{name:'Sound Studio',exact:true}).click();await expect(s.getByTestId('local-mix-count')).toHaveText('1 trilha(s)');
 await s.getByRole('button',{name:'Editor e efeitos'}).click();await expect(s.getByTestId('local-edit-history')).toContainText('1/1 operações');
 await nav.getByRole('button',{name:'Minha biblioteca',exact:true}).click();await expect(s.getByTestId('local-wav-info')).toContainText('motor.wav');
 await expect(page.getByRole('button',{name:'Abrir Sound Studio',exact:true})).toBeVisible();await page.getByRole('button',{name:'Abrir Sound Studio',exact:true}).click();await expect(s.getByTestId('local-edit-history')).toContainText('1/1 operações');
});

test('local OMSI inspector reads selected CFG references without resolving paths or executing commands',async({page})=>{
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 const content='[loopsound]\nmotor\\low.wav\n44100\nengine_n\n1200\n0.8\n[sound]\n..\\outside.wav\n1\n[futureTag]\nopaque\n';
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles({name:'sound.cfg',mimeType:'text/plain',buffer:Buffer.from(content)});
 await expect(s.getByTestId('local-omsi-summary')).toHaveText('2 camada(s) · 3 diretiva(s) · 2 aviso(s)');
 await expect(s.getByRole('table',{name:'Camadas sonoras declaradas'})).toContainText('motor/low.wav');await expect(s.getByRole('table',{name:'Camadas sonoras declaradas'})).toContainText('Caminho não autorizado');
 await s.getByRole('button',{name:'Mostrar CFG original'}).click();await expect(s.getByLabel('Conteúdo original CFG')).toHaveValue(content);
 await expect(s.getByRole('button',{name:'Salvar no jogo (bloqueado)'})).toBeDisabled();
 await s.getByRole('button',{name:'Fechar configuração OMSI'}).click();await expect(s.getByTestId('local-omsi-summary')).toHaveCount(0);
});

test('local OMSI dependency resolver verifies selected folder CFG identity and matched WAV bytes',async({page},testInfo)=>{
 const folder=testInfo.outputPath('sound');await mkdir(join(folder,'motor'),{recursive:true});
 const content='[sound]\nmotor\\low.wav\n1\n[sound]\nTurbo.wav\n1\n[sound]\nmissing.wav\n1\n';
 const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);
 await writeFile(join(folder,'sound.cfg'),content);await writeFile(join(folder,'motor','low.wav'),b);await writeFile(join(folder,'turbo.wav'),b);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles(join(folder,'sound.cfg'));
 await s.getByLabel('Selecionar pasta sonora OMSI',{exact:true}).setInputFiles(folder);
 await expect(s.getByTestId('local-omsi-dependencies-summary')).toHaveText('1/3 referências WAV verificadas · 3 arquivos selecionados');
 const table=s.getByRole('table',{name:'Dependências WAV selecionadas'});await expect(table).toContainText('WAV PCM16 verificado');await expect(table).toContainText('Diferença de maiúsculas');await expect(table).toContainText('Ausente na seleção');
 await s.getByRole('button',{name:'Limpar verificação WAV'}).click();await expect(s.getByTestId('local-omsi-dependencies-summary')).toHaveCount(0);
});

test('local OMSI RPM designer evaluates verified loop layers and blocks conditional audition',async({page},testInfo)=>{
 const folder=testInfo.outputPath('sound-rpm');await mkdir(folder,{recursive:true});
 const content='[loopsound]\nlow.wav\n48000\nrpm\n1200\n1\n[volcurve]\nrpm\n[pnt]\n600\n1\n[pnt]\n1800\n0\n[loopsound]\nhigh.wav\n48000\nrpm\n1200\n1\n[trigger]\nstart\n';
 const b=Buffer.alloc(52);b.write('RIFF');b.writeUInt32LE(44,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(8,40);
 await writeFile(join(folder,'sound.cfg'),content);await writeFile(join(folder,'low.wav'),b);await writeFile(join(folder,'high.wav'),b);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles(join(folder,'sound.cfg'));await s.getByLabel('Selecionar pasta sonora OMSI',{exact:true}).setInputFiles(folder);
 await s.getByRole('checkbox',{name:'Selecionar camada RPM linha 1',exact:true}).check();await expect(s.getByTestId('rpm-layer-1')).toHaveText('1.000× · ganho 0.500');
 await expect(s.getByRole('checkbox',{name:'Selecionar camada RPM linha 15',exact:true})).toBeDisabled();
 await s.getByRole('slider',{name:'Rotação simulada OMSI'}).fill('1800');await expect(s.getByTestId('rpm-layer-1')).toHaveText('1.500× · ganho 0.000');
 await s.getByRole('button',{name:'Preparar WAVs para prévia RPM'}).click();await expect(s.getByTestId('local-rpm-prepared')).toHaveText('1 camada(s) preparada(s)');await expect(s.getByRole('button',{name:'Ouvir motor por RPM'})).toBeEnabled();await expect(s.getByRole('button',{name:'Analisar transições RPM'})).toBeDisabled();
});

test('local OMSI configuration editor drafts numeric layer changes and preserves opaque original text',async({page})=>{
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 const content='[loopsound]\nlow.wav\n48000\nrpm\n1200\n1\n[conditionSingle]\nrpm\n600\n5\n[unknown]\nopaque\n';
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles({name:'sound.cfg',mimeType:'text/plain',buffer:Buffer.from(content)});
 await s.getByText('Editar volume, pitch e condições',{exact:true}).click();
 await s.getByLabel('Parâmetro CFG linha 6',{exact:true}).fill('0.5');await s.getByLabel('Parâmetro CFG linha 5',{exact:true}).fill('1500');await s.getByLabel('Parâmetro CFG linha 9',{exact:true}).fill('800');
 await s.getByRole('button',{name:'Gerar rascunho CFG'}).click();await expect(s.getByTestId('local-omsi-draft-summary')).toContainText('3 alteração(ões)');
 await expect(s.getByLabel('Rascunho CFG OMSI')).toHaveValue(content.replace('1200\n1','1500\n0.5').replace('600\n5','800\n5'));
 await s.getByRole('button',{name:'Mostrar CFG original'}).click();await expect(s.getByLabel('Conteúdo original CFG')).toHaveValue(content);
 await s.getByLabel('Parâmetro CFG linha 10',{exact:true}).fill('9');await s.getByRole('button',{name:'Gerar rascunho CFG'}).click();await expect(s.getByTestId('local-omsi-draft-summary')).toHaveCount(0);
 await expect(s.getByRole('button',{name:'Salvar no jogo (bloqueado)'})).toBeDisabled();
});

test('local OMSI event bench evaluates manual trigger conditions and prepares verified one shot WAVs',async({page},testInfo)=>{
 const folder=testInfo.outputPath('sound-event');await mkdir(folder,{recursive:true});
 const content='[sound]\ndoor.wav\n1\n[trigger]\ndoor_open\n[conditionBool]\npower\n1\n';
 const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);
 await writeFile(join(folder,'sound.cfg'),content);await writeFile(join(folder,'door.wav'),b);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles(join(folder,'sound.cfg'));await s.getByLabel('Selecionar pasta sonora OMSI',{exact:true}).setInputFiles(folder);
 await s.getByText('Testar eventos do veículo',{exact:true}).click();await expect(s.getByRole('table',{name:'Diagnóstico de eventos OMSI'})).toContainText('Condição não resolvida');
 await s.getByLabel('Variável evento power',{exact:true}).fill('0');await expect(s.getByRole('button',{name:'Preparar evento WAV'})).toBeDisabled();
 await s.getByLabel('Variável evento power',{exact:true}).fill('1');await s.getByRole('button',{name:'Preparar evento WAV'}).click();await expect(s.getByTestId('local-event-prepared')).toHaveText('1 WAV(s) preparado(s)');
 await expect(s.getByRole('button',{name:'Disparar evento sonoro'})).toBeEnabled();await s.getByLabel('Variável evento power',{exact:true}).fill('0');await expect(s.getByRole('button',{name:'Disparar evento sonoro'})).toBeDisabled();
});

test('local OMSI export preserves legacy bytes and downloads independent verified candidate and backup',async({page})=>{
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 const source=Buffer.concat([Buffer.from('[sound]\r\n'),Buffer.from([233]),Buffer.from('.wav\r\n1\r\n')]);
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles({name:'sound.cfg',mimeType:'application/octet-stream',buffer:source});
 await s.getByText('Editar volume, pitch e condições',{exact:true}).click();await s.getByLabel('Parâmetro CFG linha 3',{exact:true}).fill('0.5');await s.getByRole('button',{name:'Gerar rascunho CFG'}).click();
 await s.getByRole('button',{name:'Preparar pacote CFG verificado'}).click();await expect(s.getByTestId('local-omsi-export-summary')).toContainText('1 alteração(ões)');
 await expect(s.getByRole('button',{name:'Baixar CFG candidato'})).toBeDisabled();
 const backupPromise=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar backup CFG original'}).click();const backup=await backupPromise;expect(backup.suggestedFilename()).toBe('negresco-sound-original-backup.cfg');const read=async(d:typeof backup)=>{const stream=await d.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));return Buffer.concat(chunks);};expect(await read(backup)).toEqual(source);
 await expect(s.getByRole('checkbox',{name:'Conferi a cópia de segurança e autorizo baixar somente o CFG candidato'})).toBeDisabled();
 const wrong=Buffer.from(source);wrong[wrong.length-3]=50;
 await s.getByLabel('Verificar backup CFG',{exact:true}).setInputFiles({name:'backup.cfg',mimeType:'application/octet-stream',buffer:wrong});
 await expect(s.getByText('Backup diferente do original.',{exact:true})).toBeVisible();await expect(s.getByRole('button',{name:'Baixar CFG candidato'})).toBeDisabled();
 await s.getByLabel('Verificar backup CFG',{exact:true}).setInputFiles({name:'backup.cfg',mimeType:'application/octet-stream',buffer:source});await expect(s.getByText('Backup confere com o SHA-256 do original.',{exact:true})).toBeVisible();
 await s.getByRole('checkbox',{name:'Conferi a cópia de segurança e autorizo baixar somente o CFG candidato'}).check();
 const candidatePromise=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar CFG candidato'}).click();const candidate=await candidatePromise;expect(candidate.suggestedFilename()).toBe('negresco-sound-edited.cfg');expect(await read(candidate)).toEqual(Buffer.concat([Buffer.from('[sound]\r\n'),Buffer.from([233]),Buffer.from('.wav\r\n0.5\r\n')]));
 await expect(s.getByRole('button',{name:'Salvar no jogo (bloqueado)'})).toBeDisabled();
});

test('local vehicle audio inventory scans explicitly selected WAVs and filters files outside the selected CFG',async({page},testInfo)=>{
 const folder=testInfo.outputPath('vehicle-audio-inventory');await mkdir(folder,{recursive:true});
 const content='[sound]\\nengine.wav\\n1\\n'.replaceAll('\\n','\n');
 const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);
 await writeFile(join(folder,'sound.cfg'),content);await writeFile(join(folder,'engine.wav'),b);await writeFile(join(folder,'compressor.wav'),b);await writeFile(join(folder,'broken.wav'),'invalid');
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles(join(folder,'sound.cfg'));await s.getByLabel('Selecionar pasta sonora OMSI',{exact:true}).setInputFiles(folder);
 await expect(s.getByTestId('local-vehicle-inventory-summary')).toHaveCount(0);await s.getByRole('button',{name:'Inventariar WAVs da pasta'}).click();
 await expect(s.getByTestId('local-vehicle-inventory-summary')).toHaveText('2/3 WAVs verificados · 2 não referenciados neste CFG');
 const table=s.getByRole('table',{name:'Inventário WAV do veículo'});await expect(table).toContainText('engine.wav');await s.getByLabel('Filtro do inventário').selectOption('unreferenced');await expect(table).not.toContainText('engine.wav');await expect(table).toContainText('compressor.wav');
 await s.getByLabel('Filtro do inventário').selectOption('issues');await expect(table).toContainText('broken.wav');await expect(table).not.toContainText('compressor.wav');
 await s.getByLabel('Filtro do inventário').selectOption('quality');await expect(table).toContainText('engine.wav');await expect(table).not.toContainText('broken.wav');
 const row=table.getByRole('row').filter({hasText:'engine.wav'});await row.getByText('Revisar sinal',{exact:true}).click();await expect(row).toContainText('Silêncio digital');await expect(row).toContainText('RMS −∞ dBFS');
 await s.getByLabel('Sistema sonoro sugerido').selectOption('compressor');await expect(table).toContainText('compressor.wav');await expect(table).not.toContainText('engine.wav');const comp=table.getByRole('row').filter({hasText:'compressor.wav'});await comp.getByText('Compressor',{exact:true}).click();await expect(comp).toContainText('Nome/caminho WAV');await expect(comp).toContainText('Áudio curto demais para FFT');
 await s.getByRole('button',{name:'Limpar verificação WAV'}).click();await expect(s.getByTestId('local-vehicle-inventory-summary')).toHaveCount(0);
});

test('local advanced WAV loop searches bounded points and exports independent circular crossfade',async({page})=>{
 const b=Buffer.alloc(44+4800*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(9600,40);
 for(let i=0;i<4800;i++)b.writeInt16LE(Math.round(10000*Math.sin(i*Math.PI/48)),44+i*2);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'engine.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('button',{name:'Buscar pontos de loop'}).click();await expect(s.getByTestId('local-loop-candidate')).toContainText('candidatos');
 await s.getByRole('button',{name:'Gerar loop WAV'}).click();await expect(s.getByTestId('local-loop-result')).toContainText('salto de emenda');
 const dl=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar loop WAV'}).click();const download=await dl;expect(download.suggestedFilename()).toBe('negresco-engine-loop.wav');
 const stream=await download.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(out.readUInt32LE(24)).toBe(48000);expect(out.length).toBeLessThan(b.length);
 await s.getByLabel('Crossfade do loop em ms').fill('25');await expect(s.getByTestId('local-loop-result')).toHaveCount(0);await expect(s.getByRole('button',{name:'Baixar loop WAV'})).toBeDisabled();
});

test('local RPM transition analyzer measures prepared layers and enables attenuation-only audition',async({page},testInfo)=>{
 const folder=testInfo.outputPath('rpm-transition');await mkdir(folder,{recursive:true});
 const content='[loopsound]\nlow.wav\n48000\nrpm\n1200\n1\n[loopsound]\nhigh.wav\n48000\nrpm\n1800\n1\n';
 function wave(amp:number){const n=2048,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(amp*Math.sin(2*Math.PI*i/64)),44+2*i);return b;}
 await writeFile(join(folder,'sound.cfg'),content);await writeFile(join(folder,'low.wav'),wave(16000));await writeFile(join(folder,'high.wav'),wave(8000));
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByText('Inspecionar sound.cfg real',{exact:true}).click();
 await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles(join(folder,'sound.cfg'));await s.getByLabel('Selecionar pasta sonora OMSI',{exact:true}).setInputFiles(folder);
 await s.getByRole('checkbox',{name:'Selecionar camada RPM linha 1',exact:true}).check();await s.getByRole('checkbox',{name:'Selecionar camada RPM linha 7',exact:true}).check();await s.getByRole('button',{name:'Preparar WAVs para prévia RPM'}).click();await expect(s.getByTestId('local-rpm-prepared')).toHaveText('2 camada(s) preparada(s)');
 await s.getByRole('button',{name:'Analisar transições RPM'}).click();await expect(s.getByTestId('local-rpm-transition-summary')).toContainText('2 camadas · 101 pontos de RPM');
 const table=s.getByRole('table',{name:'Diagnóstico de intensidade RPM'});await expect(table.getByRole('row').filter({hasText:'low.wav'})).toContainText('-6.0 dB');await s.getByRole('checkbox',{name:'Aplicar atenuação de equilíbrio somente na audição'}).check();await expect(s.getByRole('checkbox',{name:'Aplicar atenuação de equilíbrio somente na audição'})).toBeChecked();
 await s.getByRole('button',{name:'Gerar curvas RPM candidatas'}).click();await expect(s.getByTestId('local-rpm-curve-summary')).toContainText('2 curvas · 1 transição(ões)');await expect(s.getByLabel('Curva candidata CFG linha 1')).toHaveValue(/\[volcurve\]/);await s.getByRole('checkbox',{name:'Usar curvas candidatas somente na audição'}).check();await s.getByLabel('Sobreposição de curvas RPM').fill('80');await expect(s.getByTestId('local-rpm-curve-summary')).toHaveCount(0);
 await s.getByRole('checkbox',{name:'Selecionar camada RPM linha 7',exact:true}).uncheck();await expect(s.getByTestId('local-rpm-transition-summary')).toHaveCount(0);
});

test('local WAV spectral restoration captures explicit noise profile and exports separate treated range',async({page})=>{
 const n=8192,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(2*Math.PI*i/16)+(i<2048?0:10000*Math.sin(2*Math.PI*i/64))),44+i*2);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'engine.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('slider',{name:'Fim do trecho WAV'}).fill('2048');await s.getByRole('button',{name:'Capturar perfil de ruído'}).click();await expect(s.getByTestId('local-noise-profile')).toContainText('0–2048 quadros');await expect(s.getByRole('button',{name:'Restaurar trecho WAV'})).toBeDisabled();
 await s.getByRole('slider',{name:'Início do trecho WAV'}).fill('2048');await s.getByRole('slider',{name:'Fim do trecho WAV'}).fill('8192');await s.getByRole('button',{name:'Restaurar trecho WAV'}).click();await expect(s.getByTestId('local-restoration-result')).toContainText('6144 quadros');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar trecho restaurado'}).click();const dl=await pending;expect(dl.suggestedFilename()).toBe('negresco-engine-restaurado.wav');const stream=await dl.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(out.length).toBe(44+6144*2);expect(out.readUInt32LE(24)).toBe(48000);expect(out.subarray(44)).not.toEqual(b.subarray(44+2048*2));
 await s.getByRole('slider',{name:'Intensidade da redução de ruído'}).fill('0.5');await expect(s.getByTestId('local-restoration-result')).toHaveCount(0);
});

test('local WAV repair treats isolated impulses and exports independent bounded selection',async({page})=>{
 const n=64,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);b.writeInt16LE(24000,44+32*2);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'engine.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('button',{name:'Analisar e reparar trecho WAV'}).click();await expect(s.getByTestId('local-repair-summary')).toHaveText('64 quadros · 1 impulso(s) tratado(s) · 0 platô(s) reconstruído(s)');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar trecho reparado'}).click();const dl=await pending;expect(dl.suggestedFilename()).toBe('negresco-engine-reparado.wav');const stream=await dl.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(out.length).toBe(b.length);expect(out.readInt16LE(44+32*2)).toBe(0);
 await s.getByRole('checkbox',{name:'Tratar impulsos isolados'}).uncheck();await expect(s.getByTestId('local-repair-summary')).toHaveCount(0);
});

test('local adaptive EQ suggests sampled peaks and applies only explicitly selected cuts',async({page})=>{
 const n=8192,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(12000*Math.sin(2*Math.PI*i/64)),44+i*2);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'engine.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('button',{name:'Analisar frequências para EQ'}).click();await expect(s.getByRole('table',{name:'Sugestões de equalização adaptativa'})).toContainText('750.0 Hz');await expect(s.getByRole('button',{name:'Gerar trecho equalizado'})).toBeDisabled();
 await s.getByRole('checkbox',{name:'Aplicar sugestão EQ 1',exact:true}).check();await s.getByRole('button',{name:'Gerar trecho equalizado'}).click();await expect(s.getByTestId('local-adaptive-eq-result')).toContainText('8192 quadros · 1 filtro(s)');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar trecho equalizado'}).click();const dl=await pending;expect(dl.suggestedFilename()).toBe('negresco-engine-eq.wav');const stream=await dl.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(out.length).toBe(b.length);expect(out.subarray(44)).not.toEqual(b.subarray(44));
 await s.getByRole('checkbox',{name:'Aplicar sugestão EQ 1',exact:true}).uncheck();await expect(s.getByTestId('local-adaptive-eq-result')).toHaveCount(0);
});

test('local intelligent normalization respects linked gain peak ceiling and browser copy',async({page})=>{
 const n=2048,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(i%2?4000:-4000,44+i*2);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'engine.wav',mimeType:'audio/wav',buffer:b});
 await s.getByRole('button',{name:'Gerar WAV normalizado'}).click();await expect(s.getByTestId('local-normalization-result')).toContainText('2048 quadros');await expect(s.getByTestId('local-normalization-result')).toContainText('Alvo atingido');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar WAV normalizado'}).click();const dl=await pending;expect(dl.suggestedFilename()).toBe('negresco-engine-normalizado.wav');const stream=await dl.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(out.length).toBe(b.length);expect(Math.abs(out.readInt16LE(44))).toBeGreaterThan(4000);
 await s.getByLabel('Teto de normalização WAV').fill('-6');await expect(s.getByTestId('local-normalization-result')).toHaveCount(0);
});

test('local time pitch transforms selected PCM with independent duration and browser derivative',async({page})=>{
 const n=4096,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8192,24);b.writeUInt32LE(16384,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(10000*Math.sin(2*Math.PI*i/32)),44+i*2);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles({name:'engine.wav',mimeType:'audio/wav',buffer:b});
 await s.getByLabel('Duração independente WAV').fill('1.5');await s.getByLabel('Pitch independente WAV').fill('12');await s.getByRole('button',{name:'Transformar tempo e pitch WAV'}).click();await expect(s.getByTestId('local-time-pitch-result')).toContainText('4096 → 6144 quadros');
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar transformação tempo/pitch'}).click();const dl=await pending;expect(dl.suggestedFilename()).toBe('negresco-engine-tempo-pitch.wav');const stream=await dl.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(out.length).toBe(44+6144*2);expect(out.readUInt32LE(24)).toBe(8192);
 await s.getByLabel('Pitch independente WAV').fill('0');await expect(s.getByTestId('local-time-pitch-result')).toHaveCount(0);
});

test('local batch WAV processes sequential copies and isolates invalid input',async({page})=>{
 const n=2048,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(i%2?4000:-4000,44+i*2);
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Lote WAV',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 await s.getByLabel('Selecionar WAVs para lote').setInputFiles([{name:'engine.wav',mimeType:'audio/wav',buffer:b},{name:'broken.wav',mimeType:'audio/wav',buffer:Buffer.from('bad')}]);await s.getByRole('button',{name:'Processar lote WAV',exact:true}).click();await expect(s.getByTestId('local-batch-summary')).toContainText('1/2 processados');await expect(s.getByRole('button',{name:'Baixar cópia 2',exact:true})).toBeDisabled();
 const pending=page.waitForEvent('download');await s.getByRole('button',{name:'Baixar cópia 1',exact:true}).click();const dl=await pending;expect(dl.suggestedFilename()).toBe('negresco-batch-01-engine.wav');const stream=await dl.createReadStream();if(!stream)throw Error('download stream');const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));const out=Buffer.concat(chunks);expect(out.length).toBe(b.length);expect(Math.abs(out.readInt16LE(44))).toBeGreaterThan(4000);
 await s.getByRole('button',{name:'Limpar lote WAV'}).click();await expect(s.getByTestId('local-batch-summary')).toHaveCount(0);
});

test('local openOMSI discovery imports bounded observation without runtime authorization',async({page})=>{
 const r={schema:'NEGRESCO_OPENOMSI_DISCOVERY_V1',host:'linux',binary:{name:'openomsi',format:'elf64',architecture:'x64',headerBytes:64,hostMatch:true,executeBit:true},content:{omsiExe:'observed',maps:'observed',vehicles:'missing'},runtimeStarted:false,versionVerified:false,liveTelemetryVerified:false,installationVerified:false};
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 const input=s.getByLabel('Importar relatório openOMSI');await input.setInputFiles({name:'discovery.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r))});await expect(s.getByTestId('local-openomsi-discovery-summary')).toContainText('elf64 · x64');await expect(s.getByRole('table',{name:'Marcadores de conteúdo OMSI 2'}).getByRole('row').filter({hasText:'Vehicles'})).toContainText('Ausente');
 await input.setInputFiles({name:'forged.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...r,runtimeStarted:true}))});await expect(s.getByText('Relatório de descoberta recusado.')).toBeVisible();await expect(s.getByTestId('local-openomsi-discovery-summary')).toHaveCount(0);
});

test('local vehicle audio map links BUS CFG WAV and declared variables without script execution',async({page},testInfo)=>{
 const folder=testInfo.outputPath('vehicle-map');await mkdir(join(folder,'sound'),{recursive:true});await mkdir(join(folder,'script'),{recursive:true});
 await writeFile(join(folder,'bus.bus'),'[sound]\nsound\\sound.cfg\n[script]\n1\nscript\\motor.osc\n[varnamelist]\n1\nscript\\vars.txt\n');await writeFile(join(folder,'sound','sound.cfg'),'[loopsound]\nengine.wav\n44100\nrpm\n1200\n1\n');await writeFile(join(folder,'sound','engine.wav'),'not inspected');await writeFile(join(folder,'script','motor.osc'),'not executed');await writeFile(join(folder,'script','vars.txt'),'rpm\n');
 await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await s.locator('input[name="negresco-sound-profile"][value="professional"]').check();await s.getByRole('button',{name:'Projeto OMSI',exact:true}).click();if(!await s.getByText('Trabalhar com áudio real',{exact:true}).evaluate(el=>el.parentElement?.hasAttribute('open')))await s.getByText('Trabalhar com áudio real',{exact:true}).click();
 await s.getByLabel('Selecionar pasta do veículo para mapa').setInputFiles(folder);await s.getByRole('button',{name:'Mapear áudio do veículo'}).click();await expect(s.getByTestId('local-vehicle-map-summary')).toContainText('5 referências · 1 variáveis listadas');const table=s.getByRole('table',{name:'Mapa de dependências do veículo'});await expect(table.getByRole('row').filter({hasText:'pitch-variable'})).toContainText('Encontrada em varlist');await expect(table.getByRole('row').filter({hasText:'engine.wav'})).toContainText('Presente · conteúdo não verificado');
 await s.getByLabel('Filtro do mapa do veículo').selectOption('wav');await expect(table).toContainText('engine.wav');await expect(table).not.toContainText('motor.osc');
});
