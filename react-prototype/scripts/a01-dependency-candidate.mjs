// A01 disposable CI-only proposal; no runtime policy or source mutation.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const target=process.env.RUNNER_TEMP ? join(process.env.RUNNER_TEMP,'negresco-a01-lock') : null;
assert.ok(process.env.GITHUB_ACTIONS==='true' && process.env.CI==='true');
assert.ok(target && resolve(target)!==process.cwd());
const sha=process.env.GITHUB_SHA;
assert.match(sha,/^[a-f0-9]{40}$/);
const mode=process.argv[2];
const bytes=(dir,name)=>readFileSync(join(dir,name));
const json=(dir,name)=>JSON.parse(bytes(dir,name).toString('utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const root=process.cwd();
const baseManifest=json(root,'package.json');
const baseLock=json(root,'package-lock.json');
assert.equal(hash(bytes(root,'package-lock.json')),'63b0937ae7d77211aa9891e8471c47b4f011762035d0819961f5efa1cbb66c15');
assert.equal(baseLock.packages['node_modules/cross-spawn'].version,'7.0.6');
assert.equal(baseManifest.devDependencies.electron,'45.5.0');
assert.equal(baseManifest.overrides,undefined);
const expectedManifest={...baseManifest,overrides:{'cross-spawn':'7.1.2'}};
if(mode==='prepare'){
 mkdirSync(target,{recursive:false,mode:0o700});
 writeFileSync(join(target,'package.json'),JSON.stringify(expectedManifest,null,2)+'\n',{flag:'wx'});
 writeFileSync(join(target,'package-lock.json'),bytes(root,'package-lock.json'),{flag:'wx'});
}else{
 assert.ok(['record','verify'].includes(mode));
 const candidate=json(target,'package-lock.json');
 assert.deepEqual(json(target,'package.json'),expectedManifest);
 assert.equal(candidate.lockfileVersion,3);
 const old=baseLock.packages['node_modules/cross-spawn'];
 const next=candidate.packages['node_modules/cross-spawn'];
 assert.equal(next.version,'7.1.2');
 assert.equal(next.resolved,'https://registry.npmjs.org/cross-spawn/-/cross-spawn-7.1.2.tgz');
 assert.match(next.integrity,/^sha512-[A-Za-z0-9+/]+={0,2}$/);
 assert.notEqual(next.integrity,old.integrity);
 assert.equal(next.dev,true);
 assert.deepEqual(next.dependencies,old.dependencies);
 assert.deepEqual(next.engines,old.engines);
 assert.deepEqual({...candidate,packages:{...candidate.packages,'node_modules/cross-spawn':old}},baseLock,
  'Only the cross-spawn lock entry may change');
 const evidence={schema:1,revision:sha,baselineLockSha256:hash(bytes(root,'package-lock.json')),
  manifestSha256:hash(bytes(target,'package.json')),lockSha256:hash(bytes(target,'package-lock.json')),
  version:next.version,integrity:next.integrity,changedLockEntries:1,lifecycleScriptsExecuted:false,releaseAuthorized:false};
 if(mode==='record')writeFileSync(join(target,'proposal.json'),JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
 else assert.deepEqual(json(target,'proposal.json'),evidence);
 console.log('NEGRESCO_A01_LOCK_CANDIDATE',JSON.stringify(evidence));
}
