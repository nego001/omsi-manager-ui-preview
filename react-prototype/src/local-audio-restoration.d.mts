import type {LocalWavInfo} from './local-pcm-wav.mjs';
export const MAX_RESTORE_FRAMES:number;
export const MAX_NOISE_PROFILE_FRAMES:number;
export type NoiseRestoration=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;profileFirst:number;profileEnd:number;strength:number;profileWindows:number;inputRms:number;outputRms:number;profileRms:number;protection:number;sourceModified:false;metadataPreserved:false;qualityVerified:false}>;
export function restoreLocalNoise(bytes:ArrayBuffer,profileFirst:number,profileEnd:number,first:number,end:number,strength:number,isCurrent?:()=>boolean):Promise<NoiseRestoration>;
