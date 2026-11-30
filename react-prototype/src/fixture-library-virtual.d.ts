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
 type Corpus={scope:'synthetic-fixture';diagnostic:Diagnostic;provenance:{sourceKind:'fixed-fixture-buffers';sourceDigest:string;inventoryDigest:string;analysisDigest:string;snapshotId:string;sourceAuthenticityVerified:false;author:null;version:null;mediaStatus:'not-inspected'};categoryCandidate:'vehicle';categoryBasis:'fixture-layout';inventoryDigest:string;analysisDigest:string;projectionDigest:string;files:number;bytes:number;variants:{id:string;reachableFiles:number;unmatchedReferences:number;unreadableFiles:number;sharedFiles:number}[];references:{id:number;reference:string;status:string;from:string;variants:string[]}[];unreadable:{path:string;variants:string[]}[];sharedFiles:number;unreachedFiles:number;realReadsPerformed:false;compatibilityVerified:false;scriptsExecuted:false;operationsEnabled:false};
 type ScsCorpus={scope:'synthetic-fixture';diagnostic:Diagnostic;formatFamily:'scs-definition';possibleGames:Game[];gameIdentified:false;categoryCandidate:null;sourceDigest:string;evidenceDigest:string;graphDigest:string;projectionDigest:string;sourceAuthenticityVerified:false;author:null;version:null;mediaStatus:'not-inspected';files:number;bytes:number;roots:string[];summary:{errors:number;warnings:number;unknown:number;findings:number};findings:{id:string;code:string;severity:'error'|'warning'|'unknown';origins:string[];reference:string|null;affectedRoots:string[];occurrences:number}[];compatibilityVerified:false;realReadsPerformed:false;operationsEnabled:false};
 const value:{scope:'synthetic-fixture';operationsEnabled:false;history:{schemaVersion:3;recordedOccurrences:number;historyComplete:boolean;snapshotCount:number};views:Record<string,{matchedCount:number;entries:Entry[]}[]>;details:Record<string,Analysis[]>;comparisons:Record<string,Comparison[]>;diagnostics:Record<string,Diagnostic>;omsiCorpus:Corpus;scsCorpus:ScsCorpus};
 export default value;
}
