import type {LocalWavInfo} from './local-pcm-wav.mjs';
export type LoopCandidate=Readonly<{first:number;end:number;fade:number;score:number;baselineScore:number;originalJump:number;candidateJump:number;evaluated:number;sourceModified:false}>;
export type LoopDerivative=Readonly<{bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;fade:number;originalJump:number;outputJump:number;sourceModified:false;metadataPreserved:false}>;
export function searchLocalLoop(bytes:ArrayBuffer,first:number,end:number,fade:number,radius?:number):LoopCandidate;
export function renderLocalLoop(bytes:ArrayBuffer,first:number,end:number,fade:number):LoopDerivative;
