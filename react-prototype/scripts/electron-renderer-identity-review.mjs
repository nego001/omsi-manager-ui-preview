// F4.08A.5: explicit review criteria for native renderer identity, not an admission gate.
// Only the trusted local packaged smoke harness supplies observations; no runtime API.
const refuse=()=>{throw Error('NEGRESCO_RENDERER_IDENTITY_REVIEW_REFUSED');};
const pidOK=v=>Number.isSafeInteger(v)&&v>1&&v<=2147483647;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
export function matchedTabMetricPair(before,after){
 try{
  const a=exact(before,['mainPid','pid','metrics']),b=exact(after,['mainPid','pid','metrics']);
  if(!pidOK(a.mainPid)||!pidOK(a.pid)||a.mainPid===a.pid||a.mainPid!==b.mainPid||a.pid!==b.pid)return false;
  const metric=s=>{
   if(!Array.isArray(s.metrics)||s.metrics.length!==1||Reflect.ownKeys(s.metrics).length!==2)refuse();
   const d=Object.getOwnPropertyDescriptor(s.metrics,'0');
   if(!d||!Object.hasOwn(d,'value'))refuse();
   const m=exact(d.value,['pid','type','creationTime']);
   if(m.pid!==s.pid||m.type!=='Tab'||typeof m.creationTime!=='number'||!Number.isFinite(m.creationTime)||m.creationTime<=0)refuse();
   return m.creationTime;
  };
  return metric(a)===metric(b);
 }catch{return false;}
}
const stable=v=>v?.mainKernelBirthMarkerMatched===true&&v?.rendererKernelBirthMarkerMatched===true&&v?.opaqueOneTimeProofConsumed===true;
const safe=v=>v?.originalGateWaived===false&&v?.operationsEnabled===false;
const restrictions=v=>v?.schema==='NEGRESCO_RENDERER_NATIVE_LINKAGE_V1'&&safe(v)&&
 v.category==='consistent-supplemental-linkage'&&v.ancestorChainObserved===true&&
 Number.isSafeInteger(v.chainLength)&&v.chainLength>=2&&v.chainLength<=8&&v.sampledProcessContinuity===true&&
 v.packageExecutableIdentityMatched===true&&v.restrictedPrivilegeSample===true&&
 v.mainCommandLineCategory==='no-known-bypass-switch-observed'&&v.rendererCommandLineCategory==='single-argument';
function title(v){
 return v?.schema==='NEGRESCO_RENDERER_THREAD_OBSERVATION_V1'&&safe(v)&&
 ['thread-role-inconclusive','contrasting-chromium-thread-labels'].includes(v.category)&&
 v.main?.leaderFieldsMatched===true&&v.main.birthMatched===true&&v.renderer?.leaderFieldsMatched===true&&v.renderer.birthMatched===true&&
 v.main.title?.shape==='multiple-arguments'&&v.main.title.roleMarker==='none'&&v.main.title.knownBypassMarkerObserved===false&&
 v.renderer.title?.shape==='single-argument'&&v.renderer.title.roleMarker==='renderer'&&v.renderer.title.knownBypassMarkerObserved===false&&
 v.renderer.seccomp==='filter'&&v.renderer.noNewPrivs==='enabled';
}
function group(v){
 return v?.schema==='NEGRESCO_RENDERER_THREAD_GROUP_V1'&&safe(v)&&v.category==='all-sampled-threads-restricted'&&
 Number.isSafeInteger(v.sampledThreads)&&v.sampledThreads>=1&&v.sampledThreads<=128&&v.restrictedThreads===v.sampledThreads&&
 v.kernelFlagsIncomplete===0&&v.privilegeOrFilterIncomplete===0&&v.unavailableThreads===0&&v.stableSampledMembership===true;
}
function densePositiveTrials(values){
 try{
  if(!Array.isArray(values)||Object.getPrototypeOf(values)!==Array.prototype||
     values.length!==2||Reflect.ownKeys(values).length!==3)return false;
  for(let i=0;i<2;i++){
   const d=Object.getOwnPropertyDescriptor(values,String(i));
   if(!d||!d.enumerable||!Object.hasOwn(d,'value')||d.value!=='targeted-renderer-activity-correlated')return false;
  }
  return true;
 }catch{return false;}
}
function activity(v){
 return v?.schema==='NEGRESCO_RENDERER_ACTIVITY_CORRELATION_V1'&&safe(v)&&v.category==='repeated-targeted-activity-correlated'&&
 v.electronMetricSampleMatched===true&&v.trials===2&&densePositiveTrials(v.trialCategories);
}
export function reviewRendererIdentity(input){
 const q=exact(input,['metricPairMatched','continuity','linkage','threadObservation','threadGroup','windowSecurity','activity','rendererSurface']);
 if(typeof q.metricPairMatched!=='boolean')refuse();
 const checks=Object.freeze({
  tabMetricPair:q.metricPairMatched,wholeObservationContinuity:stable(q.continuity),
  executableAndAncestry:restrictions(q.linkage),rendererTitleMarker:title(q.threadObservation),
  sampledThreadRestrictions:group(q.threadGroup),
  windowSecurityConfiguration:safe(q.windowSecurity)&&q.windowSecurity.category==='expected-main-configuration-observed'&&
   q.windowSecurity.preferencesMatched===true&&q.windowSecurity.knownMainBypassSwitchPresent===false,
  targetedActivityCorrelation:activity(q.activity),
  restrictedRendererSurface:q.rendererSurface?.nodeRequireAbsent===true&&q.rendererSurface?.nodeProcessAbsent===true&&q.rendererSurface?.gameOperationsDisabled===true
 });
 // Normalize missing observations to false, not undefined. No raw sample values returned.
 const normalized=Object.freeze(Object.fromEntries(Object.entries(checks).map(([k,v])=>[k,v===true])));
 const missing=Object.freeze(Object.keys(normalized).filter(k=>!normalized[k]));
 return Object.freeze({schema:'NEGRESCO_RENDERER_IDENTITY_REVIEW_V1',checks:normalized,missing,
  category:missing.length?'insufficient-native-identity-evidence':'candidate-ready-for-independent-review',
  identityQualificationPolicyChanged:false,rendererIdentityCertified:false,fullElectronSandboxCertified:false,
  originalGateWaived:false,productionAdmissionAvailable:false,rawProcessDataExposed:false,operationsEnabled:false});
}
