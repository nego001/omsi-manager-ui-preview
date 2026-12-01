import type {AssistantContext} from './local-sound-assistant.mjs';
import type {AudioIntent,respondAudioIntent} from './local-audio-conversation.mjs';
export const MODEL_INTENTS:readonly AudioIntent[];
export const MAX_MODEL_REPLY_BYTES:1024;
export type ModelClassificationPacket=Readonly<{schemaVersion:1;requestId:string;task:'classify-read-only-audio-question';language:'pt-BR';question:string;allowedIntents:readonly AudioIntent[];context:Readonly<{route:AssistantContext['route'];evidenceAvailable:boolean}>}>;
export function createAudioModelGateway():Readonly<{prepare(text:string,context:AssistantContext,options?:{shareQuestion?:boolean}):ModelClassificationPacket;review(raw:string,context:AssistantContext):ReturnType<typeof respondAudioIntent>&{classificationSource:'untrusted-model-suggestion';providerResponseAuthenticated:false;modelExecutedByGateway:false};clear():void}>;
