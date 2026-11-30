export type AudioQualityWarning='full-scale-samples'|'digital-silence'|'silent-channel'|'very-low-level'|'dc-offset';
export type AudioQualityChannel=Readonly<{peak:number;peakDbfs:number|null;rms:number;rmsDbfs:number|null;dcOffset:number;railSamples:number;zeroSamples:number;silent:boolean;loopJump:number;maxInternalStep:number}>;
export type AudioQuality=Readonly<{frames:number;channels:readonly AudioQualityChannel[];warnings:readonly AudioQualityWarning[];loopSeamSuspect:boolean;sourceModified:false}>;
export function analyzeLocalAudioQuality(bytes:ArrayBuffer,isCurrent?:()=>boolean):Promise<AudioQuality>;
