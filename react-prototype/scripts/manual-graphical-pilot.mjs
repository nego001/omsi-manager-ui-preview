// Interactive desktop lab only. Uses the real native picker; no game paths.
import {access,lstat,mkdtemp,mkdir,readFile,realpath,rm,writeFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {_electron as electron} from 'playwright';
import * as contracts from './manual-wayland-portal-contract.mjs';
import {verifyHomeLayout} from './desktop-layout-contract.mjs';
import {graphicalPickerSession,validateGraphicalReport} from './manual-graphical-contract.mjs';
const {diagnose}=createRequire(import.meta.url)('./linux-session-diagnostics.cjs');
const args=process.argv.slice(2);
const desktop=contracts.requestedDesktop(args);
const forbidden=['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','ELECTRON_DISABLE_SANDBOX'];
if(!contracts.gate({platform:process.platform,uid:process.getuid?.(),args,env:process.env,
 stdinTTY:process.stdin.isTTY,stdoutTTY:process.stdout.isTTY})||
 forbidden.some(k=>Object.hasOwn(process.env,k))){
 console.error('GRAPHICAL_PILOT_REFUSED: interactive non-root desktop required');
 process.exitCode=3;
}else await run();
function sha(b){return createHash('sha256').update(b).digest('hex');}
function bounded(task,ms=480000){
 let timer;
 return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('interaction-timeout')),ms);})])
  .finally(()=>clearTimeout(timer));
}
async function run(){
 let app,root,stage='preflight',result;
 try{
  const session=process.env.XDG_SESSION_TYPE, host=await diagnose();
  if(host.desktopFamily!==desktop||host.session!==session||
     (session==='wayland'&&host.waylandSocket!=='available'))throw Error('session-refused');
  const dir=resolve('release/OMSI-Manager-Preview-linux-x64');
  const executable=join(dir,'OMSI-Manager-Preview');
  for(const file of [executable,join(dir,'OMSI-Manager-Preview.sh')]){
   const st=await lstat(file);
   if(!st.isFile()||st.isSymbolicLink()||await realpath(file)!==file)throw Error('package-layout');
   await access(file,constants.X_OK);
  }
  root=await mkdtemp(join(tmpdir(),'negresco-graphical-fixture-'));
  const fixture=join(root,'omsi-synthetic-portal-test');
  await mkdir(join(fixture,'Vehicles','Test Bus'),{recursive:true,mode:0o700});
  await mkdir(join(fixture,'maps','Test Map'),{recursive:true,mode:0o700});
  const sentinel=join(fixture,'Vehicles','Test Bus','test.bus');
  await writeFile(sentinel,'SYNTHETIC ONLY - DO NOT MODIFY\n',{flag:'wx',mode:0o600});
  const before=sha(await readFile(sentinel));
  stage='launch';
  app=await electron.launch({chromiumSandbox:true,executablePath:executable,
   args:[session==='wayland'?'--ozone-platform=wayland':'--ozone-platform=x11'],
   cwd:dirname(executable),env:{...process.env,OMSI_MANAGER_DEV_PREVIEW:'0',
    OMSI_MANAGER_NATIVE_WAYLAND:session==='wayland'?'1':'0'},timeout:90000});
  const win=await app.firstWindow();
  await win.getByRole('heading',{name:'Seu universo de simulação, organizado.'}).waitFor({timeout:30000});
  stage='security-layout';
  const native=await app.evaluate(({app})=>({packaged:app.isPackaged,ozone:app.commandLine.getSwitchValue('ozone-platform')}));
  const security=await win.evaluate(()=>({mode:window.omsiPreview?.mode,node:typeof window.require,
   inspect:window.omsiPreview?.capabilities?.inspectDirectories,install:window.omsiPreview?.capabilities?.installMods,
   remove:window.omsiPreview?.capabilities?.uninstallMods,execute:window.omsiPreview?.capabilities?.executeCommands}));
  contracts.validateSecurity({...native,...security},session);
  const layout=await verifyHomeLayout(win);
  stage='native-graphical-interaction';
  // Attach the rejection handler immediately. No pending page.evaluate while waiting for stdin.
  const observations=await bounded(app.evaluate(graphicalPickerSession,fixture));
  stage='verify-fixture';
  result=validateGraphicalReport({session,desktop,observations,fixture,layout,
   fixtureUnchanged:sha(await readFile(sentinel))===before,
   advertised:host.portalFileChooserInterface==='advertised'},contracts);
 }catch{
  process.exitCode=4;
  result={schema:'NEGRESCO_GRAPHICAL_PILOT_V1',result:'NOT_VERIFIED',stage,
   fullElectronSandboxCertified:false,originalGateWaived:false,releaseAuthorized:false,gameOperationsEnabled:false};
 }finally{
  console.log('NEGRESCO_GRAPHICAL_REPORT',JSON.stringify(result));
  if(app){
   await bounded(app.evaluate(({BrowserWindow,dialog},ok)=>{
    const win=BrowserWindow.getAllWindows()[0];
    if(!win||win.isDestroyed())return;
    return dialog.showMessageBox(win,{type:ok?'info':'warning',title:'Negresco Tools | Resultado do laboratório',
     message:ok?'Teste gráfico concluído':'Teste gráfico não verificado',
     detail:ok?'Cancelamento, seleção fictícia e preservação do arquivo confirmados. Não certifica o sandbox.':
       'O teste foi interrompido. Consulte a categoria do relatório no terminal. Nenhuma aprovação foi concedida.',
     buttons:['Fechar'],noLink:true});
   },result?.result==='PASS_MANUAL_VISUAL_ONLY'),60000).catch(()=>{});
   await app.close().catch(()=>{});
  }
  if(root)await rm(root,{recursive:true,force:true}).catch(()=>{process.exitCode=4;console.error('GRAPHICAL_FIXTURE_CLEANUP_NOT_VERIFIED');});
 }
}
