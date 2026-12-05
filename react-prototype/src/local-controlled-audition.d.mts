import type {PreparedRpmLayer} from './local-omsi-rpm.mjs';
export const AUDITION_SECONDS:number;export const AUDITION_RATE:number;export const AUDITION_MAX_MONITOR:number;
export type AuditionSettings={rpm:number;gainDb:number;pitchMultiplier:number};
export type AuditionValue={rate:number;gain:number;monitorGain:number};
export type AuditionPlan=AuditionSettings&{line:number;path:string;commonScale:number;original:AuditionValue;candidate:AuditionValue;durationSeconds:number;sourceModified:false;simulatorEquivalent:false};
export function planLocalAudition(prepared:PreparedRpmLayer,settings:AuditionSettings):AuditionPlan;
export function renderLocalAudition(prepared:PreparedRpmLayer,settings:AuditionSettings,variant:'original'|'candidate'):{channels:Float32Array[];rate:number;frames:number;peak:number;rms:number;plan:AuditionPlan;variant:'original'|'candidate';sourceModified:false;simulatorEquivalent:false};

export type LayerAdjustment={line:number;gainDb:number;pitchMultiplier:number};
export type MultilayerSettings={rpm:number;adjustments:LayerAdjustment[]};
export type MultilayerPlan={rpm:number;layers:AuditionPlan[];originalSum:number;candidateSum:number;commonScale:number;outputChannels:2;durationSeconds:number;sourceModified:false;simulatorEquivalent:false};
export function planMultilayerAudition(prepared:readonly PreparedRpmLayer[],settings:MultilayerSettings):MultilayerPlan;
export function renderMultilayerAudition(prepared:readonly PreparedRpmLayer[],settings:MultilayerSettings,variant:'original'|'candidate'):{channels:Float32Array[];rate:number;frames:number;peak:number;rms:number;plan:MultilayerPlan;variant:'original'|'candidate';sourceModified:false;simulatorEquivalent:false};
