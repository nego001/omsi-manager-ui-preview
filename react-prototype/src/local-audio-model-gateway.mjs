// AI07.03B — transport-free classification boundary. No model, IPC, network or executor.
import {parseAudioIntent,respondAudioIntent} from './local-audio-conversation.mjs';
import {inspectComparisonEvidence} from './local-audio-epistemic.mjs';
import {getSoundTask,currentSoundTaskStep} from './local-sound-guides.mjs';
const refuse=()=>{throw Error('AUDIO_MODEL_GATEWAY_REFUSED');};
const canonical=Object.freeze({next:'O que faço agora?',diagnosis:'O que foi encontrado?',adjust:'Como melhorar o som?',preserve:'Como salvar uma cópia?',evidence:'Mostre as evidências',capabilities:'O que você consegue fazer?'});
export const MODEL_INTENTS=Object.freeze([...Object.keys(canonical),'unknown']);
export const MAX_MODEL_REPLY_BYTES=1024;
const routes=['home','all','editor','mix','omsi','batch','comparison'];
function contextState(c){
 if(!c||!routes.includes(c.route)||typeof c.desktop!=='boolean'||typeof c.wavLoaded!=='boolean')refuse();
 const evidence=inspectComparisonEvidence(c),task=getSoundTask(c.guide?.id),step=currentSoundTaskStep(c.guide);
 const guide=task&&step&&step.route===c.route?[task.id,c.guide.step]:null;
 return {route:c.route,desktop:c.desktop,wavLoaded:c.wavLoaded,guide,revisionId:evidence.revisionId,evidenceAvailable:evidence.state==='current'};
}
export function createAudioModelGateway(){
 let pending=null;
 return Object.freeze({
  prepare(text,context,{shareQuestion=false}={}){
   // Supersede all prior requests, including on failed preparation.
   pending=null;
   parseAudioIntent(text);
   if(shareQuestion!==true||typeof globalThis.crypto?.randomUUID!=='function')refuse();
   const state=contextState(context),requestId=globalThis.crypto.randomUUID();
   // No paths, report content, file hashes, guide details, credentials, WAV/CFG/session bytes.
   const packet=Object.freeze({schemaVersion:1,requestId,task:'classify-read-only-audio-question',language:'pt-BR',question:text.trim(),allowedIntents:MODEL_INTENTS,context:Object.freeze({route:state.route,evidenceAvailable:state.evidenceAvailable})});
   pending={requestId,state:JSON.stringify(state)};
   return packet;
  },
  review(raw,context){
   const saved=pending;pending=null; // one shot; failures require new explicit preparation
   if(!saved||typeof raw!=='string'||raw.length>MAX_MODEL_REPLY_BYTES||new TextEncoder().encode(raw).byteLength>MAX_MODEL_REPLY_BYTES)refuse();
   let value;try{value=JSON.parse(raw);}catch{refuse();}
   if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||!Object.hasOwn(value,'schemaVersion')||!Object.hasOwn(value,'requestId')||!Object.hasOwn(value,'intent')||value.schemaVersion!==1||value.requestId!==saved.requestId||!MODEL_INTENTS.includes(value.intent))refuse();
   if(saved.state!==JSON.stringify(contextState(context)))throw Error('AUDIO_MODEL_CONTEXT_CHANGED');
   // Model-provided text, scores, arguments, paths and tool calls are never consumed.
   // The classification is a suggestion only; known intent maps to current local rules.
   const answer=respondAudioIntent(value.intent==='unknown'?'? desconhecido':canonical[value.intent],context);
   return {...answer,classificationSource:'untrusted-model-suggestion',providerResponseAuthenticated:false,modelExecutedByGateway:false,automaticAction:false,externalTransmission:false};
  },
  clear(){pending=null;}
 });
}
