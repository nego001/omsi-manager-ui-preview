import {test,expect,type Page,type Locator} from '@playwright/test';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {decodeBridgePacket} from '../src/openomsi-advanced-bridge.mjs';
import {createSessionTimeline} from '../src/local-capture-sync.mjs';
import {pcmToCaptureWav} from '../src/local-monitor-capture.mjs';
const KEY='negresco.sound-studio.experience.v1';
const cfg='[loopsound]\nengine.wav\n48000\nengine_rpm\n1000\n1\n[volcurve]\nengine_rpm\n[pnt]\n0\n0\n[pnt]\n2000\n1\n';
function wave(frames=4800,channels=1){const b=Buffer.alloc(44+frames*channels*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(48000*channels*2,28);b.writeUInt16LE(channels*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);for(let i=0;i<frames;i++)for(let c=0;c<channels;c++)b.writeInt16LE(Math.round(10000*Math.sin(i*Math.PI/32)),44+(i*channels+c)*2);return b;}
async function openStudio(page:Page){await page.goto('/');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();const s=page.getByRole('region',{name:'Sound Studio — arquivos locais'});await expect(s).toBeVisible();return s;}
const profile=(s:Locator,id:string)=>s.locator('input[name="negresco-sound-profile"][value="'+id+'"]');
const nav=(s:Locator,name:string)=>s.getByRole('navigation',{name:'Ferramentas Sound Studio'}).getByRole('button',{name,exact:true});
async function expand(s:Locator,name:string){const summary=s.getByText(name,{exact:true});if(!await summary.evaluate(el=>el.parentElement?.hasAttribute('open')))await summary.click();}
const upload=(name:string,buffer:Buffer,mimeType='application/octet-stream')=>({name,buffer,mimeType});
test('F.5A six tasks, keyboard navigation, preference persistence, desktop screenshot',async({page},info)=>{
 await page.setViewportSize({width:1440,height:1000});const s=await openStudio(page);
 await expect(profile(s,'simple')).toBeChecked();await expect(s.getByRole('region',{name:'Tarefas guiadas Sound Studio'}).getByRole('button')).toHaveCount(6);
 await s.screenshot({path:info.outputPath('01-sound-studio-simple-desktop.png'),animations:'disabled'});
 const task=s.getByRole('button',{name:/Editar um arquivo de áudio/});await task.focus();await task.press('Enter');
 await expect(s.getByRole('heading',{name:'Editar áudio',exact:true})).toBeFocused();await expect(s.getByRole('region',{name:'Orientação da tarefa sonora'})).toContainText('Orientação 1 de 4');
 await s.getByRole('button',{name:'Próxima orientação'}).click();await expect(s.getByRole('region',{name:'Orientação da tarefa sonora'})).toContainText('Orientação 2 de 4');
 await profile(s,'professional').check();await expect(nav(s,'Multitrack')).toBeVisible();await s.screenshot({path:info.outputPath('02-sound-studio-professional.png'),animations:'disabled'});
 await profile(s,'simple').check();await expect(s.getByRole('region',{name:'Orientação da tarefa sonora'})).toContainText('Orientação 2 de 4');
 await profile(s,'engineering').check();expect(await page.evaluate(k=>localStorage.getItem(k),KEY)).toBe('engineering');
 await s.screenshot({path:info.outputPath('03-sound-studio-engineering.png'),animations:'disabled'});
 await page.reload();await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();await expect(profile(s,'engineering')).toBeChecked();
});
test('F.5B same mounted WAV history and rack state across three modes',async({page},info)=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 await expect(s.getByTestId('local-wav-info')).toContainText('engine.wav');await s.getByRole('button',{name:'Gerar edição WAV',exact:true}).click();await expect(s.getByTestId('local-edit-history')).toContainText('1/1 operações');
 const rack=s.getByRole('button',{name:'Efeitos avançados',exact:true});await expect(rack).toHaveAttribute('aria-expanded','false');await rack.focus();await rack.press('Enter');await expect(rack).toHaveAttribute('aria-expanded','true');await s.getByLabel('Ativar passa-altas').check();await s.getByRole('slider',{name:'Frequência passa-altas local'}).fill('250');await rack.click();await expect(s.getByLabel('Ativar passa-altas')).toBeHidden();
 await profile(s,'professional').check();await nav(s,'Editor e efeitos').click();await expect(rack).toHaveAttribute('aria-expanded','true');await expect(s.getByLabel('Ativar passa-altas')).toBeChecked();await expect(s.getByRole('slider',{name:'Frequência passa-altas local'})).toHaveValue('250');
 await profile(s,'engineering').check();await nav(s,'Editor e efeitos').click();await expect(s.getByTestId('local-edit-history')).toContainText('1/1 operações');
 await profile(s,'simple').check();await expect(rack).toHaveAttribute('aria-expanded','false');await expect(s.getByTestId('local-wav-info')).toContainText('engine.wav');await s.getByRole('button',{name:'Desfazer edição'}).click();await expect(s.getByRole('button',{name:'Refazer edição'})).toBeEnabled();await s.getByRole('button',{name:'Refazer edição'}).click();await expect(s.getByTestId('local-edit-history')).toContainText('1/1 operações');
 await expect(s.getByRole('button',{name:'Salvar no jogo (bloqueado)'})).toBeDisabled();await s.screenshot({path:info.outputPath('04-sound-studio-editor.png'),animations:'disabled'});
});
test('F.5C verified project draft and A/B adjustment survive profile switch',async({page},info)=>{
 const folder=info.outputPath('sound');await mkdir(folder,{recursive:true});await writeFile(join(folder,'sound.cfg'),cfg);await writeFile(join(folder,'engine.wav'),wave());
 const s=await openStudio(page);await nav(s,'Trabalhar com ônibus').click();await expand(s,'Inspecionar sound.cfg real');await s.getByLabel('Selecionar configuração OMSI',{exact:true}).setInputFiles(join(folder,'sound.cfg'));await expect(s.getByTestId('local-omsi-summary')).toBeVisible();
 await expand(s,'Editar volume, pitch e condições');await s.getByLabel('Parâmetro CFG linha 6',{exact:true}).fill('0.5');await s.getByRole('button',{name:'Gerar rascunho CFG'}).click();await expect(s.getByTestId('local-omsi-draft-summary')).toContainText('1 alteração(ões)');
 await s.getByLabel('Selecionar pasta sonora OMSI',{exact:true}).setInputFiles(folder);await expect(s.getByTestId('local-omsi-dependencies-summary')).toContainText('1/1 referências WAV verificadas');
 await s.getByRole('button',{name:'Preparar camadas A/B'}).click();await expect(s.getByTestId('local-audition-plan')).toBeVisible();await s.locator('summary').filter({hasText:/engine\.wav · linha 1 · 0 dB/}).click();await s.getByRole('slider',{name:'Ganho candidato A/B linha 1'}).fill('6');
 await profile(s,'engineering').check();await nav(s,'Projeto OMSI').click();await expect(s.getByTestId('local-omsi-draft-summary')).toContainText('1 alteração(ões)');await expect(s.getByRole('slider',{name:'Ganho candidato A/B linha 1'})).toHaveValue('6');
 await profile(s,'simple').check();await expect(s.getByLabel('Rascunho CFG OMSI')).toHaveValue(cfg.replace('1000\n1','1000\n0.5'));await expect(s.getByRole('slider',{name:'Ganho candidato A/B linha 1'})).toHaveValue('6');
});
test('F.5D recalculated diagnosis, invalidation, and mobile-readable launcher',async({page},info)=>{
 const s=await openStudio(page);await nav(s,'Comparar sons').click();
 const pcm=Buffer.alloc(384000);for(let i=0;i<96000;i++){const v=Math.round(8000*Math.sin(i*2*Math.PI*750/48000));pcm.writeInt16LE(v,i*4);pcm.writeInt16LE(v,i*4+2);}
 const wav=Buffer.from(pcmToCaptureWav(pcm,2)),timeline=createSessionTimeline();
 for(let i=0;i<8;i++){const d=decodeBridgePacket(new TextEncoder().encode(JSON.stringify({version:1,source:'negresco-openomsi-bridge',sequence:i+1,active:true,busFile:'bus.bus',custom:{engine_rpm:1000}})));timeline.ingest({...d,missingEstimate:0},125+i*250);}
 const session={schemaVersion:1,source:'coordinated-local-monitor-and-udp',capture:{source:'explicit-local-sink-monitor',seconds:2,bytes:wav.length,sha256:createHash('sha256').update(wav).digest('hex'),timing:{captureStartMs:0,firstChunkArrivalMs:100,firstChunkBytes:19200}},records:timeline.snapshot()};
 await s.getByLabel('Gravação WAV',{exact:true}).setInputFiles(upload('recording.wav',wav,'audio/wav'));await s.getByLabel('Sessão de captura JSON',{exact:true}).setInputFiles(upload('session.json',Buffer.from(JSON.stringify(session))));await s.getByLabel('Configuração sound.cfg',{exact:true}).setInputFiles(upload('sound.cfg',Buffer.from(cfg)));
 await s.getByLabel('Caminho BUS da comparação').fill('bus.bus');await s.getByRole('button',{name:'Analisar gravação'}).click();await expect(s.getByTestId('audio-comparison-coverage')).toContainText('8/8');
 await expand(s,'Assistente Negresco · ajuda contextual');await s.getByRole('button',{name:'O que foi encontrado?'}).click();await expect(s.getByTestId('sound-assistant-answer')).toContainText('8/8 janelas');
 const epistemic=s.getByTestId('audio-intelligence-evidence');await epistemic.getByText('Central de evidências · AI07.02',{exact:true}).click();await expect(epistemic).toContainText('8/8 janelas');await expect(epistemic.locator('code')).toHaveText(/^[0-9a-f]{64}$/);
 await s.getByLabel('Caminho BUS da comparação').fill('other.bus');await expect(s.getByTestId('audio-comparison-coverage')).toHaveCount(0);await expect(s.getByTestId('sound-assistant-answer')).toContainText('Ainda não há diagnóstico');await expect(epistemic).toContainText('Nenhuma revisão de comparação ativa.');await expect(epistemic.locator('code')).toHaveCount(0);
 await nav(s,'Tarefas').click();await page.setViewportSize({width:390,height:844});const launcher=s.getByRole('region',{name:'Tarefas guiadas Sound Studio'});await expect(launcher).toBeVisible();
 const bounds=await launcher.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));expect(bounds.scroll).toBeLessThanOrEqual(bounds.width+1);await launcher.screenshot({path:info.outputPath('05-sound-studio-simple-mobile.png'),animations:'disabled'});
});

test('F.5E goal cards have readable labels and no internal overflow at desktop and mobile widths',async({page},info)=>{
 const s=await openStudio(page),launcher=s.getByRole('region',{name:'Tarefas guiadas Sound Studio'});
 for(const [width,height] of [[1440,1000],[390,844]]){
  await page.setViewportSize({width,height});
  await expect(launcher.getByRole('button')).toHaveCount(6);
  const sizes=await launcher.locator('.sound-task-card').evaluateAll(cards=>cards.map(card=>({font:parseFloat(getComputedStyle(card.querySelector('strong')!).fontSize),description:parseFloat(getComputedStyle(card.querySelector('.sound-task-description')!).fontSize),width:card.clientWidth,scroll:card.scrollWidth})));
  for(const v of sizes){expect(v.font).toBeGreaterThanOrEqual(16);expect(v.description).toBeGreaterThanOrEqual(14);expect(v.scroll).toBeLessThanOrEqual(v.width+1);}
  await launcher.screenshot({path:info.outputPath('06-task-cards-'+width+'.png'),animations:'disabled'});
 }
});

test('R05.6B cancel long comparison, then recompute without publishing stale evidence',async({page})=>{
 const s=await openStudio(page);await nav(s,'Comparar sons').click();
 const seconds=60,pcm=Buffer.alloc(seconds*192000),timeline=createSessionTimeline();
 for(let i=0;i<seconds*4;i++){const d=decodeBridgePacket(new TextEncoder().encode(JSON.stringify({version:1,source:'negresco-openomsi-bridge',sequence:i+1,active:true,busFile:'bus.bus',custom:{engine_rpm:1000}})));timeline.ingest({...d,missingEstimate:0},125+i*250);}
 const wav=Buffer.from(pcmToCaptureWav(pcm,seconds)),session={schemaVersion:1,source:'coordinated-local-monitor-and-udp',capture:{source:'explicit-local-sink-monitor',seconds,bytes:wav.length,sha256:createHash('sha256').update(wav).digest('hex'),timing:{captureStartMs:0,firstChunkArrivalMs:100,firstChunkBytes:19200}},records:timeline.snapshot()};
 await s.getByLabel('Gravação WAV',{exact:true}).setInputFiles(upload('recording.wav',wav,'audio/wav'));await s.getByLabel('Sessão de captura JSON',{exact:true}).setInputFiles(upload('session.json',Buffer.from(JSON.stringify(session))));await s.getByLabel('Configuração sound.cfg',{exact:true}).setInputFiles(upload('sound.cfg',Buffer.from(cfg)));await s.getByLabel('Caminho BUS da comparação').fill('bus.bus');
 // Schedule an explicit UI click after the cancel control is mounted; no mocked DSP.
 await s.getByRole('button',{name:'Analisar gravação'}).evaluate(button=>{const observer=new MutationObserver(()=>{const cancel=[...document.querySelectorAll('button')].find(x=>x.textContent==='Cancelar análise');if(cancel){observer.disconnect();cancel.click();}});observer.observe(button.closest('fieldset')!,{childList:true,subtree:true});(button as HTMLButtonElement).click();});
 await expect(s.getByRole('button',{name:'Analisar gravação'})).toBeEnabled();await expect(s.getByTestId('audio-comparison-coverage')).toHaveCount(0);
 await expand(s,'Assistente Negresco · ajuda contextual');await s.getByRole('button',{name:'O que foi encontrado?'}).click();await expect(s.getByTestId('sound-assistant-answer')).toContainText('Ainda não há diagnóstico');
 await s.getByRole('button',{name:'Analisar gravação'}).click();await expect(s.getByTestId('audio-comparison-coverage')).toContainText('240/240',{timeout:20000});await expect(s.getByTestId('sound-assistant-answer')).toContainText('240/240 janelas');
});

test('AI07.03A local phrase conversation routes questions without editing or claiming generative chat',async({page})=>{
 const s=await openStudio(page);await expand(s,'Assistente Negresco · ajuda contextual');const chat=s.getByTestId('audio-intelligence-conversation');await chat.getByText('Conversar com Negresco · interpretação local',{exact:true}).click();
 const input=chat.getByLabel('Pergunte ao assistente'),reply=chat.getByTestId('audio-conversation-response');
 await input.fill('O que faço agora?');await chat.getByRole('button',{name:'Perguntar',exact:true}).click();await expect(reply).toContainText('Escolha seu objetivo');
 await input.fill('Mostre as evidências');await input.press('Enter');await expect(reply).toContainText('Sem evidência ativa');
 await input.fill('apague o jogo');await input.press('Enter');await expect(reply).toContainText('Pedido não reconhecido');
 await chat.getByRole('button',{name:'Limpar conversa',exact:true}).click();await expect(reply).toBeEmpty();
});

test('AI07.04A explicit engineering proposal computes derivative and approval installs only a copy',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 await expect(s.getByTestId('local-wav-info')).toContainText('engine.wav');const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');
 await panel.getByRole('combobox',{name:'Objetivo da proposta sonora'}).selectOption('low-cut');await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await expect(panel.getByTestId('audio-engineering-plan')).toContainText('Quadros preservados: 4800');
 await expect(s.getByTestId('local-whole-result')).toHaveCount(0);await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();await expect(panel).toContainText('Cópia integral preparada.');await expect(s.getByTestId('local-whole-result')).toContainText('4800 quadros');await expect(s.getByTestId('local-wav-info')).toContainText('engine.wav');
 await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await expect(panel.getByTestId('audio-engineering-plan')).toBeVisible();
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('second.wav',wave(9600),'audio/wav'));await expect(s.getByTestId('local-wav-info')).toContainText('second.wav');await expect(s.getByTestId('audio-engineering-plan')).toHaveCount(0);await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
});

test('AI07.04B A/B playback and reversible whole-copy history are explicit and source scoped',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(144000),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await expect(panel.getByTestId('audio-engineering-plan')).toBeVisible();
 await panel.getByRole('button',{name:'Ouvir A · original'}).click();await expect(s.getByText('Reproduzindo: Proposta A/B — original · volume de audição 25%',{exact:true})).toBeVisible();await panel.getByRole('button',{name:'Ouvir B · candidata'}).click();await expect(s.getByText('Reproduzindo: Proposta A/B — candidata · volume de audição 25%',{exact:true})).toBeVisible();await panel.getByRole('button',{name:'Parar A/B'}).click();await expect(s.getByText(/Reproduzindo: Proposta A\/B/)).toHaveCount(0);await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
 await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();await expect(s.getByTestId('local-whole-result')).toContainText('144000 quadros');const h=panel.getByTestId('audio-engineering-history');await expect(h).toContainText('2/2 estados');
 await h.getByRole('button',{name:'Desfazer cópia aprovada'}).click();await expect(h).toContainText('1/2 estados');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);await h.getByRole('button',{name:'Refazer cópia aprovada'}).click();await expect(s.getByTestId('local-whole-result')).toContainText('144000 quadros');
 await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('second.wav',wave(),'audio/wav'));await expect(s.getByTestId('local-wav-info')).toContainText('second.wav');await expect(panel.getByTestId('audio-engineering-history')).toContainText('1/1 estados');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
});

test('AI07.04C parametric EQ proposal invalidates on parameter change and approves only the new result',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');await panel.getByRole('combobox',{name:'Objetivo da proposta sonora'}).selectOption('parametric-eq');
 await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();const plan=panel.getByTestId('audio-engineering-plan');await expect(plan).toContainText('Variação medida do pico');
 await panel.getByLabel('Ganho da banda da proposta').press('ArrowRight');await expect(plan).toHaveCount(0);
 await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await expect(plan).toBeVisible();await plan.getByText('Plano e hashes',{exact:true}).click();await expect(plan.locator('pre')).toContainText('"db": -2.5');
 await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();await expect(s.getByTestId('local-whole-result')).toContainText('4800 quadros');
});

test('AI07.04D three measured alternatives require explicit selection and approval',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');
 await panel.getByRole('button',{name:'Comparar três alternativas'}).click();const rows=panel.getByTestId('audio-engineering-alternatives');
 await expect(rows.getByRole('button',{name:/Selecionar alternativa/})).toHaveCount(3);await expect(panel.getByTestId('audio-engineering-plan')).toHaveCount(0);await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
 await rows.getByRole('button',{name:'Selecionar alternativa 2'}).click();await expect(panel.getByTestId('audio-engineering-plan')).toBeVisible();
 await panel.getByLabel('Teto da proposta').press('ArrowLeft');await expect(rows).toHaveCount(0);await expect(panel.getByTestId('audio-engineering-plan')).toHaveCount(0);
 await panel.getByRole('button',{name:'Comparar três alternativas'}).click();await rows.getByRole('button',{name:'Selecionar alternativa 3'}).click();await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();await expect(rows).toHaveCount(0);await expect(s.getByTestId('local-whole-result')).toContainText('4800 quadros');
});

test('AI07.04E objective review is advisory and decision follows undo and redo',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');await panel.getByRole('button',{name:'Comparar três alternativas'}).click();
 const alternatives=panel.getByTestId('audio-engineering-alternatives');await expect(alternatives.getByRole('button',{name:/Selecionar alternativa/})).toHaveCount(3);
 await alternatives.getByLabel('Critério de revisão das alternativas').selectOption('min-peak');await expect(alternatives.getByTestId('audio-engineering-recommendation')).toBeVisible();await expect(panel.getByTestId('audio-engineering-plan')).toHaveCount(0);
 await alternatives.getByRole('button',{name:'Selecionar alternativa 2'}).click();await panel.getByLabel('Motivo da aprovação').selectOption('listening-preference');await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();
 const record=panel.getByTestId('audio-engineering-decision');await expect(record).toBeVisible();await expand(record,'Registro da decisão aprovada');await expect(record).toContainText('Preferência auditiva declarada');await expect(record.locator('pre')).toContainText('"criterion": "min-peak"');
 await panel.getByRole('button',{name:'Desfazer cópia aprovada'}).click();await expect(record).toHaveCount(0);await panel.getByRole('button',{name:'Refazer cópia aprovada'}).click();await expect(record).toBeVisible();
});

test('AI07.05A project memory persists only on explicit save and is isolated by scope',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();const file=upload('engine.wav',wave(),'audio/wav');await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(file);
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();
 const memory=panel.getByTestId('audio-project-memory');await expand(memory,'Memória local do projeto · opcional');await memory.getByLabel('Nome do projeto de áudio').fill('Motor A');await memory.getByRole('button',{name:'Abrir memória do projeto'}).click();await expect(memory).toContainText('0/16 decisões');
 await memory.getByRole('button',{name:'Guardar decisão atual neste projeto'}).click();await expect(memory).toContainText('1/16 decisões');
 await memory.getByLabel('Nome do projeto de áudio').fill('Motor B');await memory.getByRole('button',{name:'Abrir memória do projeto'}).click();await expect(memory).toContainText('0/16 decisões');
 await page.reload();await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(file);
 await expand(panel,'Engenheiro de áudio · propostas supervisionadas');await expand(memory,'Memória local do projeto · opcional');await memory.getByLabel('Nome do projeto de áudio').fill('Motor A');await memory.getByRole('button',{name:'Abrir memória do projeto'}).click();await expect(memory).toContainText('1/16 decisões');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
 await memory.getByRole('checkbox',{name:'Confirmo excluir todos os registros deste projeto e WAV'}).check();await memory.getByRole('button',{name:'Limpar memória deste projeto'}).click();await expect(memory).toContainText('0/16 decisões');
});

test('AI07.05B filter, scoped JSON backup and recall require explicit new processing',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');await panel.getByRole('combobox',{name:'Objetivo da proposta sonora'}).selectOption('low-cut');await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();
 const memory=panel.getByTestId('audio-project-memory');await expand(memory,'Memória local do projeto · opcional');await memory.getByLabel('Nome do projeto de áudio').fill('Motor A');await memory.getByRole('button',{name:'Abrir memória do projeto'}).click();await memory.getByRole('button',{name:'Guardar decisão atual neste projeto'}).click();
 await memory.getByLabel('Filtrar decisões por objetivo').selectOption('parametric-eq');await expect(memory.getByTestId('audio-project-memory-records').getByRole('button',{name:'Recuperar parâmetros para nova proposta'})).toHaveCount(0);await memory.getByLabel('Filtrar decisões por objetivo').selectOption('low-cut');
 const backup=memory.getByTestId('audio-project-memory-backup');await expand(backup,'Backup e recuperação JSON');await backup.getByRole('button',{name:'Preparar backup JSON'}).click();await expect(backup.getByLabel('Texto JSON do backup')).toHaveValue(/negresco-project-memory-backup/);await backup.getByRole('button',{name:'Validar backup'}).click();await backup.getByRole('button',{name:'Confirmar mesclagem do backup'}).click();await expect(memory).toContainText('1/16 decisões');
 await panel.getByRole('combobox',{name:'Objetivo da proposta sonora'}).selectOption('parametric-eq');await memory.getByRole('button',{name:'Recuperar parâmetros para nova proposta'}).click();await expect(panel.getByRole('combobox',{name:'Objetivo da proposta sonora'})).toHaveValue('low-cut');await expect(panel.getByTestId('audio-engineering-plan')).toHaveCount(0);
});

test('AI07.05C optional historical profile detects repeated decisions and clears cached backup on deletion',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');const memory=panel.getByTestId('audio-project-memory');await expand(memory,'Memória local do projeto · opcional');await memory.getByLabel('Nome do projeto de áudio').fill('Motor A');await memory.getByRole('button',{name:'Abrir memória do projeto'}).click();await expect(memory).toContainText('0/16 decisões');
 for(let i=0;i<2;i++){await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();await memory.getByRole('button',{name:'Guardar decisão atual neste projeto'}).click();}
 await expect(memory).toContainText('2/16 decisões');const profile=memory.getByTestId('audio-project-memory-profile');await expect(profile).toHaveCount(0);await memory.getByRole('checkbox',{name:'Mostrar perfil técnico deste projeto'}).check();await expect(profile).toContainText('2 decisões registradas · 1 saídas WAV distintas');await expect(profile).toContainText('Configuração repetida');
 const backup=memory.getByTestId('audio-project-memory-backup');await expand(backup,'Backup e recuperação JSON');await backup.getByRole('button',{name:'Preparar backup JSON'}).click();await memory.getByRole('button',{name:'Excluir este registro'}).first().click();await expect(profile).toContainText('Uma decisão:');await expect(backup.getByLabel('Texto JSON do backup')).toHaveValue('');
 await page.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'negresco.sound-studio.project-memory.v1'})));await expect(profile).toHaveCount(0);await expect(memory).toContainText('Armazenamento alterado em outra janela');
});

test('AI07.05D inventory without active WAV permits confirmed scoped deletion only',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');await panel.getByRole('button',{name:'Preparar proposta sonora'}).click();await panel.getByRole('button',{name:'Aprovar e substituir cópia integral'}).click();
 const memory=panel.getByTestId('audio-project-memory');await expand(memory,'Memória local do projeto · opcional');for(const name of ['Motor A','Motor B']){await memory.getByLabel('Nome do projeto de áudio').fill(name);await memory.getByRole('button',{name:'Abrir memória do projeto'}).click();await memory.getByRole('button',{name:'Guardar decisão atual neste projeto'}).click();await expect(memory).toContainText('1/16 decisões');}
 await page.reload();await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Sound Studio',exact:true}).click();
 const manager=s.getByTestId('audio-memory-governance');await expand(manager,'Gerenciar memória dos projetos');await manager.getByRole('button',{name:'Consultar inventário da memória'}).click();await expect(manager.getByTestId('audio-memory-inventory-count')).toContainText('2/12 escopos · 2 registros');
 await manager.getByLabel('Escopo salvo da memória').selectOption('0');await manager.getByRole('button',{name:'Selecionar escopo para exclusão'}).click();await expect(manager.getByRole('button',{name:'Executar exclusão confirmada'})).toBeDisabled();await manager.getByRole('checkbox',{name:'Confirmo a exclusão dos dados selecionados'}).check();await manager.getByRole('button',{name:'Executar exclusão confirmada'}).click();await expect(manager.getByTestId('audio-memory-inventory-count')).toContainText('1/12 escopos · 1 registros');await expect(manager.getByLabel('Escopo salvo da memória').locator('option')).toHaveCount(2);await expect(manager.getByLabel('Escopo salvo da memória')).toContainText('Motor B');
});

test('AI07.06A supervised experiment runs separately and recalls without approving',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');const lab=panel.getByTestId('audio-experiment-engine');await expand(lab,'Laboratório de experimentos supervisionados');await lab.getByLabel('Conjunto de experimentos').selectOption('filters');await lab.getByRole('button',{name:'Executar experimento supervisionado'}).click();
 const report=lab.getByTestId('audio-experiment-report');await expect(report).toContainText('3 testes concluídos');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);await report.getByRole('button',{name:'Carregar parâmetros do teste 2'}).click();await expect(panel.getByRole('combobox',{name:'Objetivo da proposta sonora'})).toHaveValue('low-cut');await expect(panel.getByTestId('audio-engineering-plan')).toHaveCount(0);
});

test('AI07.06B current report can be replayed with no audio copy approval',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');const lab=panel.getByTestId('audio-experiment-engine');await expand(lab,'Laboratório de experimentos supervisionados');await lab.getByRole('button',{name:'Executar experimento supervisionado'}).click();await expect(lab.getByTestId('audio-experiment-report')).toContainText('3 testes concluídos');
 const verify=lab.getByTestId('audio-experiment-verification');await expand(verify,'Reprodução e verificação de resultados');await verify.getByRole('button',{name:'Usar relatório atual como referência'}).click();await verify.getByRole('button',{name:'Reproduzir e verificar experimento'}).click();await expect(verify.getByTestId('audio-experiment-replay-result')).toContainText('3/3 testes coincidentes');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
});

test('AI07.06C adaptive investigation never approves or selects a copy automatically',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');const lab=panel.getByTestId('audio-experiment-engine');await expand(lab,'Laboratório de experimentos supervisionados');const hypothesis=lab.getByTestId('audio-hypothesis-engine');await expand(hypothesis,'Investigação adaptativa por hipótese');await hypothesis.getByLabel('Critério da hipótese').selectOption('preserve-rms');await hypothesis.getByRole('button',{name:'Iniciar investigação adaptativa'}).click();const report=hypothesis.getByTestId('audio-hypothesis-report');await expect(report).toContainText('Nenhuma escolha automática');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);await report.getByRole('button',{name:'Carregar hipótese 1.1'}).click();await expect(panel.getByTestId('audio-engineering-plan')).toHaveCount(0);
});

test('AI07.06D full investigation audit promotes only explicit session evidence',async({page})=>{
 const s=await openStudio(page);await nav(s,'Editar áudio').click();await s.getByLabel('Selecionar arquivo WAV',{exact:true}).setInputFiles(upload('engine.wav',wave(),'audio/wav'));
 const panel=s.getByTestId('audio-engineering-panel');await expand(panel,'Engenheiro de áudio · propostas supervisionadas');const lab=panel.getByTestId('audio-experiment-engine');await expand(lab,'Laboratório de experimentos supervisionados');
 const h=lab.getByTestId('audio-hypothesis-engine');await expand(h,'Investigação adaptativa por hipótese');await h.getByRole('button',{name:'Iniciar investigação adaptativa'}).click();await expect(h.getByTestId('audio-hypothesis-report')).toBeVisible();
 const audit=lab.getByTestId('audio-hypothesis-audit');await expand(audit,'Auditoria científica da investigação');await audit.getByRole('button',{name:'Usar investigação atual como referência'}).click();await audit.getByRole('button',{name:'Auditar investigação completa'}).click();await expect(audit.getByTestId('audio-hypothesis-audit-result')).toContainText('Caminho de decisão coincidente');
 const promoted=audit.getByTestId('audio-hypothesis-promoted-evidence');await expect(promoted).toHaveCount(0);await audit.getByRole('button',{name:'Registrar evidência reproduzida nesta sessão'}).click();await expect(promoted).toBeVisible();await expect(s.getByTestId('local-whole-result')).toHaveCount(0);await audit.getByRole('button',{name:'Descartar evidência revisada'}).click();await expect(promoted).toHaveCount(0);
});

test('AI07.07A specialist registry and local briefing remain advisory and scoped',async({page})=>{
 const s=await openStudio(page);await expand(s,'Assistente Negresco · ajuda contextual');const team=s.getByTestId('audio-specialist-team');await expand(team,'Equipe de especialistas · Nível 07');
 await expect(team.getByTestId('audio-specialist-role')).toHaveCount(9);await team.getByLabel('Especialista para briefing').selectOption('telemetry');await team.getByRole('button',{name:'Preparar briefing local'}).click();const brief=team.getByTestId('audio-specialist-brief');await expect(brief).toContainText('Requer comparação ativa');await expect(brief.locator('pre')).toContainText('"automaticAction": false');
 await team.getByLabel('Especialista para briefing').selectOption('security');await expect(brief).toHaveCount(0);await team.getByRole('button',{name:'Preparar briefing local'}).click();await expect(brief).toContainText('Orientação disponível');await expect(brief.locator('pre')).toContainText('"authority": "read-only-advisory"');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
});

test('AI07.07B local orchestration exposes blocked dependencies without executing a model',async({page})=>{
 const s=await openStudio(page);await expand(s,'Assistente Negresco · ajuda contextual');const team=s.getByTestId('audio-specialist-team');await expand(team,'Equipe de especialistas · Nível 07');const core=team.getByTestId('audio-specialist-orchestration');await expand(core,'Coordenação da equipe de especialistas');await core.getByLabel('Fluxo dos especialistas').selectOption('comparison-review');await core.getByRole('button',{name:'Coordenar revisão local'}).click();
 const r=core.getByTestId('audio-specialist-orchestration-result');await expect(r).toContainText('1 revisões encaminhadas · 3 tarefas não encaminhadas');await expect(r.getByTestId('audio-orchestration-task')).toHaveCount(4);await expect(r).toContainText('Dependência bloqueada');await expect(r).toContainText('Referências compartilhadas: 0');await expect(s.getByTestId('local-whole-result')).toHaveCount(0);
 await core.getByLabel('Fluxo dos especialistas').selectOption('integration-review');await expect(r).toHaveCount(0);await core.getByRole('button',{name:'Coordenar revisão local'}).click();await expect(r).toContainText('4 revisões encaminhadas · 0 tarefas não encaminhadas');
});

test('AI07.07C collective review refuses positions without a current comparison',async({page})=>{
 const s=await openStudio(page);await expand(s,'Assistente Negresco · ajuda contextual');const team=s.getByTestId('audio-specialist-team');await expand(team,'Equipe de especialistas · Nível 07');const core=team.getByTestId('audio-specialist-orchestration');await expand(core,'Coordenação da equipe de especialistas');await core.getByLabel('Fluxo dos especialistas').selectOption('comparison-review');const review=core.getByTestId('audio-collective-review');await expand(review,'Revisão crítica de posições dos especialistas');await expect(review.getByTestId('audio-collective-missing')).toBeVisible();await expect(review.getByRole('button',{name:'Preparar revisão coletiva'})).toHaveCount(0);await expect(review.getByTestId('audio-collective-result')).toHaveCount(0);
});
