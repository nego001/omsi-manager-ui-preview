export const MAX_LOCAL_WAV_BYTES:number;
export const MAX_LOCAL_DSP_FRAMES:number;
export type LocalWavInfo=Readonly<{channels:number;rate:number;frames:number;durationSeconds:number;dataOffset:number}>;
export function inspectLocalPcmWav(bytes:ArrayBuffer):LocalWavInfo;
export function readLocalPcmSegment(bytes:ArrayBuffer,startFrame:number,frameCount:number):{samples:number[];rate:number;channels:number};
