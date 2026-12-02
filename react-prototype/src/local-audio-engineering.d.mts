import type {DspStage} from './sound-dsp-core.mjs';
import type {LocalWavRender} from './local-wav-render.mjs';
export type EngineeringGoal='peak-headroom'|'low-cut';
export type EngineeringMetrics=Readonly<{peak:number;rms:number;railSamples:number;warnings:readonly string[]}>;
export type EngineeringPlan=Readonly<{schemaVersion:1;id:string;goal:EngineeringGoal;inputSha256:string;outputSha256:string;frames:number;channels:number;rate:number;chain:readonly Readonly<DspStage>[];ceilingDb:number;before:EngineeringMetrics;after:EngineeringMetrics;peakProtectionGain:number;sourceModified:false;metadataPreserved:false;physicalListeningVerified:false}>;
export const MAX_ENGINEERING_WAV_BYTES:number;
export const ENGINEERING_GOALS:readonly Readonly<{id:EngineeringGoal;label:string;description:string}>[];
export function createAudioEngineeringSession(source:ArrayBuffer):Readonly<{cancel():void;prepare(goal:EngineeringGoal,options?:{isCurrent?:()=>boolean}):Promise<EngineeringPlan>;approve(id:string,options?:{isCurrent?:()=>boolean}):Promise<LocalWavRender>}>;
