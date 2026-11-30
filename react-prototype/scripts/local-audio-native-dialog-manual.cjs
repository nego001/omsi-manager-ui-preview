'use strict';
// Manual standalone Electron dialog laboratory; not packaged or registered in the app.
const {app,dialog}=require('electron');
const {assertSecureMainProcessStartup}=require('../electron/launch-argument-guard.cjs');
const {mkdtemp,rmdir,readdir}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {createDocumentEpochGate}=require('../electron/document-epoch-gate.cjs');
try{assertSecureMainProcessStartup(process.argv.slice(1),app.commandLine);}catch{process.exit(3);}
app.whenReady().then(async()=>{
 let root,exitCode=0;
 try{
  const {createAudioSaveConsentController}=await import('./local-audio-save-consent-lab.mjs');
  const {createAudioExportAdmissionLab}=await import('./local-audio-ipc-admission-lab.mjs');
  root=await mkdtemp(path.join(tmpdir(),'negresco-native-dialog-'));
  const target=path.join(root,'negresco-export.wav');
  const b=Buffer.alloc(48);b.write('RIFF');b.writeUInt32LE(40,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4,40);
  const request={kind:'wav-copy',bytes:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),sha256:createHash('sha256').update(b).digest('hex')};
  const epoch=createDocumentEpochGate(),proof=epoch.snapshot(),sender={};
  const gate=createAudioExportAdmissionLab({confirm:createAudioSaveConsentController({trustedTarget:target,showSaveDialog:options=>dialog.showSaveDialog(options)})});
  const prepared=gate.prepare(sender,epoch,proof,request);
  const result=await gate.consume(sender,epoch,proof,{ticket:prepared.ticket});
  if((await readdir(root)).length!==0)throw Error('Unexpected fixture output');
  console.log(JSON.stringify({scope:'manual-native-dialog-only',status:result.status,filesystemWritten:false,operationsEnabled:false}));
 }catch{console.error('NATIVE_AUDIO_DIALOG_MANUAL_REFUSED');exitCode=3;}
 finally{if(root)await rmdir(root).catch(()=>{});app.exit(exitCode);}
});
