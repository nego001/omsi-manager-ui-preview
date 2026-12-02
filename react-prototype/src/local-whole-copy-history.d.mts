import type {LocalWavRender} from './local-wav-render.mjs';
import type {EngineeringGoal} from './local-audio-engineering.mjs';
export type WholeCopyHistory=Readonly<{entries:readonly Readonly<{render:LocalWavRender|null;goal:EngineeringGoal|null}>[];index:number}>;
export const MAX_WHOLE_COPY_STATES:number;
export const MAX_WHOLE_COPY_HISTORY_BYTES:number;
export function createWholeCopyHistory(render?:LocalWavRender|null):WholeCopyHistory;
export function appendWholeCopy(history:WholeCopyHistory,render:LocalWavRender,goal:EngineeringGoal):WholeCopyHistory;
export function moveWholeCopy(history:WholeCopyHistory,direction:-1|1):WholeCopyHistory;
