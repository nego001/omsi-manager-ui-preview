import type {Spectrum} from './sound-spectral-core.mjs';
export type LocalSpectrum=Readonly<{first:number;end:number;peak:number;rms:number;peakDbfs:number|null;rmsDbfs:number|null;spectrum:Spectrum}>;
export function analyzeLocalWav(bytes:ArrayBuffer,first:number,end:number,channel:number,fftSize:number):LocalSpectrum;
export function localSpectrogramBands(spectrum:Spectrum):readonly (readonly number[])[];
