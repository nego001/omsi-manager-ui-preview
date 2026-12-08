// R05.3D — native save-dialog consent adapter. No filesystem publication or IPC.
import path from 'node:path';
import {MAX_LOCAL_WAV_BYTES} from '../src/local-pcm-wav.mjs';
const refuse=()=>{throw Error('NATIVE_AUDIO_DIALOG_REFUSED');};
function own(o,k){const d=Object.getOwnPropertyDescriptor(o,k);return d&&Object.hasOwn(d,'value')?d.value:undefined;}
export function createAudioSaveConsentController({trustedTarget,showSaveDialog,publication=false}){
 if(typeof trustedTarget!=='string'||trustedTarget.length>32767||trustedTarget.includes('\0')||
    !path.isAbsolute(trustedTarget)||path.normalize(trustedTarget)!==trustedTarget||
    path.basename(trustedTarget)!=='negresco-export.wav'||typeof showSaveDialog!=='function'||typeof publication!=='boolean')refuse();
 let busy=false;
 return async function confirm(metadata,signal){
  if(busy||!signal||signal.aborted||!metadata||Object.getPrototypeOf(metadata)!==Object.prototype||
    Reflect.ownKeys(metadata).length!==3||own(metadata,'kind')!=='wav-copy'||
    !Number.isSafeInteger(own(metadata,'bytes'))||metadata.bytes<44||metadata.bytes>MAX_LOCAL_WAV_BYTES||
    typeof own(metadata,'sha256')!=='string'||!/^[a-f0-9]{64}$/.test(metadata.sha256))refuse();
  busy=true;
  try{
   // This is a native-owned fixed target, not a renderer-provided path.
   const options={title:publication?'Negresco Sound Studio — salvar cópia em pasta isolada':'Negresco Sound Studio — ensaio de exportação (sem gravação)',
    defaultPath:trustedTarget,buttonLabel:publication?'Salvar cópia isolada':'Confirmar cópia de teste',
    filters:[{name:'Áudio WAV',extensions:['wav']}],
    properties:process.platform==='win32'?['dontAddToRecent']:['showOverwriteConfirmation']};
   const result=await showSaveDialog(options);
   // The dialog may not be dismissible programmatically. Keep the slot busy until it settles.
   if(signal.aborted||!result||typeof result!=='object')refuse();
   const canceled=own(result,'canceled'),selected=own(result,'filePath');
   if(canceled===true&&(selected===undefined||selected===''))return false;
   if(canceled!==false||selected!==trustedTarget)refuse();
   return true;
  }catch{refuse();}finally{busy=false;}
 };
}
