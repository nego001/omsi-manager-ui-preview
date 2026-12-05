export const MAX_BATCH_FILES:number;export const MAX_BATCH_BYTES:number;
export type BatchMode='rms'|'peak'|'rack';
export type BatchSettings={mode:BatchMode;ceilingDb:number;targetDb?:number;maxBoostDb?:number;gainDb?:number;highpass?:number};
export type BatchFile={name:string;size:number;read:()=>Promise<ArrayBuffer>};
export type BatchRow=Readonly<{name:string;outputName:string;status:'processed'|'read-failed'|'invalid-wav'|'processing-failed';inputBytes:number;bytes:ArrayBuffer|null;outputRmsDb:number|null;outputPeakDb:number|null;targetReached:boolean|null}>;
export type BatchReport=Readonly<{mode:BatchMode;inputBytes:number;retainedBytes:number;rows:readonly BatchRow[];sourceModified:false;metadataPreserved:false}>;
export function processLocalAudioBatch(files:BatchFile[],settings:BatchSettings,isCurrent?:()=>boolean,onProgress?:(done:number,total:number,name:string)=>void):Promise<BatchReport>;
