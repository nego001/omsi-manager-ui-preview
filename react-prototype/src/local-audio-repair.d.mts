import type {LocalWavInfo} from './local-pcm-wav.mjs';
export const MAX_REPAIR_FRAMES:number;
export type AudioRepair=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;channels:readonly Readonly<{railSamples:number;railRuns:number;repairedRuns:number;repairedRailSamples:number;clicks:number;outputRailSamples:number}>[];inputRms:number;outputRms:number;protectionGain:number;sourceModified:false;metadataPreserved:false;qualityVerified:false}>;
export function repairLocalAudio(bytes:ArrayBuffer,first:number,end:number,options?:{declick?:boolean;declip?:boolean;clickThreshold?:number;maxRailRun?:number;headroomDb?:number},isCurrent?:()=>boolean):Promise<AudioRepair>;
