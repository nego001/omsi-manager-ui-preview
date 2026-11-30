export const MAX_FOLDER_ENTRIES:number;
export const MAX_DEPENDENCY_READ_BYTES:number;
export type DependencyStatus='unsafe-or-invalid'|'ambiguous-case'|'case-mismatch'|'missing'|'budget-refused'|'read-failed'|'matched-pcm16'|'invalid-or-unsupported-wav';
export type DependencyRow=Readonly<{line:number;path:string;status:DependencyStatus;candidate:string|null;audio:Readonly<{channels:number;rate:number;frames:number;durationSeconds:number}>|null;declaredRateDiffers:boolean}>;
export type DependencyReport=Readonly<{root:string;cfgIdentityVerified:true;entryCount:number;readBytes:number;rows:readonly DependencyRow[];counts:Readonly<Partial<Record<DependencyStatus,number>>>;unmatchedWavs:readonly string[];allReferencesMatched:boolean;simulatorCompatibilityVerified:false;sourceModified:false}>;
export function resolveLocalOmsiDependencies(cfgName:string,cfgBytes:ArrayBuffer,encoding:'utf-8'|'windows-1252',files:{path:string;size:number;read:()=>Promise<ArrayBuffer>}[],isCurrent?:()=>boolean):Promise<DependencyReport>;
