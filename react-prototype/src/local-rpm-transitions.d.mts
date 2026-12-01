import type {PreparedRpmLayer,RpmValue} from './local-omsi-rpm.mjs';
export type RpmTransitionReport=Readonly<{profiles:readonly Readonly<{line:number;path:string;rms:number;rmsDbfs:number|null;dominantHz:number|null;trimDb:number}>[];balanceAvailable:boolean;sweep:readonly Readonly<{rpm:number;active:number;unsupported:number;rawGainSum:number;baselineDbfs:number|null;balancedDbfs:number|null}>[];sourceModified:false;simulatorCompatibilityVerified:false}>;
export function analyzeLocalRpmTransitions(prepared:readonly PreparedRpmLayer[],isCurrent?:()=>boolean):Promise<RpmTransitionReport>;
export function applyLocalRpmMonitorTrim(values:readonly RpmValue[],report:RpmTransitionReport|null,enabled:boolean):readonly RpmValue[];
