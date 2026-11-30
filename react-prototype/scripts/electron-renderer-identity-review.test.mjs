import test from 'node:test';
import assert from 'node:assert/strict';
import {matchedTabMetricPair as metrics,reviewRendererIdentity as review} from './electron-renderer-identity-review.mjs';
const safe={originalGateWaived:false,operationsEnabled:false};
const metric=()=>({mainPid:10,pid:20,metrics:[{pid:20,type:'Tab',creationTime:1234}]});
const input=()=>({metricPairMatched:true,continuity:{mainKernelBirthMarkerMatched:true,rendererKernelBirthMarkerMatched:true,opaqueOneTimeProofConsumed:true},
 linkage:{...safe,schema:'NEGRESCO_RENDERER_NATIVE_LINKAGE_V1',category:'consistent-supplemental-linkage',ancestorChainObserved:true,chainLength:4,sampledProcessContinuity:true,packageExecutableIdentityMatched:true,restrictedPrivilegeSample:true,mainCommandLineCategory:'no-known-bypass-switch-observed',rendererCommandLineCategory:'single-argument'},
 threadObservation:{...safe,schema:'NEGRESCO_RENDERER_THREAD_OBSERVATION_V1',category:'thread-role-inconclusive',main:{leaderFieldsMatched:true,birthMatched:true,title:{shape:'multiple-arguments',roleMarker:'none',knownBypassMarkerObserved:false}},renderer:{leaderFieldsMatched:true,birthMatched:true,seccomp:'filter',noNewPrivs:'enabled',title:{shape:'single-argument',roleMarker:'renderer',knownBypassMarkerObserved:false}}},
 threadGroup:{...safe,schema:'NEGRESCO_RENDERER_THREAD_GROUP_V1',category:'all-sampled-threads-restricted',sampledThreads:12,restrictedThreads:12,kernelFlagsIncomplete:0,privilegeOrFilterIncomplete:0,unavailableThreads:0,stableSampledMembership:true},
 windowSecurity:{...safe,category:'expected-main-configuration-observed',preferencesMatched:true,knownMainBypassSwitchPresent:false},
 activity:{...safe,schema:'NEGRESCO_RENDERER_ACTIVITY_CORRELATION_V1',category:'repeated-targeted-activity-correlated',electronMetricSampleMatched:true,trials:2,trialCategories:Array(2).fill('targeted-renderer-activity-correlated')},
 rendererSurface:{nodeRequireAbsent:true,nodeProcessAbsent:true,gameOperationsDisabled:true}});
test('matching unique Tab metric pair',()=>assert.equal(metrics(metric(),metric()),true));
test('wrong role, changed birth, empty or duplicate metrics rejected',()=>{for(const a of [[],[{pid:20,type:'GPU',creationTime:1234}],[{pid:20,type:'Tab',creationTime:1235}],[...metric().metrics,...metric().metrics]])assert.equal(metrics(metric(),{...metric(),metrics:a}),false);});
test('main and renderer must be distinct and unchanged',()=>{assert.equal(metrics(metric(),{...metric(),mainPid:11}),false);assert.equal(metrics({...metric(),mainPid:20},{...metric(),mainPid:20}),false);});
test('all eight requirements yield review candidate only',()=>{const r=review(input());assert.equal(r.category,'candidate-ready-for-independent-review');assert.equal(Object.keys(r.checks).length,8);assert.deepEqual(r.missing,[]);for(const k of ['rendererIdentityCertified','fullElectronSandboxCertified','identityQualificationPolicyChanged','originalGateWaived','productionAdmissionAvailable','operationsEnabled'])assert.equal(r[k],false);});
test('each missing observation remains inconclusive',()=>{for(const k of Object.keys(input())){const a=input();a[k]=k==='metricPairMatched'?false:null;const r=review(a);assert.equal(r.category,'insufficient-native-identity-evidence');assert.equal(r.missing.length,1);}});
test('title marker alone cannot establish role',()=>{const a=input();a.linkage=null;a.activity=null;a.threadGroup=null;assert.equal(review(a).missing.length,3);});
test('contradictory kernel counts and wrong group category fail',()=>{for(const p of [{restrictedThreads:11},{unavailableThreads:1},{sampledThreads:129},{stableSampledMembership:false}]){const a=input();Object.assign(a.threadGroup,p);assert.equal(review(a).checks.sampledThreadRestrictions,false);}});
test('unsafe flags cannot be promoted by positive category',()=>{const a=input();a.linkage.operationsEnabled=true;a.windowSecurity.knownMainBypassSwitchPresent=true;a.threadObservation.renderer.title.knownBypassMarkerObserved=true;const r=review(a);assert.equal(r.missing.length,3);});
test('activity must match two positive trials',()=>{const a=input();a.activity.trialCategories[1]='workload-incomplete';assert.equal(review(a).checks.targetedActivityCorrelation,false);});
test('whole observation continuity and surface are required',()=>{const a=input();a.continuity.opaqueOneTimeProofConsumed=false;a.rendererSurface.nodeRequireAbsent=false;assert.equal(review(a).missing.length,2);});
test('invalid envelope and accessors rejected',()=>{assert.throws(()=>review({...input(),authority:true}));let invoked=false;const a=input();Object.defineProperty(a,'metricPairMatched',{enumerable:true,get(){invoked=true;return true;}});assert.throws(()=>review(a));assert.equal(invoked,false);});

test('sparse, accessor and decorated trial arrays cannot supply two observations',()=>{
 const good='targeted-renderer-activity-correlated';
 let invoked=false;
 const accessor=[good,good];Object.defineProperty(accessor,'1',{enumerable:true,get(){invoked=true;return good;}});
 const decorated=[good,good];decorated.extra=true;
 for(const values of [Array(2),[good,,],accessor,decorated]){
  const a=input();a.activity.trialCategories=values;
  const r=review(a);
  assert.equal(r.checks.targetedActivityCorrelation,false);
  assert.equal(r.category,'insufficient-native-identity-evidence');
  assert.equal(r.productionAdmissionAvailable,false);
 }
 assert.equal(invoked,false);
});
