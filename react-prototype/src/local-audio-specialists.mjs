// AI07.07A — typed specialist contracts. No model, transport, executor or authority grant.
import {inspectComparisonEvidence} from './local-audio-epistemic.mjs';
const refuse=()=>{throw Error('AUDIO_SPECIALIST_REFUSED');};
const routes=['home','all','editor','mix','omsi','batch','comparison'];
const definitions=[
 ['dsp','Engenharia DSP','review-dsp','wav',[],'Orientar análise de PCM, filtros e dinâmica.','Não calcula métricas sem acesso ao WAV nem executa processamento.'],
 ['mix','Mixagem e masterização','review-mix','wav',[],'Orientar níveis, equilíbrio e revisão de mixagem.','Não certifica loudness, true peak ou resultado perceptivo.'],
 ['sound-design','Design sonoro','review-design','wav',[],'Orientar edição, loops e camadas sonoras.','Não presume realismo ou identidade acústica de veículos.'],
 ['acoustics','Acústica e espacialização','review-acoustics','comparison',['selected-inputs','wav-integrity','coverage'],'Revisar evidência disponível de comparação acústica.','Não demonstra causalidade, resposta de sala ou audição física.'],
 ['telemetry','Telemetria','review-telemetry','comparison',['selected-inputs','capture-declaration','coverage'],'Revisar identidade declarada e cobertura temporal.','Não autentica veículos nem confunde associação com causa.'],
 ['game-adapter','Integração de jogos','review-adapter','guidance',[],'Orientar contratos e fluxos de integração suportados.','Não escreve arquivos de jogos nem afirma compatibilidade não homologada.'],
 ['software','Engenharia de software','review-workflow','guidance',[],'Revisar fluxo de trabalho e contratos de ferramentas.','Não executa código, comandos ou alterações de sistema.'],
 ['performance','Desempenho','review-budget','guidance',[],'Orientar orçamento e limites de processamento.','Não mede CPU, RAM, latência ou desempenho físico nesta interface.'],
 ['security','Segurança e privacidade','review-boundaries','guidance',[],'Revisar aprovação humana, privacidade e limites.','Não concede permissões, eleva privilégios ou habilita exportação.']
];
export const AUDIO_SPECIALISTS=Object.freeze(definitions.map(([id,label,task,requirement,evidenceIds,description,limitation])=>Object.freeze({id,label,task,requirement,evidenceIds:Object.freeze(evidenceIds),description,limitation,authority:'read-only-advisory',modelConnected:false,canExecute:false})));
export const SPECIALIST_RESPONSE_CODES=Object.freeze(['review-required','insufficient-evidence','no-conclusion']);
function project(context){
 if(!context||!routes.includes(context.route)||typeof context.desktop!=='boolean'||typeof context.wavLoaded!=='boolean')refuse();
 const e=inspectComparisonEvidence(context);
 return {route:context.route,desktop:context.desktop,wavLoaded:context.wavLoaded,revisionId:e.revisionId,records:e.records};
}
function status(role,c){
 const refs=Object.freeze(c.records.filter(r=>role.evidenceIds.includes(r.id)).map(r=>Object.freeze({id:r.id,kind:r.kind})));
 const readiness=role.requirement==='comparison'?(c.revisionId&&refs.length===role.evidenceIds.length?'evidence-ready':'needs-comparison'):role.requirement==='wav'?(c.wavLoaded?'guidance-ready':'needs-wav'):'guidance-ready';
 return Object.freeze({id:role.id,task:role.task,readiness,evidenceRefs:refs,revisionId:role.requirement==='comparison'&&readiness==='evidence-ready'?c.revisionId:null,authority:'read-only-advisory',canExecute:false,modelConnected:false,physicalQualified:false});
}
export function inspectSpecialistTeam(context){const c=project(context);return Object.freeze(AUDIO_SPECIALISTS.map(role=>status(role,c)));}
function specialist(id){
 const role=AUDIO_SPECIALISTS.find(r=>r.id===id);if(!role)refuse();return role;
}
function scoped(role,context){
 const c=project(context),s=status(role,c);
 return Object.freeze({route:c.route,desktop:c.desktop,wavLoaded:c.wavLoaded,revisionId:s.revisionId,readiness:s.readiness,evidenceRefs:s.evidenceRefs});
}
export function createSpecialistBriefSession(){
 let pending=null;
 return Object.freeze({
  clear(){pending=null;},
  prepare(id,context,{approved=false}={}){
   pending=null;
   if(approved!==true||typeof globalThis.crypto?.randomUUID!=='function')refuse();
   const role=specialist(id),scope=scoped(role,context);
   const brief=Object.freeze({schemaVersion:1,requestId:globalThis.crypto.randomUUID(),specialistId:role.id,task:role.task,scope,allowedResponseCodes:SPECIALIST_RESPONSE_CODES,authority:'read-only-advisory',automaticAction:false});
   pending={brief,role};return brief;
  },
  review(raw,context){
   const saved=pending;pending=null;
   if(!saved||typeof raw!=='string'||raw.length>2048||new TextEncoder().encode(raw).byteLength>2048)refuse();
   const {brief,role}=saved;
   if(JSON.stringify(scoped(role,context))!==JSON.stringify(brief.scope))throw Error('AUDIO_SPECIALIST_CONTEXT_CHANGED');
   let response;try{response=JSON.parse(raw);}catch{refuse();}
   const keys=['schemaVersion','requestId','specialistId','task','code','evidenceIds'];
   if(!response||Object.getPrototypeOf(response)!==Object.prototype||Object.keys(response).length!==keys.length||!keys.every(k=>Object.hasOwn(response,k))||response.schemaVersion!==1||response.requestId!==brief.requestId||response.specialistId!==role.id||response.task!==role.task||!SPECIALIST_RESPONSE_CODES.includes(response.code)||!Array.isArray(response.evidenceIds)||response.evidenceIds.length>brief.scope.evidenceRefs.length||new Set(response.evidenceIds).size!==response.evidenceIds.length||!response.evidenceIds.every(id=>brief.scope.evidenceRefs.some(r=>r.id===id)))refuse();
   if(response.code==='review-required'&&(!['guidance-ready','evidence-ready'].includes(brief.scope.readiness)||(brief.scope.readiness==='evidence-ready'&&!response.evidenceIds.length)))refuse();
   const refs=Object.freeze(brief.scope.evidenceRefs.filter(r=>response.evidenceIds.includes(r.id)));
   return Object.freeze({schemaVersion:1,requestId:brief.requestId,specialistId:role.id,task:role.task,code:response.code,evidenceRefs:refs,revisionId:brief.scope.revisionId,origin:'untrusted-specialist-suggestion',providerAuthenticated:false,modelExecuted:false,claimVerified:false,automaticAction:false,canExecute:false});
  }
 });
}
