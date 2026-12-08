import type {LocalWavInfo} from './local-pcm-wav.mjs';
export type LocalEditOperation='trim'|'delete'|'silence'|'reverse'|'fade-in'|'fade-out'|'invert';
export type LocalWavEdit=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;operation:LocalEditOperation;first:number;end:number;sourceModified:false;metadataPreserved:false}>;
export function editLocalWav(bytes:ArrayBuffer,operation:LocalEditOperation,first:number,end:number):LocalWavEdit;
