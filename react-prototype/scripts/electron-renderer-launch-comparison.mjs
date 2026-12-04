// CI-only comparative observation; not runtime admission or sandbox certification.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,stat,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {_electron as electron} from 'playwright';
import {beginM50ProcessPair,finishM50ProcessPair} from './auto-x11-m50-process-continuity.mjs';
import {observeRendererThreadRoles} from './electron-renderer-thread-observation.mjs';
import {observeRendererThreadGroup,classifyWindowSecuritySample} from './electron-renderer-thread-group.mjs';
import {probeM49RendererPrivilegeStatus} from './auto-x11-m49-renderer-privilege.mjs';
import {matchedTabMetricPair} from './electron-renderer-identity-review.mjs';
import {reviewRoleControls} from './electron-renderer-role-controls.mjs';
import {verifyEvidence} from './electron-build-identity.mjs';

const main=async()=>{
 assert.equal(process.platform,'linux');
 assert.ok(process.getuid()>0 && process.env.GITHUB_ACTIONS==='true' && process.env.CI==='true');
 assert.equal(process.argv.length,3);
 const stock=await realpath(process.argv[2]);
 const packagedRoot=resolve('release/OMSI-Manager-Preview-linux-x64');
 const packaged=join(packagedRoot,'OMSI-Manager-Preview');
 const archive=join(packagedRoot,'resources/app.asar');
 await verifyEvidence(packagedRoot,'45.5.0');
 assert.ok(stock.endsWith('/stock/electron') && stock!==packaged);
 const root=await mkdtemp(join(tmpdir(),'negresco-argv-comparison-'));
 const rows=[];
 const sameFile=async(pid,expected)=>{
  const [a,b]=await Promise.all([stat('/proc/'+pid+'/exe'),stat(expected)]);
  return a.isFile()&&b.isFile()&&a.dev===b.dev&&a.ino===b.ino;
 };
 const sample=app=>app.evaluate(({BrowserWindow,app})=>{
  const wc=BrowserWindow.getAllWindows()[0]?.webContents;
  const pid=wc?.getOSProcessId();
  const all=app.getAppMetrics().map(m=>({pid:m.pid,type:m.type,creationTime:m.creationTime}));
  return {mainPid:process.pid,pid,metrics:all.filter(m=>m.pid===pid),all};
 });
 const pair=s=>({mainPid:s.mainPid,pid:s.pid,metrics:s.metrics});
 async function run(label,stockMode){
  const isolated=join(root,label);
  await mkdir(isolated,{mode:0o700});
  const env={OMSI_MANAGER_DEV_PREVIEW:'0',HOME:isolated,USER:process.env.USER??'runner',
   XDG_CONFIG_HOME:join(isolated,'config'),XDG_DATA_HOME:join(isolated,'data'),
   XDG_CACHE_HOME:join(isolated,'cache'),XDG_RUNTIME_DIR:join(isolated,'runtime')};
  for(const k of ['PATH','DISPLAY','XAUTHORITY','LANG','LC_ALL','TZ'])if(process.env[k])env[k]=process.env[k];
  await mkdir(env.XDG_RUNTIME_DIR,{mode:0o700});
  let application;
  let stage='launch';
  try{
   const executable=stockMode?stock:packaged;
   application=await electron.launch({chromiumSandbox:true,executablePath:executable,
    args:stockMode?[archive]:[],cwd:isolated,env,timeout:45000});
   stage='same-app';
   const info=await application.evaluate(({app})=>({path:app.getAppPath(),packaged:app.isPackaged,
    electron:process.versions.electron,chrome:process.versions.chrome,node:process.versions.node}));
   assert.equal(await realpath(info.path),await realpath(archive));
   assert.equal(info.electron,'45.5.0');assert.equal(info.chrome,'156.0.8078.109');assert.equal(info.node,'24.22.3');
   const page=await application.firstWindow();
   await page.getByRole('heading',{name:'Seu universo de simulação, organizado.'}).waitFor({timeout:20000});
   stage='process-observation';
   const before=await sample(application);
   assert.ok(matchedTabMetricPair(pair(before),pair(before)));
   const proof=await beginM50ProcessPair(before.mainPid,before.pid);
   const [mainMatch,rendererMatch,roles,group,privileges]=await Promise.all([
    sameFile(before.mainPid,executable),sameFile(before.pid,executable),
    observeRendererThreadRoles(before.mainPid,before.pid),
    observeRendererThreadGroup(before.pid),probeM49RendererPrivilegeStatus(before.pid)]);
   const prefs=await application.evaluate(({BrowserWindow,app})=>{
    const p=BrowserWindow.getAllWindows()[0]?.webContents.getLastWebPreferences()??{};
    return {sandbox:p.sandbox??null,contextIsolation:p.contextIsolation??null,nodeIntegration:p.nodeIntegration??null,
     webSecurity:p.webSecurity??null,bypassSwitches:['no-sandbox','disable-setuid-sandbox','disable-seccomp-filter-sandbox','no-zygote','single-process','disable-web-security'].map(k=>app.commandLine.hasSwitch(k))};
   });
   const configuration=classifyWindowSecuritySample(prefs);
   const surface=await page.evaluate(()=>({nodeRequireAbsent:typeof window.require==='undefined',nodeProcessAbsent:typeof window.process==='undefined'}));
   const after=await sample(application);
   const continuity=await finishM50ProcessPair(proof,after.mainPid,after.pid);
   assert.ok(matchedTabMetricPair(pair(before),pair(after)));
   assert.ok(mainMatch&&rendererMatch&&await sameFile(after.mainPid,executable)&&await sameFile(after.pid,executable));
   assert.ok(continuity.opaqueOneTimeProofConsumed);
   const controls=reviewRoleControls(before.mainPid,before.pid,before.all,after.all);
   const positive=configuration.preferencesMatched===true&&configuration.knownMainBypassSwitchPresent===false&&
    surface.nodeRequireAbsent&&surface.nodeProcessAbsent&&roles.main.birthMatched&&roles.renderer.birthMatched&&
    roles.renderer.title.shape!=='unavailable'&&roles.category!=='conflicting-role-or-bypass-marker'&&
    roles.renderer.seccomp==='filter'&&roles.renderer.noNewPrivs==='enabled'&&
    group.category==='all-sampled-threads-restricted'&&controls.category==='observed-nonrenderer-metric-controls-refused'&&
    privileges.effectiveCapabilities==='none'&&privileges.permittedCapabilities==='none'&&privileges.ambientCapabilities==='none';
   return {label,status:positive?'observed':'controls-incomplete',appPathMatched:true,packagedFlag:info.packaged,
    versionMatched:true,executableInodesMatched:true,metricAndBirthContinuityMatched:true,
    commandLineTitle:roles.renderer.title,seccomp:roles.renderer.seccomp,noNewPrivs:roles.renderer.noNewPrivs,
    threadGroupCategory:group.category,sampledThreads:group.sampledThreads,restrictedThreads:group.restrictedThreads,
    roleControls:controls.controls,preferencesMatched:configuration.preferencesMatched,
    rendererNodeSurfaceRestricted:surface.nodeRequireAbsent&&surface.nodeProcessAbsent,
    privilegeCategories:privileges};
  }catch{return {label,status:'unavailable',stage};}
  finally{if(application)await application.close();}
 }
 try{
  for(const [label,mode] of [['stock-before',true],['packaged',false],['stock-after',true]])rows.push(await run(label,mode));
  const complete=rows.every(row=>row.status==='observed');
  const shape=complete?rows.map(row=>row.commandLineTitle.shape):[];
  const category=!complete?'incomplete':shape[0]!==shape[2]?'stock-controls-disagree':shape[0]===shape[1]?'same-title-shape':'different-title-shape';
  console.log('NEGRESCO_STOCK_PACKAGED_LAUNCH_COMPARISON',JSON.stringify({schema:'NEGRESCO_STOCK_PACKAGED_LAUNCH_COMPARISON_V1',
   category,observations:rows,sameAppArchiveUsed:complete,originalGateWaived:false,rendererIdentityCertified:false,
   independentSignatureVerified:false,fullElectronSandboxCertified:false,hostPolicyChanged:false,operationsEnabled:false}));
  if(!complete||category==='stock-controls-disagree')throw Error('COMPARISON_INCOMPLETE');
 }finally{await rm(root,{recursive:true,force:true});}
};
main().catch(()=>{console.error('NEGRESCO_STOCK_PACKAGED_LAUNCH_COMPARISON_REFUSED');process.exitCode=1;});
