export type Association={pairs:number;status:string;pearson:number|null};
export type ComparisonLayer={line:number;path:string;statusCounts:Record<string,number>;channels:{channel:number;declaredGainVsMixedRms:Association;declaredPitchVsMixedPeakBin:Association}[]};
export type Finding={code:string;severity:string;scope:string|{channel?:number;line?:number;path?:string};evidence:Record<string,unknown>;action:string;automaticEdit:false};
export type ComparisonInputIdentity={readonly schemaVersion:1;readonly wavSha256:string;readonly sessionSha256:string;readonly cfgSha256:string;readonly bus:string;readonly encoding:'windows-1252'|'utf-8'};
export type ComparisonReport={inputIdentity:ComparisonInputIdentity;revisionId:string;expectedBus:string;windowsTotal:number;arrivalMatched:number;declaredBusMatched:number;layers:ComparisonLayer[];diagnostics:{coverage:{declaredBusRatio:number;states:Record<string,number>};channels:{channel:number;silentWindows:number;railSamples:number;noSpectrumWindows:number}[];findings:Finding[];findingsTruncated:boolean};wavSha256:string;wavMatchesDeclaredHash:true;sessionAuthenticityVerified:false;sourceModified:false};
export type ComparisonPoint={timeMs:number;declared:number|null;observed:number|null;status:string};
export const COMPARISON_FILE_LIMITS:Readonly<Record<'wav'|'session'|'cfg',number>>;
export function buildLocalComparison(input:{wav:ArrayBuffer;session:ArrayBuffer;cfg:ArrayBuffer;bus:string;encoding?:'windows-1252'|'utf-8'},options?:{signal?:AbortSignal;yieldControl?:()=>Promise<void>}):Promise<ComparisonReport>;
export function comparisonSeries(report:ComparisonReport,line:number,channel:number,metric:'gain'|'pitch'):ComparisonPoint[];
