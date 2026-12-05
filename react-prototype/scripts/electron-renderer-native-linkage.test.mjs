import test from 'node:test';
import assert from 'node:assert/strict';
import {parseLinkageStat as parse,classifyLinkageArgv as argv,classifyRendererLinkage as classify,observePackagedRendererLinkage as observe} from './electron-renderer-native-linkage.mjs';
const row=(pid,parent,birth='42',executable='1:2')=>({pid,parent,birth,executable,state:'S'});
const input=()=>({mainPid:10,rendererPid:30,before:[row(30,20),row(20,10),row(10,2)],after:[row(30,20),row(20,10),row(10,2)],packageIdentity:'1:2',
 mainArgv:Buffer.from('/private/app\0--flag\0'),rendererArgv:Buffer.from('/private/app\0'),
 privilege:{effectiveCapabilities:'none',permittedCapabilities:'none',ambientCapabilities:'none',tracer:'not-traced',seccompFilters:'positive'}});
test('proc parent and birth token parsed at fixed kernel fields',()=>{const r=parse('30 (private ) name) S 20 '+Array(17).fill('0').join(' ')+' 42 0\n',30);assert.deepEqual(r,{pid:30,parent:20,birth:'42',state:'S'});});
test('single argument stays distinct from complete argv scan',()=>{assert.equal(argv(Buffer.from('app\0')),'single-argument');assert.equal(argv(Buffer.from('app\0--flag\0')),'no-known-bypass-switch-observed');});
test('known bypass switch observed in either command line',()=>{for(const arg of ['--no-sandbox','--disable-setuid-sandbox','--disable-seccomp-filter-sandbox','--no-zygote','--single-process'])assert.equal(argv(Buffer.from('app\0'+arg+'\0')),'bypass-switch-observed');});
test('malformed cmdline remains unavailable or ambiguous',()=>{assert.equal(argv(Buffer.from('app')),'unavailable');assert.equal(argv(Buffer.from('app\0\0')),'ambiguous');assert.equal(argv(Buffer.alloc(65537)),'unavailable');});
test('consistent linked process samples never certify renderer or sandbox',()=>{const r=classify(input());assert.equal(r.category,'consistent-supplemental-linkage');assert.equal(r.chainLength,3);for(const k of ['rendererIdentityCertified','fullElectronSandboxCertified','originalGateWaived','packageAuthenticityVerified','operationsEnabled','rawProcessDataExposed'])assert.equal(r[k],false);assert.ok(!JSON.stringify(r).includes('private'));});
test('PID reuse or reparenting observed as inconsistent',()=>{for(const patch of [{birth:'43'},{parent:12}]){const q=input();Object.assign(q.after[0],patch);assert.equal(classify(q).sampledProcessContinuity,false);assert.equal(classify(q).category,'incomplete-or-conflicting-linkage');}});
test('different executable inode cannot count as consistent linkage',()=>{const q=input();q.before[1].executable=q.after[1].executable='1:3';assert.equal(classify(q).packageExecutableIdentityMatched,false);});
test('broken ancestry cycles and dead samples refused',()=>{for(const patch of [{parent:10},{pid:10},{state:'Z'}]){const q=input();Object.assign(q.before[0],patch);assert.throws(()=>classify(q));}});
test('main argv truncation or bypass and missing privilege evidence do not pass',()=>{for(const patch of [{mainArgv:Buffer.from('app\0')},{mainArgv:Buffer.from('app\0--no-sandbox\0')},{privilege:null}])assert.equal(classify({...input(),...patch}).category,'incomplete-or-conflicting-linkage');});
test('invalid live process context refused before proc access',async()=>{for(const p of [0,1,-1,'2',2147483648])await assert.rejects(observe(p,30,'/private/app'),/NEGRESCO_RENDERER_LINKAGE_REFUSED/);});
