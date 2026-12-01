import type {LocalWavInfo} from './local-pcm-wav.mjs';
export type NormalizationMode='rms'|'peak';
export type LocalNormalization=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;mode:NormalizationMode;targetDb:number;ceilingDb:number;maxBoostDb:number;requestedDb:number;appliedDb:number;inputRmsDb:number|null;inputPeakDb:number|null;outputRmsDb:number|null;outputPeakDb:number|null;quietGuard:boolean;boostLimited:boolean;peakLimited:boolean;targetReached:boolean;sourceModified:false;metadataPreserved:false}>;
export function normalizeLocalWav(bytes:ArrayBuffer,first:number,end:number,options?:{mode?:NormalizationMode;targetDb?:number;ceilingDb?:number;maxBoostDb?:number},isCurrent?:()=>boolean):Promise<LocalNormalization>;
