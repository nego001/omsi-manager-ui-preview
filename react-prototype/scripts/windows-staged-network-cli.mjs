import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateStagedNetworkObservation} from './windows-staged-network.mjs';
if(process.platform!=='win32')throw Error('WINDOWS_ONLY');
const script=fileURLToPath(new URL('../native-lab/negresco-windows-staged-network.ps1',import.meta.url));
const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',script],{encoding:'utf8',timeout:120000,maxBuffer:4096,windowsHide:true});
if(p.error||p.status!==0||p.stderr){const category=/^NEGRESCO_WINDOWS_STAGED_NETWORK_REFUSED:[A-Za-z0-9:-]{1,120}\s*$/.test(p.stderr??'')?p.stderr.trim():'WINDOWS_STAGED_NETWORK_EXECUTION_REFUSED';throw Error(category);}
console.log('NEGRESCO_WINDOWS_STAGED_NETWORK_OBSERVATION '+JSON.stringify(validateStagedNetworkObservation(JSON.parse(p.stdout))));
