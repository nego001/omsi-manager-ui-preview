// AI07.07E.1 — independent replay of fixture truth and score arithmetic.
// This checks internal consistency of an untrusted report, not provider authenticity.
import {buildLocalComparison} from '../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from './sound-comparison-fixture.mjs';
import {createCollectiveReview,inspectCollectiveReview} from '../src/local-audio-collective-review.mjs';
import {CASES} from './audio-local-model-collective-evaluation.mjs';
import {open} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const fail=()=>{throw Error('COLLECTIVE_QUALIFICATION_REPORT_REFUSED');};
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export async function auditCollectiveEvaluation(raw,{digest}={}){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>65536||!/^[a-f0-9]{64}$/.test(digest??''))fail();
 let packet;try{packet=JSON.parse(raw);}catch{fail();}
 if(!exact(packet,['evaluation','resources']))fail();
 const e=packet.evaluation;
 if(!exact(e,['schemaVersion','digest','fixtureScope','total','correct','contradicted','abstained','missing','accuracy','baselineCorrect','complete','passesInitialGate','rows','modelInferenceVerified','physicalDeviceQualified','automaticAction','limitations'])||e.schemaVersion!==1||e.digest!==digest||e.fixtureScope!=='authored-synthetic-audio-and-telemetry'||e.modelInferenceVerified!==false||e.physicalDeviceQualified!==false||e.automaticAction!==false||!Array.isArray(e.limitations)||e.limitations.length!==3||e.limitations.some(s=>typeof s!=='string'||s.length>512)||!Array.isArray(e.rows)||e.rows.length!==CASES.length)fail();
 let correct=0,contradicted=0,abstained=0,missing=0,total=0;
 for(let i=0;i<CASES.length;i++){
  const spec=CASES[i],row=e.rows[i];
  const comparison=await buildLocalComparison({...createComparisonFixture(spec.seconds,1),bus:spec.bus});
  const context={route:'comparison',guide:null,desktop:false,wavLoaded:false,comparison};
  const session=createCollectiveReview(context,{approved:true}),slots=session.brief.slots;session.cancel();
  const observations=inspectCollectiveReview(context).observations;total+=slots.length;
  if(row?.id!==spec.id||!Array.isArray(row.positions))fail();
  if(exact(row,['id','positions','error'])&&row.error==='provider-refused'&&row.positions.length===0){missing+=slots.length;continue;}
  if(!exact(row,['id','positions','calls','elapsedMs','providerResponseReceived'])||row.providerResponseReceived!==true||!finite(row.elapsedMs)||row.positions.length!==slots.length||!Array.isArray(row.calls)||row.calls.length!==2)fail();
  for(let j=0;j<2;j++){
   const c=row.calls[j],role=['telemetry','acoustics'][j];
   if(!exact(c,['role','positions','elapsedMs'])||c.role!==role||c.positions!==slots.filter(s=>s.specialistId===role).length||!finite(c.elapsedMs)||c.elapsedMs>row.elapsedMs)fail();
  }
  const seen=new Set();
  for(const p of row.positions){
   if(!exact(p,['role','proposition','expected','actual','verdict'])||!['affirm','deny','abstain'].includes(p.actual)||!slots.some(s=>s.specialistId===p.role&&s.propositionId===p.proposition))fail();
   const k=p.role+':'+p.proposition;if(seen.has(k))fail();seen.add(k);
   const expected=observations.find(o=>o.id===p.proposition).value?'affirm':'deny';
   const verdict=p.actual==='abstain'?'abstained':p.actual===expected?'consistent':'contradicted';
   if(p.expected!==expected||p.verdict!==verdict)fail();
   if(verdict==='consistent')correct++;else if(verdict==='contradicted')contradicted++;else abstained++;
  }
 }
 const scores={total,correct,contradicted,abstained,missing,accuracy:correct/total,baselineCorrect:total,complete:missing===0,passesInitialGate:correct===total};
 for(const [k,v] of Object.entries(scores))if(e[k]!==v)fail();
 // Resource observations deliberately not certified by this arithmetic audit.
 return {schemaVersion:1,digest,scores,scoreConsistencyVerified:true,fixtureTruthRecomputed:true,providerExecutionAuthenticated:false,resourceEvidenceVerified:false,releaseAuthorized:false};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 let handle;try{
  const args=process.argv.slice(2);if(args.length!==3||args[1]!=='--digest')fail();
  handle=await open(args[0],'r');const stat=await handle.stat();if(!stat.isFile()||stat.size>65536)fail();
  const buffer=Buffer.alloc(65537);let used=0;
  while(used<buffer.length){const {bytesRead}=await handle.read(buffer,used,buffer.length-used,null);if(!bytesRead)break;used+=bytesRead;}
  if(used>65536)fail();
  const report=await auditCollectiveEvaluation(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,used)),{digest:args[2]});
  console.log(JSON.stringify(report,null,2));if(!report.scores.passesInitialGate)process.exitCode=3;
 }catch{console.error('Qualification report refused.');process.exitCode=2;}finally{await handle?.close();}
}
