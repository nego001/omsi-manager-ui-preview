// R05.5F.2: explicit task guidance; step position is not verification or completion.
const step=(title,route,instruction)=>Object.freeze({title,route,instruction});
const task=(id,title,description,availability,steps)=>Object.freeze({id,title,description,availability,steps:Object.freeze(steps)});
export const SOUND_TASKS=Object.freeze([
 task('modify-bus','Modificar o som de um ônibus','Inspecione, ouça e prepare ajustes de configuração.','guided-existing-tools',[
  step('Escolha a configuração','omsi','Abra Projeto sonoro OMSI, expanda Inspecionar sound.cfg real e escolha o CFG do veículo.'),
  step('Confira os arquivos','omsi','Em Dependências WAV, selecione a pasta sonora que contém o mesmo CFG. Confira as referências e os avisos.'),
  step('Experimente os ajustes','omsi','Use Ouvir antes e depois (A/B) para camadas compatíveis. A audição não altera o rascunho nem o jogo.'),
  step('Revise e prepare uma cópia','omsi','Abra o editor de parâmetros CFG, revise o rascunho e siga as confirmações de backup e exportação. Cópias apenas no navegador; gravação no jogo bloqueada.')
 ]),
 task('improve-audio','Melhorar a qualidade de um áudio','Analise ruídos, níveis e possíveis reparos.','guided-existing-tools',[
  step('Abra seu áudio','editor','Selecione um WAV PCM16 local de até 32 MiB.'),
  step('Investigue o problema','editor','Use a forma de onda e a análise espectral. Escolha a ferramenta de restauração, reparo ou normalização conforme o problema observado.'),
  step('Ouça a comparação','editor','Processe uma prévia e compare com o original. Evite tratar picos ou ruídos como defeitos sem ouvir.'),
  step('Prepare a cópia','editor','Use o botão de exportação da ferramenta escolhida quando disponível no navegador. O original permanece intacto.')
 ]),
 task('transfer-bus','Transferir sons entre ônibus','Planeje a adaptação dos arquivos de origem e destino.','planning-only',[
  step('Inspecione o veículo de origem','omsi','Escolha o CFG e verifique a pasta de sons. Anote as referências e variáveis. Use apenas arquivos que tem autorização para reutilizar.'),
  step('Inspecione o destino separadamente','omsi','Revise o CFG do destino após guardar suas anotações. Abrir outro CFG substitui a seleção atual; não há comparação simultânea dos dois projetos.'),
  step('Planeje a adaptação','omsi','Compare manualmente referências, condições, taxas e variáveis. Transferência automática e garantia de compatibilidade ainda não estão disponíveis.')
 ]),
 task('engine-realism','Aumentar o realismo do motor','Experimente curvas de rotação e mixagem.','guided-existing-tools',[
  step('Importe os sons do motor','omsi','Abra o CFG e confirme as dependências na pasta sonora.'),
  step('Investigue as transições','omsi','No Designer RPM, prepare camadas com a mesma variável e analise as transições.'),
  step('Teste o antes e depois','omsi','Use curvas candidatas na prévia ou a audição A/B. Os dois recursos são independentes e não alteram o CFG automaticamente.'),
  step('Revise a gravação','comparison','Se tiver WAV e JSON de uma sessão coordenada Linux ou Windows compatível, compare com o CFG. Sem essa gravação, a etapa é opcional; não prova compatibilidade real.')
 ]),
 task('test-sounds','Testar meus sons','Ouça camadas e examine uma gravação.','guided-existing-tools',[
  step('Prepare a camada','omsi','Selecione CFG e pasta de dependências. Escolha até quatro loops elegíveis no editor A/B.'),
  step('Ouça e compare','omsi','Escolha a rotação e reproduza A ou B. Os ajustes são experimentais, não são o mixer real do simulador.'),
  step('Compare uma sessão registrada','comparison','Se disponível, selecione a gravação WAV, sessão JSON, CFG e rótulo BUS. O alinhamento é aproximado e a saída pode conter outros aplicativos.')
 ]),
 task('edit-audio','Editar um arquivo de áudio','Corte, ajuste o volume e aplique efeitos.','guided-existing-tools',[
  step('Escolha o WAV','editor','Abra um arquivo PCM16 local.'),
  step('Selecione e edite','editor','Use a seleção da forma de onda e a edição não destrutiva ou o rack de efeitos.'),
  step('Confira o resultado','editor','Ouça a edição ou prévia processada. Use desfazer/refazer quando disponível.'),
  step('Exporte uma cópia','editor','Use o download da cópia no navegador. No desktop, a exportação permanece bloqueada.')
 ])
]);
export function getSoundTask(id){return SOUND_TASKS.find(t=>t.id===id)??null;}
export function startSoundTask(id){return getSoundTask(id)?{id,step:0}:null;}
export function currentSoundTaskStep(state){const t=getSoundTask(state?.id);return t&&Number.isInteger(state.step)&&state.step>=0&&state.step<t.steps.length?t.steps[state.step]:null;}
export function moveSoundTask(state,direction){if(!currentSoundTaskStep(state)||![-1,1].includes(direction))return state;const t=getSoundTask(state.id),next=state.step+direction;return next>=0&&next<t.steps.length?{id:state.id,step:next}:state;}
