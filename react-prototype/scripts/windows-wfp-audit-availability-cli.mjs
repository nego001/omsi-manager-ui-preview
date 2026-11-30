import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewAuditAvailability,validateAuditAvailabilitySample} from './windows-wfp-audit-availability.mjs';
import {validateWfpObservation} from './windows-wfp-observation.mjs';
if(process.platform!=='win32')throw Error('WINDOWS_ONLY');
function invoke(name,timeout){
 const script=fileURLToPath(new URL('../native-lab/'+name,import.meta.url));
 const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',script],{encoding:'utf8',timeout,maxBuffer:8192,windowsHide:true});
 if(p.error||p.status!==0||p.stderr)throw Error('WINDOWS_AUDIT_AVAILABILITY_EXECUTION_REFUSED');
 return JSON.parse(p.stdout);
}
const probe=()=>validateAuditAvailabilitySample(invoke('negresco-windows-wfp-audit-availability.ps1',20000));
const before=probe();
const fixture=invoke('negresco-windows-wfp-observation.ps1',90000);
const after=probe();
const review=reviewAuditAvailability({before,after,fixture});
console.log('NEGRESCO_WINDOWS_WFP_OBSERVATION '+JSON.stringify(validateWfpObservation(fixture)));
console.log('NEGRESCO_WFP_AUDIT_AVAILABILITY_REVIEW '+JSON.stringify(review));
