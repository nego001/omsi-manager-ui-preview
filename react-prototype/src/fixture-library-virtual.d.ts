declare module 'virtual:negresco-fixture-library' {
 type Game='omsi'|'ets2'|'ats';
 type Status='probable'|'unknown'|'ambiguous'|'incomplete'|'blocked'|'multiple-snapshots';
 type Entry={sourceDigest:string;status:Status;gameCandidate:Game|null;occurrences:number;analysisCount:number;historyComplete:boolean};
 type Analysis={snapshotId:string;status:Exclude<Status,'multiple-snapshots'>;gate:'fixture-pass'|'fixture-refused'|'fixture-incomplete';gameCandidate:Game|null;occurrences:number;historyComplete:boolean;missingModules:string[];
 observations:{moduleId:string;ruleVersion:string;state:'complete'|'incomplete'|'blocked';evidence:{game:Game;signal:'format-specific'|'structural'|'declared'|'filename'}[]}[];compatibility:'unknown';installation:'not-verified'};
 type Evidence={game:Game;signal:'format-specific'|'structural'|'declared'|'filename'};
 type Difference={moduleId:string;change:'absent'|'added'|'removed'|'changed'|'unchanged';beforeRule:string|null;afterRule:string|null;
 beforeState:'complete'|'incomplete'|'blocked'|null;afterState:'complete'|'incomplete'|'blocked'|null;
 ruleChanged:boolean;stateChanged:boolean;evidenceAdded:Evidence[];evidenceRemoved:Evidence[]};
 type Comparison={beforeSnapshotId:string;afterSnapshotId:string;beforeGate:Analysis['gate'];afterGate:Analysis['gate'];
 beforeStatus:Analysis['status'];afterStatus:Analysis['status'];beforeCandidate:Game|null;afterCandidate:Game|null;
 changedModuleCount:number;modules:Difference[];comparisonDigest:string};
 type Diagnostic=Pick<Analysis,'snapshotId'|'status'|'gameCandidate'|'gate'|'compatibility'|'missingModules'|'observations'>&{sourceDigest:string;operationsEnabled:false};
 const value:{scope:'synthetic-fixture';operationsEnabled:false;history:{schemaVersion:3;recordedOccurrences:number;historyComplete:boolean;snapshotCount:number};views:Record<string,{matchedCount:number;entries:Entry[]}[]>;details:Record<string,Analysis[]>;comparisons:Record<string,Comparison[]>;diagnostics:Record<string,Diagnostic>};
 export default value;
}
