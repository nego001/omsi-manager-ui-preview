import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateBlockingDiagnostic} from './windows-blocking-diagnostic.mjs';
if(process.platform!=='win32')throw Error('WINDOWS_ONLY');
const script=fileURLToPath(new URL('../native-lab/negresco-windows-blocking-diagnostic.ps1',import.meta.url));
const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',script],{encoding:'utf8',timeout:60000,maxBuffer:4096,windowsHide:true});
if(p.error||p.status!==0||p.stderr){const category=/^NEGRESCO_WINDOWS_BLOCKING_DIAGNOSTIC_REFUSED:[A-Za-z0-9:-]{1,120}\s*$/.test(p.stderr??'')?p.stderr.trim():'WINDOWS_BLOCKING_DIAGNOSTIC_EXECUTION_REFUSED';throw Error(category);}
const report=validateBlockingDiagnostic(JSON.parse(p.stdout));
console.log('NEGRESCO_WINDOWS_BLOCKING_OBSERVATION '+JSON.stringify(report));
