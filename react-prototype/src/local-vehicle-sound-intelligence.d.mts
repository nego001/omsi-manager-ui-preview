import type {AudioQuality} from './local-audio-quality.mjs';
import type {LocalOmsiReport} from './local-omsi-cfg.mjs';
export type VehicleSoundRole='engine'|'turbo'|'compressor'|'pneumatic'|'exhaust'|'transmission'|'climate'|'doors'|'brakes'|'electrical'|'horn';
export type SoundHints=Readonly<{suggestions:readonly Readonly<{role:VehicleSoundRole;sources:readonly ('cfg-pitch-variable'|'cfg-trigger-name'|'file-path-name')[]}>[];pitchVariables:readonly string[];triggers:readonly string[];acousticIdentityVerified:false}>;
export type VehicleSpectrum=Readonly<{status:'too-short'|'measured-sampled-windows';channel:number|null;fftSize:number|null;binSpacingHz:number|null;windows:readonly Readonly<{startSeconds:number;rmsDbfs:number|null;dominantHz:number|null;dominantDbfs:number|null}>[]}>;
export const MAX_VEHICLE_SPECTRAL_FILES:number;
export function createVehicleSoundHints(cfg:LocalOmsiReport):(path:string)=>SoundHints;
export function describeVehicleSpectrum(bytes:ArrayBuffer,quality:AudioQuality):VehicleSpectrum;
