import type {DependencyReport,DependencyRow} from './local-omsi-dependencies.mjs';
export const MAX_RPM_LAYERS:number;export const MAX_RPM_AUDIO_BYTES:number;
export type RpmLayer=Readonly<{line:number;path:string;volume:number|null;pitch:Readonly<{sampleRate:number;reference:number;variable:string}>|null;audio:DependencyRow['audio'];curves:readonly (readonly Readonly<{x:number;y:number}>[])[];reasons:readonly string[];eligible:boolean}>;
export type RpmValue=Readonly<{line:number;rate:number|null;gain:number;monitorGain:number}>;
export type PreparedRpmLayer=Readonly<{layer:RpmLayer;bytes:ArrayBuffer}>;
export type SelectedOmsiFile={path:string;size:number;read:()=>Promise<ArrayBuffer>};
export function buildLocalRpmLayers(bytes:ArrayBuffer,encoding:'utf-8'|'windows-1252',dependencies:DependencyReport):readonly RpmLayer[];
export function evaluateLocalRpmLayers(layers:readonly RpmLayer[],rpm:number):readonly RpmValue[];
export function prepareLocalRpmAudio(name:string,bytes:ArrayBuffer,encoding:'utf-8'|'windows-1252',files:SelectedOmsiFile[],dependencies:DependencyReport,lines:number[],isCurrent?:()=>boolean):Promise<readonly PreparedRpmLayer[]>;
