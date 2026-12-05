import {resolve,join} from 'node:path';
import {writeFile,chmod,copyFile,constants} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const execFileAsync=promisify(execFile);
import {packager} from '@electron/packager';
import {writeBuildManifest} from './portable-build-manifest.mjs';
import boundary from './m101-runtime-boundary.cjs';
import {installedVersion,writeEvidence} from './electron-build-identity.mjs';

// Read-only Linux desktop preview. This is not a service, installer, Wine/
// Proton integration or an authorisation to modify any game installation.
if(process.platform!=='linux')throw new Error('Linux package requires Linux host');
const root=resolve('.');
const exactElectronVersion=await installedVersion(root);
const bundled=await packager({
 electronVersion:exactElectronVersion,
 dir:root,
 name:'OMSI-Manager-Preview',
 platform:'linux',
 arch:'x64',
 out:resolve('release'),
 overwrite:true,
 prune:true,
 asar:true,
 ignore:[
  /[/\\]electron[/\\][^/\\]+\.test\.cjs$/,
  /[/\\](tests|examples|scripts|native-lab|native-launcher|test-results|playwright-report|release)([/\\]|$)/,
  /[/\\](\.git|\.github)([/\\]|$)/
 ]
});
if(bundled.length!==1)throw new Error('Expected exactly one Linux portable package');
// A relocatable, opt-in Wayland launcher. Default follows Electron's runtime
// selection, without disabling its sandbox or requiring root privileges.
// No systemd unit, desktop registration or game-folder discovery is created.
const script=join(bundled[0],'OMSI-Manager-Preview.sh');
const launcher=[
 '#!/bin/sh',
 'set -eu',
 // This distributed entrypoint has NO public Electron CLI surface.
 // Prevent argument forwarding from injecting Chromium sandbox bypass switches.
 'if [ "$#" -ne 0 ]; then',
 '  printf "%s\\n" "OMSI Manager Preview: launcher arguments are not permitted." >&2',
 '  exit 3',
 'fi',
 // Electron can change execution mode via inherited environment variables.
 // Reject rather than silently accept unsafe runtime customization.
 'if [ "${ELECTRON_RUN_AS_NODE+x}" = "x" ] || [ "${NODE_OPTIONS+x}" = "x" ] || [ "${ELECTRON_DISABLE_SANDBOX+x}" = "x" ]; then',
 '  printf "%s\\n" "OMSI Manager Preview: inherited runtime options are not permitted." >&2',
 '  exit 3',
 'fi',
 'DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)',
 'if [ "${OMSI_MANAGER_NATIVE_WAYLAND:-0}" = "1" ]; then',
 '  exec "$DIR/OMSI-Manager-Preview" --ozone-platform=wayland',
 'fi',
 'exec "$DIR/OMSI-Manager-Preview"',
 ''
].join('\n');
await writeFile(script,launcher,{mode:0o755,flag:'wx'});
await chmod(script,0o755);
// Native ELF auto-launcher is compiled at packaging time only.
// End users need neither Node.js nor GCC to run the portable app.
await execFileAsync('cc',[
 '-std=c11','-O2','-Wall','-Wextra','-Werror','-fPIE','-pie',
 resolve('native-launcher/omsi-manager-auto.c'),
 '-o',join(bundled[0],'OMSI-Manager-Auto')
],{timeout:30000});
await chmod(join(bundled[0],'OMSI-Manager-Auto'),0o755);
console.log('M101_PACKAGED_BOUNDARY',JSON.stringify(boundary.auditPackagedRuntime(join(bundled[0],'resources','app.asar'))));
await writeBuildManifest(bundled[0],{platform:'linux'});
await writeEvidence(bundled[0],exactElectronVersion);
// Optional per-user XDG shortcut helper. The helper is copied alongside
// the ELF (not inside app.asar) and is NEVER executed during packaging.
await copyFile(resolve('scripts/linux-desktop-integration.cjs'),
 join(bundled[0],'OMSI-Manager-Desktop-Integration.cjs'),constants.COPYFILE_EXCL);
await copyFile(resolve('scripts/linux-session-diagnostics.cjs'),
 join(bundled[0],'OMSI-Manager-Linux-Diagnostics.cjs'),constants.COPYFILE_EXCL);
console.log('Linux read-only preview created at:',bundled[0]);
