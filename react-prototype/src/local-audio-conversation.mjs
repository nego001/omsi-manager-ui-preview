// AI07.03A: bounded Portuguese phrase routing, not a language model or executor.
import {answerSoundAssistant} from './local-sound-assistant.mjs';
import {inspectAudioIntelligence} from './local-audio-intelligence.mjs';
import {inspectComparisonEvidence} from './local-audio-epistemic.mjs';
export const MAX_ASSISTANT_TEXT=512;
const targets=Object.freeze([
 {id:'preserve',patterns:[/^(?:como )?(?:preservar|proteger|fazer backup de) (?:meus |os )?(?:arquivos|originais)$/, /^como (?:salvar|exportar) (?:uma )?copia$/]},
 {id:'next',patterns:[/^o que (?:faco|fazer) (?:agora|a seguir)$/, /^qual (?:e )?o proximo passo$/, /^como comecar$/]},
 {id:'diagnosis',patterns:[/^o que (?:foi encontrado|a analise encontrou)$/, /^(?:mostre|explique|ver) (?:o )?(?:diagnostico|resultado da comparacao|resultados da analise)$/, /^quais (?:sao os )?problemas encontrados$/]},
 {id:'adjust',patterns:[/^o que (?:posso|devo) ajustar$/, /^como (?:melhorar|ajustar) (?:o )?(?:som|audio|motor|som do motor|volume|pitch|turbina)$/, /^como (?:reduzir|remover) (?:o )?(?:ruido|chiado|distorcao)$/]},
 {id:'evidence',patterns:[/^(?:mostre|ver|explique) (?:as )?evidencias$/, /^quais (?:sao as )?evidencias$/, /^qual (?:e )?a revisao (?:atual|da comparacao)$/]},
 {id:'capabilities',patterns:[/^o que voce (?:pode|consegue|sabe) fazer$/, /^(?:mostre|ver) (?:as )?capacidades$/, /^quais (?:sao os )?recursos disponiveis$/]}
]);
export function parseAudioIntent(text){
 if(typeof text!=='string'||text.length>MAX_ASSISTANT_TEXT||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(text))throw Error('AUDIO_INTENT_REFUSED');
 const normalized=text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ').replace(/[?!.]+$/,'').trim();
 if(!normalized)throw Error('AUDIO_INTENT_REFUSED');
 const matches=targets.filter(t=>t.patterns.some(p=>p.test(normalized)));
 return Object.freeze({id:matches.length===1?matches[0].id:'unknown',mode:'local-phrase-routing',automaticAction:false});
}
export function respondAudioIntent(text,context){
 const intent=parseAudioIntent(text),snapshot=inspectComparisonEvidence(context);
 const result=(items,limitations=[])=>({intent:intent.id,items,limitations,revisionId:snapshot.revisionId,automaticAction:false,sourceModified:false,externalTransmission:false});
 if(intent.id==='unknown')return result([{title:'Pedido não reconhecido',body:'Ainda interpreto apenas algumas perguntas em português. Tente: Como melhorar o som? Mostre as evidências. O que você consegue fazer?',basis:'general-guidance'}],['Nenhuma ação foi executada. Comandos de edição, pedidos combinados e linguagem livre ainda não são interpretados.']);
 if(intent.id==='capabilities')return result(inspectAudioIntelligence(context).map(c=>({title:c.label,body:c.description+' Estado: '+({available:'disponível','needs-evidence':'requer evidência','needs-input':'requer arquivo',manual:'manual',blocked:'bloqueado','external-unqualified':'externo, não homologado',planned:'planejado'}[c.availability]),basis:'policy'})));
 if(intent.id==='evidence')return snapshot.state==='current'?result(snapshot.records.map(r=>({title:r.title,body:r.detail+' '+r.qualification,basis:'computed-comparison'})),['Revisão local; não comprova autenticidade nem origem física.']):result([{title:'Sem evidência ativa',body:'Abra Comparar sons e conclua uma análise da revisão atual.',basis:'missing-evidence'}]);
 const answer=answerSoundAssistant(intent.id,context);
 return result(answer.items.map(({title,body,basis})=>({title,body,basis})),answer.limitations);
}
