'use strict';
// Manual real-WAV workflow, excluded from production archives. No renderer or game mutation.
const {app,dialog}=require('electron');
const {assertSecureMainProcessStartup}=require('../electron/launch-argument-guard.cjs');
const {mkdtemp,open,readdir}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const path=require('node:path');
const {createDocumentEpochGate}=require('../electron/document-epoch-gate.cjs');
try{assertSecureMainProcessStartup(process.argv.slice(1),app.commandLine);}catch{process.exit(3);}
app.whenReady().then(async()=>{
 let code=0;const epoch=createDocumentEpochGate();
 try{
  const {createIntegratedAudioExportLab,selectedAudioRequest}=await import('./local-audio-integrated-export-lab.mjs');
  const {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES}=await import('../src/local-pcm-wav.mjs');
  const selection=await dialog.showOpenDialog({title:'Selecione um WAV real para copiar (original somente leitura)',properties:['openFile','dontAddToRecent'],filters:[{name:'Áudio WAV PCM16',extensions:['wav']}]});
  if(selection.canceled){console.log('CANCELLED');return;}
  if(selection.filePaths.length!==1)throw Error('selection');
  const file=await open(selection.filePaths[0],'r');let bytes;
  try{
   const s=await file.stat();if(!s.isFile()||s.size<44||s.size>MAX_LOCAL_WAV_BYTES)throw Error('size');
   const b=Buffer.alloc(s.size);let at=0;while(at<b.length){const n=await file.read(b,at,b.length-at,at);if(n.bytesRead<=0)throw Error('read');at+=n.bytesRead;}
   const after=await file.stat();if(after.size!==s.size||after.mtimeMs!==s.mtimeMs||after.ctimeMs!==s.ctimeMs)throw Error('changed');
   bytes=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);inspectLocalPcmWav(bytes);
  }finally{await file.close();}
  const root=await mkdtemp(path.join(tmpdir(),'negresco-real-wav-lab-')),sender={},proof=epoch.snapshot();
  const gate=createIntegratedAudioExportLab({trustedRoot:root,confirmCopy:async meta=>{
   const result=await dialog.showMessageBox({type:'question',title:'Negresco — confirmar cópia isolada',message:'Criar uma cópia WAV verificada em pasta temporária?',detail:meta.bytes+' bytes. O arquivo de origem não será modificado.',buttons:['Cancelar','Continuar'],defaultId:0,cancelId:0,noLink:true});return result.response===1;
  },showSaveDialog:options=>dialog.showSaveDialog(options)});
  const ticket=gate.prepare(sender,epoch,proof,selectedAudioRequest(bytes));
  const receipt=await gate.consume(sender,epoch,proof,{ticket:ticket.ticket});
  console.log(JSON.stringify({scope:'manual-selected-real-wav',...receipt}));
  if(receipt.status==='verified-lab-copy'){
   const entries=await readdir(root);if(entries.length!==1)throw Error('unexpected output');
   console.log('Verified lab copy: '+path.join(root,entries[0],'negresco-export.wav'));
  }
 }catch{console.error('INTEGRATED_NATIVE_AUDIO_LAB_REFUSED');code=3;}
 finally{epoch.revoke();app.exit(code);}
});
