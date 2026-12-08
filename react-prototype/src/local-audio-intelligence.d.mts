import type {AssistantContext} from './local-sound-assistant.mjs';
export type AudioCapability={id:string;label:string;kind:'local-rule'|'manual-tool'|'blocked'|'external-manual'|'planned';authority:'read-only'|'explicit-user-action'|'denied'|'none';description:string};
export type AudioCapabilityState=AudioCapability&{availability:'available'|'needs-evidence'|'needs-input'|'manual'|'blocked'|'external-unqualified'|'planned';assistantCanExecute:false;deviceQualified:false};
export const AUDIO_INTELLIGENCE_CAPABILITIES:readonly Readonly<AudioCapability>[];
export function inspectAudioIntelligence(context:AssistantContext):AudioCapabilityState[];
export function inspectAudioCapability(id:string,context:AssistantContext):AudioCapabilityState;
