import test from 'node:test';import assert from 'node:assert/strict';
import {AUDIO_INTELLIGENCE_CAPABILITIES,inspectAudioIntelligence,inspectAudioCapability} from '../../src/local-audio-intelligence.mjs';
const context=(x={})=>({route:'home',guide:null,desktop:false,wavLoaded:false,comparison:null,...x});
test('AI07.01 stable frozen unique capability descriptors expose no assistant execution authority',()=>{
 assert.equal(AUDIO_INTELLIGENCE_CAPABILITIES.length,12);assert.equal(new Set(AUDIO_INTELLIGENCE_CAPABILITIES.map(x=>x.id)).size,12);
 assert.ok(Object.isFrozen(AUDIO_INTELLIGENCE_CAPABILITIES)&&AUDIO_INTELLIGENCE_CAPABILITIES.every(Object.isFrozen));
 const state=inspectAudioIntelligence(context());assert.ok(state.every(c=>c.assistantCanExecute===false&&c.deviceQualified===false));assert.equal(inspectAudioCapability('agent-experiments',context()).availability,'planned');
});
test('AI07.01 selected WAV and desktop export policies remain independent of assistant',()=>{
 assert.equal(inspectAudioCapability('wav-edit',context()).availability,'needs-input');
 assert.equal(inspectAudioCapability('wav-edit',context({wavLoaded:true})).availability,'manual');
 assert.equal(inspectAudioCapability('copy-export',context({desktop:true})).availability,'blocked');
 assert.equal(inspectAudioCapability('copy-export',context()).availability,'manual');
 assert.equal(inspectAudioCapability('game-write',context()).authority,'denied');
});
test('AI07.01 missing or off-route evidence cannot enable comparison diagnosis',()=>{
 const comparison={wavMatchesDeclaredHash:true,sessionAuthenticityVerified:false,sourceModified:false,windowsTotal:8,declaredBusMatched:8,diagnostics:{findings:[]}};
 assert.equal(inspectAudioCapability('comparison-diagnosis',context({route:'comparison'})).availability,'needs-evidence');
 assert.equal(inspectAudioCapability('comparison-diagnosis',context({comparison})).availability,'needs-evidence');
 assert.equal(inspectAudioCapability('comparison-diagnosis',context({route:'comparison',comparison})).availability,'available');
 assert.equal(inspectAudioCapability('comparison-diagnosis',context({route:'comparison',comparison:{...comparison,wavMatchesDeclaredHash:false}})).availability,'needs-evidence');
});
test('AI07.01 unknown capabilities and invalid context refuse; no registry escalation from caller fields',()=>{
 for(const id of ['__proto__','constructor','shell','execute','unknown'])assert.throws(()=>inspectAudioCapability(id,context()),/REFUSED/);
 assert.throws(()=>inspectAudioIntelligence(context({desktop:'false'})),/REFUSED/);
 const x=inspectAudioCapability('game-write',context({assistantCanExecute:true,deviceQualified:true,authority:'admin'}));assert.equal(x.availability,'blocked');assert.equal(x.assistantCanExecute,false);assert.equal(x.deviceQualified,false);
});
