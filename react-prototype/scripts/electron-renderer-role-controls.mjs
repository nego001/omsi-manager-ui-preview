// F4.09A.5: real non-renderer metric controls, diagnostic only.
import {verifyElectronRendererMetric} from './electron-renderer-kernel-evidence.mjs';
import {matchedTabMetricPair} from './electron-renderer-identity-review.mjs';
const refuse=()=>{throw Error('NEGRESCO_RENDERER_ROLE_CONTROLS_REFUSED');};
const pidOK=v=>Number.isSafeInteger(v)&&v>1&&v<=2147483647;
function normalize(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>64)refuse();
 const result=new Map();
 for(const row of rows){
  if(!row||Object.getPrototypeOf(row)!==Object.prototype||Reflect.ownKeys(row).length!==3||
   !['pid','type','creationTime'].every(k=>{const d=Object.getOwnPropertyDescriptor(row,k);return d&&d.enumerable&&Object.hasOwn(d,'value');}))refuse();
  if(!pidOK(row.pid)||result.has(row.pid)||typeof row.type!=='string'||!/^[A-Za-z][A-Za-z0-9 -]{0,31}$/.test(row.type)||
   typeof row.creationTime!=='number'||!Number.isFinite(row.creationTime)||row.creationTime<=0)refuse();
  result.set(row.pid,{pid:row.pid,type:row.type,creationTime:row.creationTime});
 }
 return result;
}
function metricRefused(pid,rows){
 try{verifyElectronRendererMetric(pid,rows);return false;}
 catch(e){return e?.reason==='electron-metric-role-unverified';}
}
export function reviewRoleControls(mainPid,targetPid,before,after){
 if(!pidOK(mainPid)||!pidOK(targetPid)||mainPid===targetPid)refuse();
 const a=normalize(before),b=normalize(after);
 const stable=(pid)=>{const x=a.get(pid),y=b.get(pid);return !!x&&!!y&&x.type===y.type&&x.creationTime===y.creationTime;};
 const row=a.get(targetPid);
 const targetMatched=stable(targetPid)&&row.type==='Tab'&&matchedTabMetricPair({mainPid,pid:targetPid,metrics:[row]},{mainPid,pid:targetPid,metrics:[b.get(targetPid)]});
 const controls=[];
 for(const [name,role] of [['browser','Browser'],['gpu','GPU'],['utility','Utility']]){
  const candidates=[...a.values()].filter(x=>x.type===role&&x.pid!==targetPid&&stable(x.pid)&&(role!=='Browser'||x.pid===mainPid));
  const candidate=candidates[0];
  const ownMetricRefused=!!candidate&&metricRefused(candidate.pid,[candidate]);
  const wrongPidRefused=!!candidate&&targetMatched&&metricRefused(targetPid,[candidate]);
  const substitutedTabRefused=!!candidate&&targetMatched&&metricRefused(candidate.pid,[row]);
  const category=!candidate?'not-observed':ownMetricRefused&&wrongPidRefused&&substitutedTabRefused?'role-and-pid-substitution-refused':'control-incomplete';
  controls.push(Object.freeze({role:name,category}));
 }
 const browser=controls[0].category==='role-and-pid-substitution-refused';
 const other=controls.slice(1).some(x=>x.category==='role-and-pid-substitution-refused');
 const complete=targetMatched&&browser&&other&&controls.every(x=>x.category!=='control-incomplete');
 return Object.freeze({schema:'NEGRESCO_RENDERER_ROLE_CONTROLS_V1',targetMetricMatched:targetMatched,
  controls:Object.freeze(controls),category:complete?'observed-nonrenderer-metric-controls-refused':'role-controls-incomplete',
  kernelRoleIndependentlyVerified:false,upstreamZygoteSourceVerified:false,independentReviewerApproved:false,
  originalGateWaived:false,rendererIdentityCertified:false,fullElectronSandboxCertified:false,
  rawProcessDataExposed:false,operationsEnabled:false});
}
