declare module 'virtual:negresco-fixture-library' {
 type Game='omsi'|'ets2'|'ats';
 type Status='probable'|'unknown'|'ambiguous'|'incomplete'|'blocked'|'multiple-snapshots';
 type Entry={sourceDigest:string;status:Status;gameCandidate:Game|null;occurrences:number;analysisCount:number};
 type Analysis={snapshotId:string;status:Exclude<Status,'multiple-snapshots'>;gate:'fixture-pass'|'fixture-refused'|'fixture-incomplete';gameCandidate:Game|null;occurrences:number;missingModules:string[];
 observations:{moduleId:string;ruleVersion:string;state:'complete'|'incomplete'|'blocked';evidence:{game:Game;signal:'format-specific'|'structural'|'declared'|'filename'}[]}[];compatibility:'unknown';installation:'not-verified'};
 const value:{scope:'synthetic-fixture';operationsEnabled:false;views:Record<string,{matchedCount:number;entries:Entry[]}[]>;details:Record<string,Analysis[]>};
 export default value;
}
