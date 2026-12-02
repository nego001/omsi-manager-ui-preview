import type {EngineeringGoal,EngineeringParameters,EngineeringMetrics,EngineeringPlan} from './local-audio-engineering.mjs';
export type ExperimentSuite='headroom'|'filters'|'equalization'|'tone-study';
export type ExperimentTrial=Readonly<{goal:EngineeringGoal;parameters:Readonly<EngineeringParameters>}>;
export type ExperimentRequest={trials:readonly ExperimentTrial[];maxRackVisits:number;maxElapsedMs:number};
export type ExperimentSpec=Readonly<ExperimentRequest&{schemaVersion:1;algorithm:'engineering-rack-v1';frames:number;channels:number;rate:number;estimatedRackVisits:number}>;
export type ExperimentResult=Readonly<{trial:number;goal:EngineeringGoal;parameters:Readonly<EngineeringParameters>;outputSha256:string;before:EngineeringMetrics;after:EngineeringMetrics;delta:EngineeringPlan['delta'];ceilingDb:number}>;
export type ExperimentReport=Readonly<{schemaVersion:1;state:'complete'|'cancelled'|'elapsed-budget'|'source-changed';spec:ExperimentSpec;inputSha256:string|null;specSha256:string|null;results:readonly ExperimentResult[];elapsedMs:number;approvalGranted:false;sourceModified:false;perceptualQualityVerified:false;hardResourceLimitsEnforced:false}>;
export const EXPERIMENT_MAX_TRIALS:number;
export const EXPERIMENT_MAX_RACK_VISITS:number;
export const EXPERIMENT_MAX_MS:number;
export function experimentTrials(suite:ExperimentSuite,rate:number):readonly ExperimentTrial[];
export function defineAudioExperiment(bytes:ArrayBuffer,request:ExperimentRequest):ExperimentSpec;
export function runAudioExperiment(bytes:ArrayBuffer,request:ExperimentRequest,options?:{signal?:AbortSignal;isCurrent?:()=>boolean}):Promise<ExperimentReport>;

export const EXPERIMENT_REPORT_MAX_BYTES:number;
export type ExperimentReplayRow=Readonly<{trial:number;goal:EngineeringGoal;expectedSha256:string;actualSha256:string;outputHashMatches:boolean;measurementsMatch:boolean;matched:boolean}>;
export type ExperimentReplay=Readonly<{state:'reproduced'|'diverged'|'cancelled'|'elapsed-budget'|'source-changed';rows:readonly ExperimentReplayRow[];matchedCount:number;referenceOriginAuthenticated:false;independentImplementationVerified:false;physicalListeningVerified:false;approvalGranted:false}>;
export function parseAudioExperimentReport(raw:string,source:ArrayBuffer):ExperimentReport;
export function replayAudioExperiment(source:ArrayBuffer,raw:string,options?:{signal?:AbortSignal;isCurrent?:()=>boolean}):Promise<ExperimentReplay>;
