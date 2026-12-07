// Isolated cross-platform packaged UI regression, NOT strict Linux acceptance.
import assert from 'node:assert/strict';
import {access,lstat,readdir,readFile,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {listPackage} from '@electron/asar';
import {extractDistMember} from './renderer-bundle-packaged-member.mjs';
import {_electron as electron} from 'playwright';
import {verifyBuildManifest} from './portable-build-manifest.mjs';
import {verifyDesktopTitle} from './verify-desktop-title.mjs';
import {verifyPackagedCSPRuntime} from './verify-packaged-csp-runtime.mjs';
assert.ok(process.env.CI==='true'&&process.env.GITHUB_ACTIONS==='true');
assert.ok(['linux','win32'].includes(process.platform));
assert.ok(process.platform!=='linux'||process.getuid?.()>0);
assert.ok(!['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','ELECTRON_DISABLE_SANDBOX'].some(k=>Object.hasOwn(process.env,k)));
const dir=resolve('release/OMSI-Manager-Preview-'+process.platform+'-x64');
const exe=join(dir,'OMSI-Manager-Preview'+(process.platform==='win32'?'.exe':''));
const archive=join(dir,'resources','app.asar');
await access(exe);
await verifyBuildManifest(dir,{platform:process.platform});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const expected=new Map();
async function visit(directory,relative=''){
 for(const ent of await readdir(directory,{withFileTypes:true})){
  const name=relative+ent.name;
  const file=join(directory,ent.name);
  if(ent.isDirectory())await visit(file,name+'/');
  else{
   assert.ok(ent.isFile()&&!ent.isSymbolicLink(),'NONREGULAR_DIST');
   expected.set('dist/'+name,sha(await readFile(file)));
  }
 }
}
await visit(resolve('dist'));
const entries=listPackage(archive).map(x=>x.replace(/\\/g,'/').replace(/^\//,''));
assert.equal(new Set(entries).size,entries.length);
const archivedDist=entries.filter(x=>x.startsWith('dist/')&&
 !entries.some(other=>other.startsWith(x+'/')));
assert.deepEqual(archivedDist.sort(),[...expected.keys()].sort(),'DIST_INVENTORY_MISMATCH');
for(const [name,hash] of expected)assert.equal(sha(extractDistMember(archive,name)),hash,'DIST_BYTE_MISMATCH');
const chunks=[...expected.keys()].filter(x=>/^dist\/assets\/[^/]+\.js$/.test(x));
assert.ok(chunks.length>1);
for(const name of chunks)assert.ok(extractDistMember(archive,name).length<=500000,'CHUNK_BUDGET_REFUSED');
const profile=await mkdtemp(join(tmpdir(),'negresco-bundle-packaged-'));
let app;
try{
 app=await electron.launch({chromiumSandbox:true,executablePath:exe,args:[],cwd:profile,
  env:{...process.env,OMSI_MANAGER_DEV_PREVIEW:'0'},timeout:90000});
 const actual=await app.evaluate(({app})=>({packaged:app.isPackaged,path:app.getAppPath()}));
 assert.equal(actual.packaged,true);
 assert.equal(resolve(actual.path),resolve(archive));
 const page=await app.firstWindow();
 const home=page.getByRole('heading',{name:'Seu universo de simulação, organizado.'});
 await home.waitFor({timeout:30000});
 assert.equal(resolve(fileURLToPath(page.url())),resolve(archive,'dist','index.html'));
 await verifyDesktopTitle(app,page);
 await verifyPackagedCSPRuntime(page);
 const isolation=await page.evaluate(()=>({node:typeof window.require,process:typeof window.process,ipc:typeof window.ipcRenderer,
  mode:window.omsiPreview?.mode,install:window.omsiPreview?.capabilities?.installMods,
  remove:window.omsiPreview?.capabilities?.uninstallMods,execute:window.omsiPreview?.capabilities?.executeCommands,
  read:window.omsiPreview?.capabilities?.readGameFiles}));
 assert.deepEqual(isolation,{node:'undefined',process:'undefined',ipc:'undefined',mode:'read-only',install:false,remove:false,execute:false,read:false});
 const nav=page.getByRole('navigation',{name:'Navegação principal'});
 await nav.getByRole('button',{name:'Sound Studio',exact:true}).click();
 await page.getByRole('region',{name:'Sound Studio — arquivos locais'}).waitFor({timeout:20000});
 await nav.getByRole('button',{name:'Minha biblioteca',exact:true}).click();
 const library=page.getByRole('region',{name:'Biblioteca inteligente fictícia'});
 await library.getByText('Explorar análises de demonstração',{exact:true}).click();
 await library.getByRole('status').filter({hasText:'5 fontes fictícias · Página 1 de 3'}).waitFor({timeout:20000});
 await nav.getByRole('button',{name:'Histórico',exact:true}).click();
 await page.getByRole('region',{name:'Laboratório de diagnóstico fictício'}).getByRole('heading',{name:'Linha do tempo dos diagnósticos'}).waitFor();
 await nav.getByRole('button',{name:'Detalhes',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Instalar (bloqueado)'}).isDisabled(),true);
 assert.equal(await page.getByRole('button',{name:'Remover (bloqueado)'}).isDisabled(),true);
 await nav.getByRole('button',{name:'Início',exact:true}).click();
 await home.waitFor();
 console.log('NEGRESCO_BUNDLE_PACKAGED_UI',JSON.stringify({schema:'NEGRESCO_BUNDLE_PACKAGED_UI_V1',
  platform:process.platform,distFilesMatched:expected.size,jsChunks:chunks.length,
  largestJSBytes:Math.max(...chunks.map(x=>extractDistMember(archive,x).length)),
  runtimeCspVerified:true,packagedFileURLVerified:true,readOnly:true,domainNavigationVerified:true,
  strictLinuxGateVerified:false,sandboxCertified:false,releaseAuthorized:false}));
}finally{
 try{await app?.close();}finally{await rm(profile,{recursive:true,force:true});}
}
