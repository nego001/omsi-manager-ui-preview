// F4.09A.4: exact runtime version correspondence, not source or sandbox attestation.
import {validateEvidence} from './electron-build-identity.mjs';
const refuse=()=>{throw Error('NEGRESCO_RENDERER_RUNTIME_VERSION_REFUSED');};
export const EXPECTED_RUNTIME=Object.freeze({electron:'45.5.0',chrome:'156.0.8078.109',node:'24.22.3'});
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function runtime(v){
 const q=exact(v,['electron','chrome','node','type','platform','arch','packaged']);
 for(const k of ['electron','chrome','node'])if(typeof q[k]!=='string'||!/^[0-9]{1,5}(?:\.[0-9]{1,5}){2,3}$/.test(q[k]))refuse();
 if(q.type!=='browser'||q.platform!=='linux'||q.arch!=='x64'||q.packaged!==true)refuse();
 return q;
}
export function reviewRuntimeVersion(input){
 try{
  const q=exact(input,['buildEvidence','before','after','identityReviewCategory']);
  const build=q.buildEvidence===null?null:validateEvidence(q.buildEvidence);
  const a=runtime(q.before),b=runtime(q.after);
  if(!['candidate-ready-for-independent-review','insufficient-native-identity-evidence'].includes(q.identityReviewCategory))refuse();
  const keys=Object.keys(EXPECTED_RUNTIME);
  const matchedSamples=keys.every(k=>a[k]===b[k]);
  const matchesRelease=matchedSamples&&keys.every(k=>a[k]===EXPECTED_RUNTIME[k]);
  const packageCorrespondence=build!==null&&build.resolvedPackageVersion===a.electron&&build.declaredElectronRange===a.electron;
  const category=!matchedSamples?'runtime-version-samples-changed':
   !matchesRelease?'runtime-release-version-mismatch':
   !packageCorrespondence?'packaged-build-evidence-incomplete':
   q.identityReviewCategory!=='candidate-ready-for-independent-review'?'version-matched-identity-incomplete':
   'version-bound-identity-review-candidate';
  return Object.freeze({schema:'NEGRESCO_RENDERER_RUNTIME_VERSION_REVIEW_V1',
   expectedRuntime:EXPECTED_RUNTIME,runtimeVersionSamplesMatched:matchedSamples,
   runtimeMatchesDocumentedRelease:matchesRelease,packageVersionCorrespondence:packageCorrespondence,category,
   runtimeVersionIndependentlyAttested:false,upstreamSourceCorrespondenceVerified:false,
   packageSignatureVerified:false,independentReviewerApproved:false,rendererIdentityCertified:false,
   fullElectronSandboxCertified:false,originalGateWaived:false,productionAdmissionAvailable:false,operationsEnabled:false});
 }catch{refuse();}
}
