export type WaveBin=Readonly<{first:number;end:number;min:number;max:number}>;
export function localWaveform(bytes:ArrayBuffer,first:number,end:number,bins?:number):Readonly<{first:number;end:number;channels:readonly (readonly WaveBin[])[]}>;
export function copyLocalChannel(bytes:ArrayBuffer,channel:number,first:number,end:number,destination:Float32Array):void;
