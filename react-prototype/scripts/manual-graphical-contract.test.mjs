import test from 'node:test';
import assert from 'node:assert/strict';
import {graphicalPickerSession,validateGraphicalReport} from './manual-graphical-contract.mjs';
import * as contracts from './manual-wayland-portal-contract.mjs';
const fixture='/tmp/private-fixture/omsi-synthetic-portal-test';
const choice={status:'ok',game:'omsi',mode:'read-only',folderName:'omsi-synthetic-portal-test',recognized:true,
 assessment:{installationVerified:false,compatibilityVerified:false},groups:[{key:'vehicles',count:1},{key:'maps',count:1}]};
function harness({answers=[],picks=[],close=false,twice=false}={}){
 const inspected=[],shown=[],prompts=[];let calls=0;
 const dialog={
  async showMessageBox(parent,options){prompts.push(options);return {response:answers.shift()??0};},
  async showOpenDialog(parent,options){shown.push(options);return picks.shift()??{canceled:true,filePaths:[]};}
 };
 const win={isDestroyed:()=>false,webContents:{async executeJavaScript(){
  if(close)throw Error('page closed');
  const selected=await dialog.showOpenDialog(win,{properties:['openDirectory','dontAddToRecent']});
  calls++;
  if(twice)await dialog.showOpenDialog(win,{properties:['openDirectory']});
  if(selected.canceled)return {status:'cancelled'};
  inspected.push(selected.filePaths[0]);return choice;
 }}};
 return {electron:{BrowserWindow:{getAllWindows:()=>[win]},dialog},inspected,shown,prompts,original:dialog.showOpenDialog,get calls(){return calls;}};
}
const cancel={canceled:true,filePaths:[]},select={canceled:false,filePaths:[fixture]};
test('real picker forwarding: two steps, explicit visual confirmations, default synthetic path, restored hook',async()=>{
 const h=harness({picks:[cancel,select]});
 const r=await graphicalPickerSession(h.electron,fixture);
 assert.equal(r.operatorObservedBoth,true);assert.equal(r.nativeDialogCalls,2);
 assert.deepEqual(h.inspected,[fixture]);assert.equal(h.prompts.length,4);
 assert.ok(h.shown.every(o=>o.defaultPath===fixture));
 assert.equal(h.electron.dialog.showOpenDialog,h.original);
});
test('wrong directory refused before inspection',async()=>{
 const h=harness({picks:[cancel,{canceled:false,filePaths:['/other']} ]});
 await assert.rejects(graphicalPickerSession(h.electron,fixture));
 assert.deepEqual(h.inspected,[]);assert.equal(h.electron.dialog.showOpenDialog,h.original);
});
test('selecting instead of cancelling is refused',async()=>{
 const h=harness({picks:[select]});await assert.rejects(graphicalPickerSession(h.electron,fixture));
 assert.deepEqual(h.inspected,[]);
});
test('operator decline stops before any chooser',async()=>{
 const h=harness({answers:[1]});await assert.rejects(graphicalPickerSession(h.electron,fixture));assert.equal(h.calls,0);
});
test('declined visual observation never yields pass',async()=>{
 const h=harness({answers:[0,1],picks:[cancel]});await assert.rejects(graphicalPickerSession(h.electron,fixture));assert.equal(h.calls,1);
});
test('closed renderer rejects without unhandled promise and restores hook',async()=>{
 const h=harness({close:true});await assert.rejects(graphicalPickerSession(h.electron,fixture));assert.equal(h.electron.dialog.showOpenDialog,h.original);
});
test('duplicate dialog is refused',async()=>{
 const h=harness({twice:true});await assert.rejects(graphicalPickerSession(h.electron,fixture));assert.deepEqual(h.inspected,[]);
});
test('report keeps qualification and release false; rejects modified fixture and path leakage',()=>{
 const o={session:'wayland',desktop:'hyprland',fixture,fixtureUnchanged:true,layout:{readOnly:true,viewport:[1280,800],scale:1},
  observations:{cancel:{status:'cancelled'},selection:choice,operatorObservedBoth:true,nativeDialogCalls:2}};
 const r=validateGraphicalReport(o,contracts);
 assert.equal(r.fullElectronSandboxCertified,false);assert.equal(r.originalGateWaived,false);assert.equal(r.releaseAuthorized,false);
 assert.throws(()=>validateGraphicalReport({...o,fixtureUnchanged:false},contracts));
 assert.throws(()=>validateGraphicalReport({...o,observations:{...o.observations,selection:{...choice,path:fixture}}},contracts));
});
