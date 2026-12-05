export type DspStage={type:'gain';db:number}|{type:'lowpass'|'highpass';hz:number;q:number}|{type:'peaking';hz:number;q:number;db:number}|{type:'compressor';thresholdDb:number;ratio:number;attackMs:number;releaseMs:number};
export type DspMetrics=Readonly<{peak:number;rms:number;peakDbfs:number|null}>;
export function processDspSamples(input:{samples:number[];rate:number;channels:number;chain:DspStage[];ceilingDb:number}):Readonly<{stages:readonly {settings:DspStage;metrics:DspMetrics;minimumCompressorGain:number|null}[];originalMetrics:DspMetrics;outputMetrics:DspMetrics;ceilingSample:number;peakProtectionGain:number;outputSamples:readonly number[];operationsEnabled:false}>;
export function linearDspResponse(chain:DspStage[],rate:number):readonly {hz:number;db:number}[];

export function processDspBlocks(input:Parameters<typeof processDspSamples>[0]&{blockFrames:number}):ReturnType<typeof processDspSamples>;

export function createDspBlockProcessor(rate:number,channels:number,settings:DspStage[]):(block:Float64Array)=>Float64Array;
