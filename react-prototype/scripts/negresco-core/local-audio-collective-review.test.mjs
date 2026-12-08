import test from 'node:test';import assert from 'node:assert/strict';
import {createCollectiveReview,inspectCollectiveReview} from '../../src/local-audio-collective-review.mjs';
import {buildLocalComparison} from '../../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from '../sound-comparison-fixture.mjs';
const ctx=(comparison=null)=>({route:'comparison',guide:null,desktop:false,wavLoaded:false,comparison});
async function fixture(){return ctx(await buildLocalComparison(createComparisonFixture(2,1)));}
const raw=(b,claims)=>JSON.stringify({schemaVersion:1,reviewId:b.reviewId,revisionId:b.revisionId,claims});
test('AI07.07C conflicting positions are confronted with actual coverage not majority voting',async()=>{
 const c=await fixture(),s=createCollectiveReview(c,{approved:true}),b=s.brief,o=inspectCollectiveReview(c).observations.find(x=>x.id==='declared-bus-complete');
 assert.equal(b.slots.length,5);
 const slots=b.slots.filter(x=>x.propositionId===o.id),r=s.review(raw(b,[{...slots[0],stance:'affirm'},{...slots[1],stance:'deny'}]),c),g=r.groups[0];
 assert.equal(g.disagreement,true);assert.equal(g.contradiction,true);assert.equal(g.observation.value,o.value);assert.deepEqual(g.positions.map(x=>x.verdict),o.value?['consistent','contradicted']:['contradicted','consistent']);assert.equal(r.modelExecuted,false);assert.equal(r.canExecute,false);assert.equal(r.physicalOriginVerified,false);
});
test('AI07.07C unanimous unsupported positions remain contradicted; omissions and abstentions stay incomplete',async()=>{
 const c=await fixture(),s=createCollectiveReview(c,{approved:true}),b=s.brief,o=inspectCollectiveReview(c).observations.find(x=>x.id==='declared-bus-complete');
 const slots=b.slots.filter(x=>x.propositionId===o.id),r=s.review(raw(b,[...slots.map(x=>({...x,stance:o.value?'deny':'affirm'})),{...b.slots.find(x=>x.propositionId==='arrival-coverage-complete'),stance:'abstain'}]),c);
 assert.equal(r.groups[0].status,'contradicted');assert.equal(r.groups[0].disagreement,false);assert.equal(r.groups[1].status,'incomplete');assert.equal(r.groups[2].status,'incomplete');assert.equal(r.unresolvedCount,2);
});
test('AI07.07C consent, exact role/evidence binding, duplicate and escalation rejection',async()=>{
 const c=await fixture();assert.throws(()=>createCollectiveReview(c),/REFUSED/);assert.throws(()=>createCollectiveReview(ctx(),{approved:true}),/REFUSED/);
 for(const change of [x=>[{...x,specialistId:'security'}],x=>[{...x,evidenceId:'wav-integrity'}],x=>[{...x,execute:true}],x=>[x,x],x=>[{...x,stance:'approved'}]]){
  const s=createCollectiveReview(c,{approved:true}),b=s.brief,x={...b.slots[0],stance:'affirm'};assert.throws(()=>s.review(raw(b,change(x)),c),/REFUSED/);assert.throws(()=>s.review(raw(b,[]),c),/REFUSED/);
 }
});
test('AI07.07C stale comparison and cancelled review cannot publish results',async()=>{
 const c=await fixture();let s=createCollectiveReview(c,{approved:true}),b=s.brief;
 assert.throws(()=>s.review(raw(b,[]),ctx()),/CONTEXT_CHANGED/);
 s=createCollectiveReview(c,{approved:true});b=s.brief;const altered=ctx({...c.comparison,arrivalMatched:0});if(c.comparison.arrivalMatched!==0)assert.throws(()=>s.review(raw(b,[]),altered),/CONTEXT_CHANGED/);
 s=createCollectiveReview(c,{approved:true});b=s.brief;s.cancel();assert.throws(()=>s.review(raw(b,[]),c),/REFUSED/);
});
