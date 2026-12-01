import type {VehicleAudioMap} from './local-vehicle-audio-map.mjs';
export const MAX_AUDIO_TRACE_BYTES:number;export const MAX_AUDIO_TRACE_EVENTS:number;
export type AudioTraceEvent=Readonly<{timeMs:number;kind:'sample'|'start'|'stop'|'trigger';cfg:string;line:number;name:string;gain:number|null;pitchRatio:number|null;status:string}>;
export type AudioTraceReport=Readonly<{source:string;busPath:string;eventCount:number;matched:number;unmatched:number;ambiguous:number;dependencyReview:number;coveredDeclarations:number;eligibleDeclarations:number;measurements:number;peakGain:number|null;minPitch:number|null;maxPitch:number|null;results:readonly AudioTraceEvent[];runtimeAttested:false;simulatorCompatibilityVerified:false;sourceModified:false}>;
export function validateRuntimeAudioTrace(bytes:ArrayBuffer,map:VehicleAudioMap):AudioTraceReport;
