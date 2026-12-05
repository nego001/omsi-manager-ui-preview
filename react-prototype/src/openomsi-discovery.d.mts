export const MAX_DISCOVERY_REPORT_BYTES:number;
export type DiscoveryReport=Readonly<{schema:'NEGRESCO_OPENOMSI_DISCOVERY_V1';host:'linux'|'win32';binary:Readonly<{name:'openomsi'|'openomsi.exe';format:'elf64'|'pe64'|'unrecognized';architecture:'x64'|'arm64'|null;headerBytes:number;hostMatch:boolean;executeBit:boolean|null}>;content:Readonly<{omsiExe:'observed'|'missing'|'refused';maps:'observed'|'missing'|'refused';vehicles:'observed'|'missing'|'refused'}>;runtimeStarted:false;versionVerified:false;liveTelemetryVerified:false;installationVerified:false}>;
export function inspectOpenOmsiHeader(bytes:ArrayBuffer):Readonly<{format:DiscoveryReport['binary']['format'];architecture:DiscoveryReport['binary']['architecture']}>;
export function parseOpenOmsiDiscovery(text:string):DiscoveryReport;
