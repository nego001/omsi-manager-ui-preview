import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateWfpObservation} from './windows-wfp-observation.mjs';
if(process.platform!=='win32')throw Error('WINDOWS_ONLY');
const script=fileURLToPath(new URL('../native-lab/negresco-windows-wfp-observation.ps1',import.meta.url));
const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',script],{encoding:'utf8',timeout:90000,maxBuffer:4096,windowsHide:true});
if(p.error||p.status!==0||p.stderr){const category=/^NEGRESCO_WINDOWS_WFP_OBSERVATION_REFUSED:[A-Za-z0-9:-]{1,120}\s*$/.test(p.stderr??'')?p.stderr.trim():'WINDOWS_WFP_OBSERVATION_EXECUTION_REFUSED';throw Error(category);}
console.log('NEGRESCO_WINDOWS_WFP_OBSERVATION '+JSON.stringify(validateWfpObservation(JSON.parse(p.stdout))));
