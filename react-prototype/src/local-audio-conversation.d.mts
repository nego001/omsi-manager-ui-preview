import type {AssistantContext,AssistantItem} from './local-sound-assistant.mjs';
export type AudioIntent='next'|'diagnosis'|'adjust'|'preserve'|'evidence'|'capabilities'|'unknown';
export const MAX_ASSISTANT_TEXT:512;
export function parseAudioIntent(text:string):Readonly<{id:AudioIntent;mode:'local-phrase-routing';automaticAction:false}>;
export function respondAudioIntent(text:string,context:AssistantContext):{intent:AudioIntent;items:Pick<AssistantItem,'title'|'body'|'basis'>[];limitations:string[];revisionId:string|null;automaticAction:false;sourceModified:false;externalTransmission:false};
