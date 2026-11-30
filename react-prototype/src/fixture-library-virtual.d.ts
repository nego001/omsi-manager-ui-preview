declare module 'virtual:negresco-fixture-library' {
 type Game='omsi'|'ets2'|'ats';
 type Status='probable'|'unknown'|'ambiguous'|'incomplete'|'blocked'|'multiple-snapshots';
 type Entry={sourceDigest:string;status:Status;gameCandidate:Game|null;occurrences:number;analysisCount:number};
 const value:{scope:'synthetic-fixture';operationsEnabled:false;views:Record<string,{matchedCount:number;entries:Entry[]}[]>};
 export default value;
}
