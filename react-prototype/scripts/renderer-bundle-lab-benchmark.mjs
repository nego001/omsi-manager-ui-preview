// CI-only observational benchmark. No host policy changes or game access.
import assert from 'node:assert/strict';
import {cp,mkdtemp,mkdir,readFile,rm,realpath,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {_electron as electron} from 'playwright';
const {CI,GITHUB_ACTIONS,RUNNER_TEMP}=process.env;
assert.ok(CI==='true'&&GITHUB_ACTIONS==='true'&&process.platform==='linux'&&process.getuid?.()>0&&RUNNER_TEMP,'CI_ONLY');
assert.ok(!['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','ELECTRON_DISABLE_SANDBOX'].some(k=>Object.hasOwn(process.env,k)),'UNSAFE_ENV');
const temp=await realpath(RUNNER_TEMP);
const source=resolve('.');
const variants={A:join(temp,'negresco-bundle-base-dist'),B:join(temp,'negresco-bundle-domain-dist')};
for(const path of Object.values(variants)){
 assert.equal(await realpath(path),path);
 assert.ok((await stat(join(path,'index.html'))).isFile());
}
const root=await mkdtemp(join(temp,'negresco-bundle-benchmark-'));
const round=n=>Math.round(n*10)/10;
const median=xs=>{
 const s=[...xs].sort((a,b)=>a-b),i=Math.floor(s.length/2);
 return s.length%2?s[i]:(s[i-1]+s[i])/2;
};
async function rendererRss(app,win){
 const pid=await app.evaluate(({BrowserWindow})=>{
  const ws=BrowserWindow.getAllWindows();
  return ws.length===1?ws[0].webContents.getOSProcessId():null;
 });
 assert.ok(Number.isSafeInteger(pid)&&pid>0,'RENDERER_PID_UNAVAILABLE');
 assert.equal(win.isClosed(),false);
 const status=await readFile('/proc/'+pid+'/status','utf8');
 const kb=Number(status.match(/^VmRSS:\s+(\d+)\s+kB$/m)?.[1]);
 assert.ok(Number.isSafeInteger(kb)&&kb>0,'RSS_UNAVAILABLE');
 assert.equal(await app.evaluate(({BrowserWindow})=>{
  const ws=BrowserWindow.getAllWindows();return ws.length===1?ws[0].webContents.getOSProcessId():null;
 }),pid,'RENDERER_CHANGED');
 return kb;
}
async function run(variant){
 const dir=await mkdtemp(join(root,'trial-'));
 let app;
 try{
  const target=join(dir,'app'),home=join(dir,'home');
  await mkdir(target);await mkdir(home);
  await cp(join(source,'electron'),join(target,'electron'),{recursive:true});
  await cp(join(source,'package.json'),join(target,'package.json'));
  await cp(variants[variant],join(target,'dist'),{recursive:true});
  for(const sub of ['config','cache','data'])await mkdir(join(home,sub));
  const env={...process.env,HOME:home,XDG_CONFIG_HOME:join(home,'config'),XDG_CACHE_HOME:join(home,'cache'),
   XDG_DATA_HOME:join(home,'data'),OMSI_MANAGER_DEV_PREVIEW:'0'};
  const start=performance.now();
  app=await electron.launch({chromiumSandbox:true,args:[target],cwd:target,env,timeout:60000});
  const win=await app.firstWindow();
  await win.getByRole('heading',{name:'Seu universo de simulação, organizado.'}).waitFor({timeout:20000});
  const homeMs=performance.now()-start;
  const flags=await win.evaluate(()=>({mode:window.omsiPreview?.mode,node:typeof window.require,
   install:window.omsiPreview?.capabilities?.installMods,remove:window.omsiPreview?.capabilities?.uninstallMods,
   execute:window.omsiPreview?.capabilities?.executeCommands}));
  assert.deepEqual(flags,{mode:'read-only',node:'undefined',install:false,remove:false,execute:false});
  const homeRssKiB=await rendererRss(app,win);
  const nav=win.getByRole('navigation',{name:'Navegação principal'});
  const navStart=performance.now();
  await nav.getByRole('button',{name:'Sound Studio',exact:true}).click();
  await win.getByRole('region',{name:'Sound Studio — arquivos locais'}).waitFor({timeout:20000});
  const soundMs=performance.now()-navStart;
  const soundRssKiB=await rendererRss(app,win);
  return {homeMs:round(homeMs),soundMs:round(soundMs),homeRssKiB,soundRssKiB};
 }finally{
  if(app)await app.close();
  await rm(dir,{recursive:true,force:true});
 }
}
try{
 // Warm both variants once, excluded. Fresh app/profile for every launch.
 await run('A');await run('B');
 const pairs=[];
 for(let i=0;i<6;i++){
  const order=i%2===0?['A','B']:['B','A'];
  const row={order:order.join('')};
  for(const key of order)row[key]=await run(key);
  pairs.push(row);
 }
 const metrics={};
 for(const key of ['homeMs','soundMs','homeRssKiB','soundRssKiB']){
  const a=pairs.map(p=>p.A[key]),b=pairs.map(p=>p.B[key]);
  const av=median(a),bv=median(b);
  metrics[key]={baselineMedian:round(av),candidateMedian:round(bv),
   pairedMedianDelta:round(median(pairs.map(p=>p.B[key]-p.A[key]))),
   baselineRange:[Math.min(...a),Math.max(...a)],candidateRange:[Math.min(...b),Math.max(...b)]};
 }
 console.log('NEGRESCO_BUNDLE_BENCHMARK',JSON.stringify({schema:'NEGRESCO_BUNDLE_BENCHMARK_V1',
  measuredPairs:6,warmupLaunchesExcluded:2,pairs,metrics,scope:'unpackaged-electron-xvfb-fresh-profile',
  rendererRssOnly:true,osCacheFlushed:false,performanceImprovementProven:false,
  sandboxCertified:false,releaseAuthorized:false}));
}finally{await rm(root,{recursive:true,force:true});}
