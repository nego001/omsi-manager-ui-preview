import test from 'node:test';
import assert from 'node:assert/strict';
import {createAutoGraphicalSession,birthMarker,sameProcessSample} from './manual-graphical-auto-contract.mjs';
import {observedOutcome} from './manual-auto-launch-contract.mjs';
test('ordered confirmations required before report',()=>{
 const s=createAutoGraphicalSession();
 assert.throws(()=>s.report('hyprland','wayland',true,observedOutcome));
 for(const a of ['open','visible','keyboard','scale'])s.advance(a,true);
 const r=s.report('hyprland','wayland',true,observedOutcome);
 assert.equal(r.result,'PASS_MANUAL_VISUAL_ONLY');assert.equal(r.windowOwnershipVerified,false);
 assert.equal(r.originalGateWaived,false);assert.equal(r.releaseAuthorized,false);
});
test('out of order, dead process and cancellation fail closed',()=>{
 for(const [a,alive] of [['keyboard',true],['open',false]]){
  const s=createAutoGraphicalSession();assert.throws(()=>s.advance(a,alive));assert.equal(s.phase(),'failed');
 }
 const s=createAutoGraphicalSession();s.advance('open',true);s.reject();
 assert.throws(()=>s.advance('visible',true));assert.throws(()=>s.report('hyprland','wayland',true,observedOutcome));
});
test('identity must remain matched at final confirmation',()=>{
 const s=createAutoGraphicalSession();for(const a of ['open','visible','keyboard','scale'])s.advance(a,true);
 assert.throws(()=>s.report('hyprland','wayland',false,observedOutcome));
});
test('birth marker parser handles spaces and parentheses in comm',()=>{
 const values=['S',...Array(18).fill('0'),'12345','0'];
 assert.equal(birthMarker('123 (name ) with spaces) '+values.join(' ')),'12345');
 assert.throws(()=>birthMarker('broken'));
});
test('changed inode or process birth refuses continuity',()=>{
 const a={birth:'1',dev:'2',ino:'3'};
 assert.equal(sameProcessSample(a,{...a}),true);
 for(const k of ['birth','dev','ino'])assert.equal(sameProcessSample(a,{...a,[k]:'9'}),false);
 assert.equal(sameProcessSample(null,a),false);
});
