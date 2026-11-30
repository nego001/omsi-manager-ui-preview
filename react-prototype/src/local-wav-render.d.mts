export type LocalWavRender=Readonly<{bytes:ArrayBuffer;frames:number;channels:number;rate:number;peak:number;rms:number;peakProtectionGain:number;metadataPreserved:false;sourceModified:false}>;
export function renderLocalWavGain(bytes:ArrayBuffer,gainDb:number,ceilingDb?:number):LocalWavRender;
export function localWavDerivativeName(name:string):string;
