import type {LocalWavInfo} from './local-pcm-wav.mjs';
export const MAX_ADAPTIVE_EQ_FRAMES:number;
export type EqBand=Readonly<{hz:number;channel:number;windows:number;prominenceDb:number;peakDbfs:number;q:number;db:number}>;
export type AdaptiveEqReport=Readonly<{first:number;end:number;fftSize:number;binSpacingHz:number;windowCount:number;bands:readonly EqBand[];sourceModified:false;acousticDefectVerified:false}>;
export type AdaptiveEqResult=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;bandCount:number;peakProtectionGain:number;sourceModified:false;metadataPreserved:false}>;
export function suggestLocalAdaptiveEq(bytes:ArrayBuffer,first:number,end:number,minProminence?:number):AdaptiveEqReport;
export function renderLocalAdaptiveEq(bytes:ArrayBuffer,first:number,end:number,bands:readonly Pick<EqBand,'hz'|'q'|'db'>[],ceilingDb?:number):AdaptiveEqResult;
