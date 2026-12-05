import type {LocalWavInfo} from './local-pcm-wav.mjs';
export const MAX_MIX_TRACKS:number;
export const MAX_MIX_SOURCE_BYTES:number;
export type MixTrack={id:string;bytes:ArrayBuffer;offset:number;gainDb:number;pan:number;mute:boolean;solo:boolean};
export type LocalMix=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;peak:number;rms:number;peakProtectionGain:number;activeIds:readonly string[];sourceModified:false;metadataPreserved:false}>;
export function mixLocalWavs(tracks:MixTrack[],masterDb?:number,ceilingDb?:number):LocalMix;
