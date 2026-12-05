// Launch a separate local sandboxed lab panel, not the product.
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {autoPilotGate} from './manual-auto-launch-contract.mjs';
const require=createRequire(import.meta.url);
const args=process.argv.slice(2);
if(!autoPilotGate({platform:process.platform,uid:process.getuid?.(),args,env:process.env,
 stdinTTY:process.stdin.isTTY,stdoutTTY:process.stdout.isTTY})||
 ['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','ELECTRON_DISABLE_SANDBOX'].some(k=>Object.hasOwn(process.env,k))){
 console.error('AUTO_GRAPHICAL_REFUSED');process.exitCode=3;
}else{
 const child=spawn(require('electron'),[resolve('scripts/manual-graphical-auto-panel'),...args],
  {shell:false,stdio:'inherit',cwd:process.cwd()});
 const stop=()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');};
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 child.once('error',()=>{process.exitCode=4;console.error('AUTO_GRAPHICAL_PANEL_NOT_VERIFIED');});
 child.once('exit',(code)=>{process.off('SIGINT',stop);process.off('SIGTERM',stop);process.exitCode=code??4;});
}
