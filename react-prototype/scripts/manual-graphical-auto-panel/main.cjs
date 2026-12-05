'use strict';
// Lab-only panel, no production IPC or injected Electron target switches.
const {app,BrowserWindow,ipcMain}=require('electron');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const os=require('node:os');
let panel,child,root,model,contract,desktop,session,expected,identity,stage='preflight',busy=false,reported=false,finishing=false;
const page=path.join(__dirname,'index.html'), url=pathToFileURL(page).href;
const args=process.argv.slice(2);
const env=process.env;
const alive=()=>Boolean(child&&Number.isSafeInteger(child.pid)&&child.exitCode===null&&child.signalCode===null);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function publish(report){
 if(reported)return;reported=true;
 console.log('NEGRESCO_AUTO_GRAPHICAL_REPORT',JSON.stringify(report));
}
function fail(){
 model?.reject();
 publish({schema:'NEGRESCO_AUTO_GRAPHICAL_V1',result:'NOT_VERIFIED',stage,
  fullElectronSandboxCertified:false,originalGateWaived:false,releaseAuthorized:false,gameOperationsEnabled:false});
 process.exitCode=4;
 return {phase:'failed'};
}
async function sample(){
 if(!alive())return null;
 const pid=child.pid,base='/proc/'+pid;
 try{
  const a=contract.birthMarker(await fs.readFile(base+'/stat','utf8'));
  const e=await fs.stat(base+'/exe',{bigint:true});
  const b=contract.birthMarker(await fs.readFile(base+'/stat','utf8'));
  if(a!==b||!alive()||e.dev!==expected.dev||e.ino!==expected.ino)return null;
  return {birth:a,dev:String(e.dev),ino:String(e.ino)};
 }catch{return null;}
}
async function start(){
 const dir=path.resolve('release/OMSI-Manager-Preview-linux-x64');
 const launcher=path.join(dir,'OMSI-Manager-Auto'),binary=path.join(dir,'OMSI-Manager-Preview');
 for(const f of [launcher,binary]){
  const st=await fs.lstat(f);if(!st.isFile()||st.isSymbolicLink()||!(st.mode&0o111)||await fs.realpath(f)!==f)throw Error('PACKAGE_REFUSED');
 }
 const fd=await fs.open(launcher,'r');
 try{
  const header=Buffer.alloc(4);const n=await fd.read(header,0,4,0);
  if(n.bytesRead!==4)throw Error('HEADER_REFUSED');
  contract.validateAutoExecutable({regular:true,symlink:false,executable:true,header:[...header]});
 }finally{await fd.close();}
 expected=await fs.stat(binary,{bigint:true});
 root=await fs.mkdtemp(path.join(os.tmpdir(),'negresco-auto-graphical-'));
 for(const n of ['config','cache','data'])await fs.mkdir(path.join(root,n),{mode:0o700});
 if(finishing)throw Error('OPERATOR_STOPPED');
 child=spawn(launcher,[],{cwd:dir,detached:true,stdio:'ignore',shell:false,env:{...env,
  OMSI_MANAGER_DEV_PREVIEW:'0',XDG_CONFIG_HOME:path.join(root,'config'),XDG_CACHE_HOME:path.join(root,'cache'),XDG_DATA_HOME:path.join(root,'data')}});
 child.once('error',()=>{if(!finishing&&!reported){fail();if(panel&&!panel.isDestroyed())panel.webContents.send('auto-lab:state',{phase:'failed'});}});
 child.once('exit',()=>{if(!finishing&&!reported){fail();if(panel&&!panel.isDestroyed())panel.webContents.send('auto-lab:state',{phase:'failed'});}});
 for(let i=0;i<100;i++){
  if(!alive()||finishing)throw Error('AUTO_EXITED');
  const s=await sample();if(s){identity=s;return;}
  await wait(100);
 }
 throw Error('AUTO_EXEC_NOT_OBSERVED');
}
async function finish(){
 if(finishing)return;finishing=true;
 if(!reported)fail();
 // A pending start must observe finishing before spawning. Let it unwind
 // before removing temporary directories or exiting the controller.
 for(let i=0;i<150&&busy;i++)await wait(100);
 if(busy){process.exitCode=4;console.error('AUTO_GRAPHICAL_STEP_CLEANUP_NOT_VERIFIED');}
 if(alive()){
  try{process.kill(-child.pid,'SIGTERM');}catch{}
  for(let i=0;i<30&&alive();i++)await wait(100);
 }
 if(alive()){console.error('AUTO_GRAPHICAL_CLEANUP_NOT_VERIFIED');process.exitCode=4;}
 else if(root&&!busy)await fs.rm(root,{recursive:true,force:true}).catch(()=>{process.exitCode=4;console.error('AUTO_GRAPHICAL_CLEANUP_NOT_VERIFIED');});
 app.exit(process.exitCode??0);
}
async function main(){
 const legacy=await import('../manual-auto-launch-contract.mjs');
 const state=await import('../manual-graphical-auto-contract.mjs');
 contract={...legacy,...state};desktop=legacy.autoPilotDesktop(args);session=env.XDG_SESSION_TYPE;
 if(!legacy.autoPilotGate({platform:process.platform,uid:process.getuid?.(),args,env,
  stdinTTY:process.stdin.isTTY,stdoutTTY:process.stdout.isTTY})||
  ['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','ELECTRON_DISABLE_SANDBOX'].some(k=>Object.hasOwn(env,k))||
  ['no-sandbox','disable-setuid-sandbox','disable-seccomp-filter-sandbox','no-zygote','single-process','disable-web-security'].some(k=>app.commandLine.hasSwitch(k))){
  process.exitCode=3;console.error('AUTO_GRAPHICAL_PANEL_REFUSED');app.exit(3);return;
 }
 model=state.createAutoGraphicalSession();
 await app.whenReady();
 panel=new BrowserWindow({width:500,height:430,minWidth:340,minHeight:300,title:'Negresco | Laboratório Auto',
  autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,
   contextIsolation:true,nodeIntegration:false,webSecurity:true}});
 panel.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 panel.webContents.on('will-navigate',e=>e.preventDefault());
 panel.webContents.session.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
 panel.webContents.session.setPermissionCheckHandler(()=>false);
 ipcMain.handle('auto-lab:step',async(event,action)=>{
  if(finishing||!panel||panel.isDestroyed()||event.sender!==panel.webContents||
   event.senderFrame!==panel.webContents.mainFrame||event.senderFrame.url!==url)return {phase:'failed'};
  if(action==='finish'){void finish();return {phase:'closing'};}
  if(busy||reported||action!==model.phase())return {phase:model.phase()};
  busy=true;stage=action;
  try{
   if(action==='open')await start();
   const matched=state.sameProcessSample(identity,await sample());
   if(finishing)throw Error('OPERATOR_STOPPED');
   const phase=model.advance(action,matched);
   if(phase==='complete')publish(model.report(desktop,session,matched,legacy.observedOutcome));
   return {phase};
  }catch{return fail();}
  finally{busy=false;}
 });
 panel.on('close',e=>{if(!finishing){e.preventDefault();void finish();}});
 await panel.loadFile(page);
}
process.once('SIGINT',()=>void finish());process.once('SIGTERM',()=>void finish());
main().catch(()=>{fail();void finish();});
