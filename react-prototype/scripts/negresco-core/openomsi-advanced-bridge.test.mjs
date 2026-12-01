import test from 'node:test';import assert from 'node:assert/strict';
import {createSocket} from 'node:dgram';
import {decodeBridgePacket,trackBridgeSequence,MAX_BRIDGE_BYTES} from '../../src/openomsi-advanced-bridge.mjs';
import {receiveBridge} from '../openomsi-advanced-bridge.mjs';
const p={version:1,source:'negresco-openomsi-bridge',sequence:1,active:true};
const enc=x=>Buffer.from(JSON.stringify(x));
test('R05.5D.2 preserves actual zero and false, missing signals null, custom case, path is only a label',()=>{
 const r=decodeBridgePacket(enc({...p,rpm:0,engine:false,gear:-1,throttle:.5,busFile:'Vehicles\\Torino\\main.bus',custom:{RPM:1100,rpm:1200}}));
 assert.equal(r.signals.rpm,0);assert.equal(r.signals.engine,false);assert.equal(r.signals.brake,null);assert.equal(r.busFile,'Vehicles/Torino/main.bus');assert.equal(r.custom.RPM,1100);assert.equal(r.custom.rpm,1200);assert.equal(r.audioMeasured,false);assert.equal(r.runtimeAttested,false);
});
test('R05.5D.2 refuses wrong protocol, unknown fields, forged attestation, invalid ranges and unsafe labels',()=>{
 for(const bad of [{...p,version:2},{...p,runtimeAttested:true},{...p,gear:1.5},{...p,throttle:2},{...p,busFile:'../bus.bus'},{...p,active:false,rpm:0},{...p,custom:{bad:'1'}},{...p,custom:Object.fromEntries(Array.from({length:17},(_,i)=>['v'+i,i]))}])assert.throws(()=>decodeBridgePacket(enc(bad)));
 assert.throws(()=>decodeBridgePacket(Buffer.alloc(MAX_BRIDGE_BYTES+1)));assert.throws(()=>decodeBridgePacket(Buffer.from([255])));
 assert.equal(decodeBridgePacket(enc({...p,active:false})).signals.rpm,null);
});
test('R05.5D.2 sequence diagnostics expose gaps, duplication and restart ambiguity',()=>{
 for(const [prev,seq,order,n] of [[null,1,'first',0],[1,2,'next',0],[1,4,'gap',2],[2,2,'duplicate',0],[9,1,'regressed-or-restarted',0]])assert.deepEqual(trackBridgeSequence({sequence:seq},prev),{sequence:seq,order,missingEstimate:n});
});
test('R05.5D.2 receiver accepts real local UDP datagram and closes after limit',async()=>{
 const sender=createSocket('udp4'),records=[];
 try{const r=await receiveBridge({port:0,durationMs:3000,maxPackets:1,onReady:port=>sender.send(enc({...p,rpm:1234}),port,'127.0.0.1'),onRecord:v=>records.push(v)});assert.equal(r.accepted,1);assert.equal(records[0].signals.rpm,1234);assert.equal(records[0].runtimeAttested,false);}
 finally{try{sender.close();}catch{}}
});
test('R05.5D.2 pre-aborted receiver never binds',async()=>{const c=new AbortController();c.abort();assert.deepEqual(await receiveBridge({signal:c.signal,onReady:()=>assert.fail('bound')}),{accepted:0,rejected:0});});
