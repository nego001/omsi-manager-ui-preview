// R05.5F.3: deterministic, local, read-only contextual guidance. No action executor.
import {getSoundTask,currentSoundTaskStep} from './local-sound-guides.mjs';
export const ASSISTANT_QUESTIONS=Object.freeze([
 Object.freeze({id:'next',label:'O que faço agora?'}),
 Object.freeze({id:'diagnosis',label:'O que foi encontrado?'}),
 Object.freeze({id:'adjust',label:'O que posso ajustar?'}),
 Object.freeze({id:'preserve',label:'Como preservar meus arquivos?'})
]);
const supportedRoutes=['home','all','editor','mix','omsi','batch','comparison'];
const reviewNames=Object.freeze({NO_TELEMETRY_MATCH:'Telemetria sem correspondência',NO_BUS_MATCH:'Rótulo do veículo diferente',LOW_DECLARED_BUS_COVERAGE:'Cobertura baixa',DIGITAL_SILENCE_ALL_WINDOWS:'Silêncio digital em toda a gravação',DIGITAL_SILENCE_WINDOWS:'Trechos silenciosos',PCM_RAIL_SAMPLES:'Amostras no limite digital',UNRESOLVED_LAYER:'Variáveis indisponíveis',UNSUPPORTED_LAYER:'Configuração não suportada',TRIGGER_NOT_OBSERVED:'Evento não observado'});
const item=(title,body,basis,scope=null,evidence=null)=>({title,body,basis,scope,evidence});
const result=(items,limitations=[])=>({items,limitations,localRules:true,automaticAction:false,sourceModified:false});
function actualReport(c){
 const r=c.comparison;
 if(c.route!=='comparison'||!r||r.wavMatchesDeclaredHash!==true||r.sessionAuthenticityVerified!==false||r.sourceModified!==false||!Number.isInteger(r.windowsTotal)||r.windowsTotal<1||r.windowsTotal>240||!Number.isInteger(r.declaredBusMatched)||r.declaredBusMatched<0||r.declaredBusMatched>r.windowsTotal||!Array.isArray(r.diagnostics?.findings)||r.diagnostics.findings.length>512)return null;
 return r;
}
export function answerSoundAssistant(question,context){
 if(!ASSISTANT_QUESTIONS.some(q=>q.id===question)||!supportedRoutes.includes(context?.route))throw Error('SOUND_ASSISTANT_REFUSED');
 const c=context,task=getSoundTask(c.guide?.id),step=currentSoundTaskStep(c.guide),r=actualReport(c);
 if(question==='preserve')return result([item('Preserve o original',c.desktop?'A exportação no desktop está bloqueada. Revise rascunhos e prévias sem alterar o jogo.':'Exporte uma cópia separada quando a ferramenta permitir. Para CFG, siga a verificação de backup e a confirmação explícita.','policy')],['A sessão de edição permanece em memória; fechar o aplicativo pode descartá-la.']);
 if(question==='diagnosis'){
  if(!r)return result([item('Ainda não há diagnóstico nesta ferramenta','Abra Comparar sons e analise o WAV, a sessão JSON e o CFG correspondentes. Não é possível inferir defeitos apenas pelo nome de um arquivo ou pela tarefa escolhida.','missing-evidence')]);
  const findings=r.diagnostics.findings.filter(f=>Object.hasOwn(reviewNames,f?.code)&&typeof f.action==='string'&&f.action.length<=1024&&f.automaticEdit===false);
  const ordered=[...findings.filter(f=>f.severity==='review'),...findings.filter(f=>f.severity!=='review')];
  const summary=item('Cobertura da comparação',r.declaredBusMatched+'/'+r.windowsTotal+' janelas com rótulo BUS correspondente. O hash do WAV coincide com a declaração da sessão.','computed-comparison',null,{matched:r.declaredBusMatched,total:r.windowsTotal});
  const items=[summary,...ordered.slice(0,3).map(f=>item(reviewNames[f.code],f.action,'computed-comparison',f.scope,f.evidence))];
  if(!ordered.length)items.push(item('Nenhuma ocorrência nas regras atuais','Isso não comprova que o som esteja correto, nem certifica compatibilidade.','computed-comparison'));
  if(ordered.length>3||r.diagnostics.findingsTruncated)items.push(item('Mais resultados disponíveis','Consulte a lista completa no centro de diagnóstico.','navigation'));
  return result(items,['Áudio misturado, origem da sessão não autenticada e alinhamento aproximado. Não atribui causa a uma camada.']);
 }
 if(question==='next'){
  if(task&&step&&step.route===c.route)return result([item(step.title,step.instruction,'task-guidance')],['O avanço do roteiro não comprova que uma etapa foi concluída.']);
  const tips={home:['Escolha seu objetivo','Selecione uma das seis tarefas para abrir um roteiro.'],all:['Escolha uma ferramenta','Use o editor, projeto OMSI ou comparação sonora conforme o objetivo.'],editor:c.wavLoaded===true?['Revise o WAV aberto','Escolha um trecho e ouça o original antes de aplicar efeitos ou editar.']:['Abra um WAV','Selecione um arquivo PCM16 local de até 32 MiB.'],mix:['Prepare as trilhas','Adicione arquivos locais e revise as faixas antes de reproduzir a mixagem.'],omsi:['Inspecione a configuração','Abra o CFG e confira as dependências WAV da pasta selecionada.'],batch:['Selecione os arquivos','Revise os parâmetros e os limites do processamento em lote.'],comparison:r?['Revise os resultados','Consulte a cobertura, os avisos e as curvas; ouça a gravação antes de concluir.']:['Prepare os três arquivos','Selecione WAV, sessão coordenada JSON e CFG, com o caminho BUS declarado.']};
  return result([item(...tips[c.route],'task-guidance')]);
 }
 if(c.route==='editor')return result([item('Comece pela audição','Compare o original com uma prévia. Ajuste um parâmetro por vez; equalização, reparo e normalização têm objetivos diferentes.','general-guidance')],['Sem medições específicas, não há recomendação numérica de ganho ou frequência.']);
 if(c.route==='omsi')return result([item('Ajustes experimentais','Use o Designer RPM ou a audição A/B com dependências verificadas. Alterar velocidade também altera a frequência. Revise o rascunho separadamente.','general-guidance')],['A prévia não equivale à mixagem do OMSI; transferência automática ainda não está disponível.']);
 if(c.route==='comparison')return result([item('Investigue antes de ajustar','Use os diagnósticos para escolher o que revisar. Uma correlação fraca ou negativa não é, por si só, um defeito.','general-guidance')],['Não há ajuste automático de pitch ou ganho com base na mixagem gravada.']);
 return result([item('Escolha a ferramenta adequada','Selecione uma tarefa ou abra uma ferramenta manual. Compare resultados antes de exportar qualquer cópia.','general-guidance')]);
}
