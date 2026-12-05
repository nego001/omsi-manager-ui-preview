// R05.3F — connect existing consent, admission and publication LABS; no packaged IPC.
import {createAudioExportAdmissionLab} from './local-audio-ipc-admission-lab.mjs';
import {createAudioSaveConsentController} from './local-audio-save-consent-lab.mjs';
import {rehearseNativeWavPublication} from './local-native-audio-export-lab.mjs';
import {createHash} from 'node:crypto';
export function createIntegratedAudioExportLab({trustedRoot,confirmCopy,showSaveDialog,now,ttlMs}){
 if(typeof confirmCopy!=='function'||typeof showSaveDialog!=='function')throw Error('INTEGRATED_AUDIO_EXPORT_REFUSED');
 return createAudioExportAdmissionLab({now,ttlMs,confirm:confirmCopy,publish:async ({bytes,sha256,isCurrent,signal})=>
  rehearseNativeWavPublication({trustedRoot,bytes,expectedSha256:sha256,isCurrent,choose:async selection=>{
   const dialog=createAudioSaveConsentController({trustedTarget:selection.defaultPath,showSaveDialog,publication:true});
   const approved=await dialog({kind:'wav-copy',bytes:bytes.byteLength,sha256},signal);
   if(!isCurrent())throw Error('INTEGRATED_AUDIO_EXPORT_REFUSED');
   return approved?selection.defaultPath:null;
  }})
 });
}
export function selectedAudioRequest(bytes){
 if(!(bytes instanceof ArrayBuffer))throw Error('INTEGRATED_AUDIO_EXPORT_REFUSED');
 return {kind:'wav-copy',bytes,sha256:createHash('sha256').update(new Uint8Array(bytes)).digest('hex')};
}
