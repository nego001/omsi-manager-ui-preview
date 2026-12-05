import test from 'node:test';import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {classifyLocalAudio,createLoopbackModelTransport,validateInstalledModel,MODEL,MODEL_OPTIONS} from '../audio-local-model-adapter.mjs';
import {evaluateLocalAudioModel,EVALUATION_CASES} from '../audio-local-model-evaluation.mjs';
const digest='a'.repeat(64),tags={models:[{name:MODEL,model:MODEL,digest,size:986000000,details:{format:'gguf'}}]};
const ctx={route:'editor',guide:null,desktop:false,wavLoaded:false,comparison:null};
const response=(intent='adjust')=>({model:MODEL,done:true,done_reason:'stop',response:JSON.stringify({intent}),total_duration:1000000});
async function server(handler,fn){const s=createServer(handler);await new Promise((ok,fail)=>{s.once('error',fail);s.listen(0,'127.0.0.1',ok);});try{return await fn(createLoopbackModelTransport({port:s.address().port,timeoutMs:3000}));}finally{s.closeAllConnections();await new Promise(ok=>s.close(ok));}}
test('AI07.03C actual disposable HTTP round trip uses fixed endpoints, bounded options and local answer',async()=>{
 const seen=[];await server((req,res)=>{seen.push(req.url);let raw='';req.on('data',c=>raw+=c);req.on('end',()=>{if(req.url==='/api/tags'){assert.equal(req.method,'GET');res.end(JSON.stringify(tags));return;}const body=JSON.parse(raw);assert.equal(req.method,'POST');assert.equal(body.model,MODEL);assert.deepEqual(body.options,MODEL_OPTIONS);assert.equal(body.keep_alive,0);assert.equal(body.stream,false);assert.deepEqual(JSON.parse(body.prompt),{question:'Como deixo o som menos áspero?',context:{route:'editor',evidenceAvailable:false}});res.end(JSON.stringify(response()));});},async transport=>{
 const r=await classifyLocalAudio('Como deixo o som menos áspero?',ctx,{digest,operatorApproved:true,transport});assert.equal(r.answer.intent,'adjust');assert.equal(r.answer.automaticAction,false);assert.equal(r.modelInferenceVerified,false);assert.equal(r.daemonEgressVerified,false);assert.equal(r.resourceLimitsEnforced,false);
 });assert.deepEqual(seen,['/api/tags','/api/generate']);
});
test('AI07.03C digest, local model metadata and explicit approval required before generation',async()=>{
 for(const bad of [{models:[]},{models:[{...tags.models[0],digest:'b'.repeat(64)}]},{models:[{...tags.models[0],remote_host:'remote'}]},{models:[{...tags.models[0],size:3*1024**3}]},{models:[tags.models[0],tags.models[0]]}])assert.throws(()=>validateInstalledModel(bad,digest));
 await assert.rejects(classifyLocalAudio('Pergunta',ctx,{digest,transport:()=>assert.fail('contacted daemon')}),/REFUSED/);
 await assert.rejects(classifyLocalAudio('Pergunta',ctx,{digest,operatorApproved:true,transport:async path=>{assert.equal(path,'/api/tags');return {models:[]};}}),/REFUSED/);
});
test('AI07.03C malformed, truncated and action-bearing model replies refuse',async()=>{
 for(const r of [{...response(),done_reason:'length'},{...response(),model:'remote'},{...response(),done:false},{...response(),response:'{"intent":"adjust","command":"write"}'},response('execute'),{...response(),response:'x'.repeat(1025)}]){
 await assert.rejects(classifyLocalAudio('Pergunta',ctx,{digest,operatorApproved:true,transport:async path=>path==='/api/tags'?tags:r}),/REFUSED/);
 }
});
test('AI07.03C loopback transport refuses redirects, oversized body and cancelled requests',async()=>{
 await server((req,res)=>{res.writeHead(302,{Location:'http://example.com/'});res.end();},async t=>await assert.rejects(t('/api/tags',null),/REFUSED/));
 await server((req,res)=>res.end('x'.repeat(300*1024)),async t=>await assert.rejects(t('/api/tags',null),/LIMIT|REFUSED/));
 const ctrl=new AbortController();ctrl.abort();await assert.rejects(createLoopbackModelTransport()('/api/tags',null,{signal:ctrl.signal}),/CANCELLED/);
 assert.throws(()=>createLoopbackModelTransport()('/api/pull',{}),/REFUSED/);
});
test('AI07.03C evaluation scores observed responses and incomplete run without claiming inference',async()=>{
 let index=0;const r=await evaluateLocalAudioModel({digest,operatorApproved:true,transport:async path=>path==='/api/tags'?tags:response(EVALUATION_CASES[index++].expected)});
 assert.equal(r.correct,EVALUATION_CASES.length);assert.equal(r.complete,true);assert.equal(r.modelInferenceVerified,false);assert.equal(r.baselineCorrect,6);
 const f=await evaluateLocalAudioModel({digest,operatorApproved:true,transport:async()=>({models:[]})});assert.equal(f.complete,false);assert.equal(f.completed,0);assert.equal(f.attempted,1);assert.equal(f.accuracy,0);
});
