import type {AssistantContext} from './local-sound-assistant.mjs';
export type EpistemicRecord={id:string;kind:'measurement'|'verification'|'declaration'|'hypothesis'|'observation';title:string;detail:string;data:unknown;qualification:string};
export type EpistemicSnapshot={state:'current'|'unavailable';revisionId:string|null;records:EpistemicRecord[];physicalOriginVerified:false;automaticAction:false};
export function inspectComparisonEvidence(context:AssistantContext):EpistemicSnapshot;
