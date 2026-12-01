import type {PreparedRpmLayer} from './local-omsi-rpm.mjs';
export const AUDITION_SECONDS:number;export const AUDITION_RATE:number;export const AUDITION_MAX_MONITOR:number;
export type AuditionSettings={rpm:number;gainDb:number;pitchMultiplier:number};
export type AuditionValue={rate:number;gain:number;monitorGain:number};
export type AuditionPlan=AuditionSettings&{line:number;path:string;commonScale:number;original:AuditionValue;candidate:AuditionValue;durationSeconds:number;sourceModified:false;simulatorEquivalent:false};
export function planLocalAudition(prepared:PreparedRpmLayer,settings:AuditionSettings):AuditionPlan;
export function renderLocalAudition(prepared:PreparedRpmLayer,settings:AuditionSettings,variant:'original'|'candidate'):{channels:Float32Array[];rate:number;frames:number;peak:number;rms:number;plan:AuditionPlan;variant:'original'|'candidate';sourceModified:false;simulatorEquivalent:false};
