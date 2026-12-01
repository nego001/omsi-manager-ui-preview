import type {SoundRoute} from './local-sound-experience.mjs';
import type {SoundTaskState} from './local-sound-guides.mjs';
import type {ComparisonReport} from './local-comparison-workspace.mjs';
export type AssistantQuestion='next'|'diagnosis'|'adjust'|'preserve';
export type AssistantContext={route:SoundRoute;guide:SoundTaskState|null;desktop:boolean;wavLoaded:boolean;comparison:ComparisonReport|null};
export type AssistantItem={title:string;body:string;basis:'policy'|'missing-evidence'|'computed-comparison'|'navigation'|'task-guidance'|'general-guidance';scope:unknown;evidence:unknown};
export type AssistantAnswer={items:AssistantItem[];limitations:string[];localRules:true;automaticAction:false;sourceModified:false};
export const ASSISTANT_QUESTIONS:readonly {id:AssistantQuestion;label:string}[];
export function answerSoundAssistant(question:AssistantQuestion,context:AssistantContext):AssistantAnswer;
