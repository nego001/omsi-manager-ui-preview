// Test-only native graphical pilot. This function is serialized by Playwright
// into the trusted main process; keep it self-contained. Never package it.
export async function graphicalPickerSession({BrowserWindow,dialog},fixture){
 const windows=BrowserWindow.getAllWindows();
 if(windows.length!==1||windows[0].isDestroyed())throw Error('window-unavailable');
 const win=windows[0], original=dialog.showOpenDialog;
 let phase='idle', calls=0, rejected=false;
 const ask=async(message,detail,positive='Continuar')=>{
  const answer=await dialog.showMessageBox(win,{type:'question',title:'Negresco Tools | Laboratório gráfico',
   message,detail,buttons:[positive,'Interromper'],defaultId:1,cancelId:1,noLink:true});
  if(answer.response!==0)throw Error('operator-declined');
 };
 // Forward ONLY the real native dialog result for the synthetic directory.
 // Outside an armed step all directory requests are denied before inspection.
 dialog.showOpenDialog=async(parent,options)=>{
  if(phase==='idle'||parent!==win||++calls!==1||
     !Array.isArray(options?.properties)||!options.properties.includes('openDirectory')||
     options.properties.includes('openFile')){
    rejected=true;return {canceled:true,filePaths:[]};
  }
  const result=await original.call(dialog,parent,{...options,defaultPath:fixture,
   title:phase==='cancel'?'Etapa 1/2 — clique em Cancelar':'Etapa 2/2 — selecione a pasta fictícia indicada'});
  if(result?.canceled===true&&Array.isArray(result.filePaths)&&result.filePaths.length===0)return result;
  if(phase==='select'&&result?.canceled===false&&Array.isArray(result.filePaths)&&
     result.filePaths.length===1&&result.filePaths[0]===fixture)return result;
  rejected=true;return {canceled:true,filePaths:[]};
 };
 async function step(next){
  if(win.isDestroyed()||rejected)throw Error('interaction-refused');
  phase=next;calls=0;
  try{
   const result=await win.webContents.executeJavaScript("window.omsiPreview.inspectGame('omsi')");
   if(calls!==1||rejected)throw Error('unexpected-native-choice');
   if(next==='cancel'&&result?.status!=='cancelled')throw Error('cancel-not-verified');
   if(next==='select'&&(result?.status!=='ok'||result?.folderName!=='omsi-synthetic-portal-test'))
    throw Error('selection-not-verified');
   return result;
  }finally{phase='idle';}
 }
 try{
  await ask('Etapa 1 de 2 — Cancelamento',
   'Uma janela real de seleção será aberta. Clique em Cancelar. Não feche o aplicativo.');
  const cancel=await step('cancel');
  await ask('Cancelamento recebido. Você viu o seletor nativo?',
   'Confirme somente se viu a janela de seleção e clicou em Cancelar. A próxima janela abre na pasta de teste.',
   'Sim, vi a janela');
  await ask('Etapa 2 de 2 — Pasta fictícia',
   'A pasta de teste foi criada automaticamente. Selecione apenas a pasta omsi-synthetic-portal-test. Se aparecer outra pasta, interrompa.');
  const selection=await step('select');
  await ask('Seleção recebida. Você viu o segundo seletor?',
   'Confirme somente se a janela nativa apareceu e você selecionou a pasta fictícia.',
   'Sim, vi a janela');
  if(rejected||win.isDestroyed())throw Error('interaction-refused');
  return {cancel,selection,operatorObservedBoth:true,nativeDialogCalls:2};
 }finally{
  // No test hook survives this session.
  dialog.showOpenDialog=original;
 }
}
export function validateGraphicalReport({session,desktop,observations,fixture,fixtureUnchanged,layout,advertised},contracts){
 if(!observations||observations.operatorObservedBoth!==true||observations.nativeDialogCalls!==2||
    fixtureUnchanged!==true||!['wayland','x11'].includes(session)||
    !['hyprland','kde','gnome'].includes(desktop)||!layout||layout.readOnly!==true)
  throw Error('graphical-evidence-incomplete');
 contracts.validateCancel(observations.cancel);
 contracts.validateSelection(observations.selection,'omsi-synthetic-portal-test');
 if(JSON.stringify(observations).includes(fixture)||JSON.stringify(observations).includes(fixture.slice(0,fixture.lastIndexOf('/'))))
  throw Error('renderer-path-leak');
 return Object.freeze({schema:'NEGRESCO_GRAPHICAL_PILOT_V1',result:'PASS_MANUAL_VISUAL_ONLY',
  desktopFamily:desktop,session,nativeChooserManuallyObserved:true,realNativeDialogCalls:2,
  cancellationVerified:true,syntheticSelectionVerified:true,syntheticFixtureUnchanged:true,
  fileChooserInterfaceAdvertised:advertised===true,portalBackendVerified:false,
  viewport:layout.viewport,deviceScaleFactor:layout.scale,readOnly:true,
  fullElectronSandboxCertified:false,originalGateWaived:false,releaseAuthorized:false,gameOperationsEnabled:false});
}
