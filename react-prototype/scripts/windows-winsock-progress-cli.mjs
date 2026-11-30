import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateWinsockProgress} from './windows-winsock-progress.mjs';
if(process.platform!=='win32')throw Error('WINDOWS_ONLY');
const script=fileURLToPath(new URL('../native-lab/negresco-windows-winsock-progress.ps1',import.meta.url));
const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',script],{encoding:'utf8',timeout:60000,maxBuffer:4096,windowsHide:true});
if(p.error||p.status!==0||p.stderr){const category=/^NEGRESCO_WINDOWS_WINSOCK_PROGRESS_REFUSED:[A-Za-z0-9:-]{1,120}\s*$/.test(p.stderr??'')?p.stderr.trim():'WINDOWS_WINSOCK_PROGRESS_EXECUTION_REFUSED';throw Error(category);}
console.log('NEGRESCO_WINDOWS_WINSOCK_PROGRESS_OBSERVATION '+JSON.stringify(validateWinsockProgress(JSON.parse(p.stdout))));
