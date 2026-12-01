// AI07.01: capability discovery only. No executor, grant, model or filesystem access.
import {answerSoundAssistant} from './local-sound-assistant.mjs';
const entries=[
 ['guide','Orientação contextual','local-rule','read-only','Orientação baseada na rota e tarefa atual.'],
 ['comparison-diagnosis','Diagnóstico de comparação','local-rule','read-only','Resultados calculados na comparação local; não prova origem ou causa.'],
 ['wav-edit','Edição WAV não destrutiva','manual-tool','explicit-user-action','Editor local existente; o assistente não executa a edição.'],
 ['mix','Mixer multipista','manual-tool','explicit-user-action','Mixer local existente; seleção e renderização manuais.'],
 ['omsi-draft','Rascunho CFG OMSI','manual-tool','explicit-user-action','Somente parâmetros suportados; sem alteração direta no jogo.'],
 ['copy-export','Exportação de cópia','manual-tool','explicit-user-action','Somente fluxos de exportação existentes e confirmação do usuário.'],
 ['game-write','Alterar arquivos do jogo','blocked','denied','Nenhuma autorização de gravação no jogo.'],
 ['native-capture','Captura e telemetria física','external-manual','explicit-user-action','Scripts separados e consentimento explícito; hardware não homologado.'],
 ['natural-language','Conversação generativa','planned','none','Nenhum provedor ou modelo conectado.'],
 ['project-memory','Memória persistente por projeto','planned','none','Nenhuma memória persistente do assistente implementada.'],
 ['agent-experiments','Experimentos multiagentes','planned','none','Nenhum executor autônomo implementado.'],
 ['game-adapters','Adaptadores adicionais de jogos','planned','none','Compatibilidade individual ainda não homologada.']
];
export const AUDIO_INTELLIGENCE_CAPABILITIES=Object.freeze(entries.map(([id,label,kind,authority,description])=>Object.freeze({id,label,kind,authority,description})));
export function inspectAudioIntelligence(context){
 if(!context||typeof context.desktop!=='boolean'||typeof context.wavLoaded!=='boolean')throw Error('AUDIO_INTELLIGENCE_CONTEXT_REFUSED');
 // Reuse the established assistant evidence boundary, not imported claims of success.
 const diagnosed=answerSoundAssistant('diagnosis',context).items.some(x=>x.basis==='computed-comparison');
 return AUDIO_INTELLIGENCE_CAPABILITIES.map(c=>{
  let availability='planned';
  if(c.id==='guide')availability='available';
  else if(c.id==='comparison-diagnosis')availability=diagnosed?'available':'needs-evidence';
  else if(c.id==='wav-edit')availability=context.wavLoaded?'manual':'needs-input';
  else if(c.id==='copy-export')availability=context.desktop?'blocked':'manual';
  else if(c.kind==='manual-tool')availability='manual';
  else if(c.kind==='blocked')availability='blocked';
  else if(c.kind==='external-manual')availability='external-unqualified';
  return {...c,availability,assistantCanExecute:false,deviceQualified:false};
 });
}
export function inspectAudioCapability(id,context){
 if(typeof id!=='string'||!AUDIO_INTELLIGENCE_CAPABILITIES.some(c=>c.id===id))throw Error('AUDIO_INTELLIGENCE_CAPABILITY_REFUSED');
 return inspectAudioIntelligence(context).find(c=>c.id===id);
}
