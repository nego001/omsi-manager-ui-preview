// Test-only state machine. Human observations are not kernel attestation.
export function createAutoGraphicalSession(){
 const phases=['open','visible','keyboard','scale'];
 let index=0,failed=false;
 return {
  phase:()=>failed?'failed':phases[index]??'complete',
  reject(){failed=true;return 'failed';},
  advance(action,alive){
   if(failed||index>=phases.length||action!==phases[index]||alive!==true){failed=true;throw Error('AUTO_GRAPHICAL_STEP_REFUSED');}
   index++;return phases[index]??'complete';
  },
  report(desktop,session,processMatched,observedOutcome){
   if(failed||index!==phases.length||processMatched!==true)throw Error('AUTO_GRAPHICAL_INCOMPLETE');
   return {...observedOutcome({desktop,session,visible:true,keyboardNavigation:true,scaleReadable:true,processAlive:true}),
    schema:'NEGRESCO_AUTO_GRAPHICAL_V1',sampledExecutableMatched:true,windowOwnershipVerified:false,
    fullElectronSandboxCertified:false,originalGateWaived:false,releaseAuthorized:false,gameOperationsEnabled:false};
  }
 };
}
export function birthMarker(text){
 if(typeof text!=='string'||text.length>8192)throw Error('INVALID_PROC_STAT');
 const end=text.lastIndexOf(')');
 const fields=text.slice(end+2).trim().split(/\s+/);
 if(end<0||!/^[0-9]+$/.test(fields[19]??''))throw Error('INVALID_PROC_STAT');
 return fields[19];
}
export function sameProcessSample(a,b){
 return Boolean(a&&b&&typeof a.birth==='string'&&/^\d+$/.test(a.birth)&&a.birth===b.birth&&
  typeof a.dev==='string'&&a.dev===b.dev&&typeof a.ino==='string'&&a.ino===b.ino);
}
