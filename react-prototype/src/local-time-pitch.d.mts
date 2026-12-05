import type {LocalWavInfo} from './local-pcm-wav.mjs';
export const MAX_TIME_PITCH_FRAMES:number;
export type LocalTimePitch=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;sourceFrames:number;intermediateFrames:number;durationRatio:number;semitones:number;actualPitchRatio:number;segments:number;maximumAlignmentOffset:number;protectionGain:number;sourceModified:false;metadataPreserved:false;perceptualQualityVerified:false}>;
export function transformLocalTimePitch(bytes:ArrayBuffer,first:number,end:number,options?:{durationRatio?:number;semitones?:number},isCurrent?:()=>boolean):Promise<LocalTimePitch>;
