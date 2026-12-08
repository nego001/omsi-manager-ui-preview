import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProcessCpuSample as parse,compareCpuSamples as delta,classifyRendererActivity as classify,beginRendererActivitySample as begin,finishRendererActivitySample as finish} from './electron-renderer-activity-correlation.mjs';
const proc=(pid=20,u='12',s='3',birth='42',state='S')=>{
 const c=Array(21).fill('0');c[0]=state;c[1]='10';c[11]=u;c[12]=s;c[19]=birth;
 return pid+' (private name) '+c.join(' ')+'\n';
};
const trial=()=>({idle:{mainTicks:0,rendererTicks:1},active:{mainTicks:2,rendererTicks:20},workloadCompleted:true});
test('parse exact kernel accounting fields and birth marker',()=>assert.deepEqual(parse(proc(),20),{birth:'42',ticks:15n}));
test('wrong pid malformed accounting and zombie refused',()=>{for(const v of [proc(21),proc(20,'-1'),proc(20,'x'),proc(20,'12','3','42','Z')])assert.throws(()=>parse(v,20));});
test('accounting difference preserves bigint precision',()=>assert.equal(delta({birth:'42',ticks:9999999999999999999n},{birth:'42',ticks:10000000000000000001n}),2n));
test('recycled process backward ticks and excessive jump refused',()=>{for(const v of [{birth:'43',ticks:15n},{birth:'42',ticks:9n},{birth:'42',ticks:2000000n}])assert.throws(()=>delta({birth:'42',ticks:10n},v));});
test('two positive trials establish supplemental correlation only',()=>{const r=classify([trial(),trial()],true);assert.equal(r.category,'repeated-targeted-activity-correlated');for(const k of ['rendererIdentityCertified','fullElectronSandboxCertified','originalGateWaived','operationsEnabled','exclusiveProcessExecutionProven','rawProcessDataExposed'])assert.equal(r[k],false);});
test('idle load indistinguishable from active remains inconclusive',()=>{const a=trial();a.idle.rendererTicks=19;assert.equal(classify([a,trial()],true).trialCategories[0],'renderer-rise-inconclusive');});
test('main CPU activity must be distinguished',()=>{const a=trial();a.active.mainTicks=15;assert.equal(classify([a,trial()],true).trialCategories[0],'main-activity-not-distinguished');});
test('failed workload and changed Electron metric never qualify',()=>{assert.equal(classify([{...trial(),workloadCompleted:false},trial()],true).category,'activity-correlation-incomplete');assert.equal(classify([trial(),trial()],false).category,'activity-correlation-incomplete');});
test('invalid counts and trial lengths refused',()=>{for(const a of [[],[trial()], [trial(),{...trial(),active:{mainTicks:-1,rendererTicks:20}}]])assert.throws(()=>classify(a,true));});
test('invalid live context and fabricated proof refused',async()=>{await assert.rejects(begin(0,20));await assert.rejects(begin(20,20));await assert.rejects(finish({},10,20));});
