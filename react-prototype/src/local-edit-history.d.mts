import type {LocalEditOperation,LocalWavEdit} from './local-wav-edit.mjs';
export const MAX_EDIT_HISTORY_BYTES:number;
export const MAX_EDIT_HISTORY_STEPS:number;
export type LocalEditHistory=Readonly<{original:ArrayBuffer;entries:readonly LocalWavEdit[];index:number;retainedBytes:number}>;
export function createLocalEditHistory(original:ArrayBuffer):LocalEditHistory;
export function currentLocalEdit(s:LocalEditHistory):LocalWavEdit|null;
export function appendLocalEdit(s:LocalEditHistory,operation:LocalEditOperation,first:number,end:number):LocalEditHistory;
export function moveLocalEditHistory(s:LocalEditHistory,direction:-1|1):LocalEditHistory;
