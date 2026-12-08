import type {OmsiDraft} from './local-omsi-draft.mjs';
export type LocalOmsiExport=Readonly<{backup:ArrayBuffer;candidate:ArrayBuffer;backupName:string;candidateName:string;backupSha256:string;candidateSha256:string;changes:OmsiDraft['changes'];encoding:string;sourceModified:false;gameWriteAuthorized:false;simulatorCompatibilityVerified:false}>;
export function localCfgSha256(bytes:ArrayBuffer):Promise<string>;
export function prepareLocalOmsiExport(name:string,bytes:ArrayBuffer,encoding:'utf-8'|'windows-1252',patches:{line:number;value:string}[]):Promise<LocalOmsiExport>;
export function verifyLocalOmsiRecovery(bytes:ArrayBuffer,expectedHash:string):Promise<boolean>;
