import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,hkdfSync} from 'node:crypto';
import {SCHEMA,encodeFixtureRequest} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './fixture-session.mjs';
import {AUTH_SCHEMA,MAX_AUTH_WIRE_BYTES,createFixtureAuthenticator,createAuthenticatedFixtureSession,verifyAuthenticatedFixtureResponse} from './fixture-auth.mjs';
const refuse=/NEGRESCO_IPC_(AUTH|SESSION|FIXTURE)_REFUSED/;
const sessionId='ab'.repeat(16),foreign='cd'.repeat(16);
const secret=()=>Buffer.alloc(32,7);
const opts=()=>({scope:'synthetic-fixture',sessionId,openedAt:10,ttlTicks:20,maxMessages:3});
const auth=(role='client',patch={})=>createFixtureAuthenticator({scope:'synthetic-fixture',sessionId,secret:secret(),role,...patch});
const wire=(seq=1,id=sessionId,n=seq)=>encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:id,sequence:seq,requestWire:encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'protocol.describe',payload:{}})});
test('authenticated roundtrip correlates the inner response without authority',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret()),q=wire();
 const r=verifyAuthenticatedFixtureResponse(c,q,s.exchange(c.sign(q),10));
 assert.equal(r.sequence,1);assert.equal(r.operationsEnabled,false);assert.equal(r.nativeIsolationVerified,false);assert.equal(r.runtimeConnected,false);
 c.close();s.close();
});
test('HMAC request agrees with independently derived expected bytes',()=>{
 const c=auth(),f=JSON.parse(c.sign(wire())),{tag,...body}=f;
 const key=Buffer.from(hkdfSync('sha256',secret(),Buffer.from(sessionId,'hex'),Buffer.from(AUTH_SCHEMA+':request'),32));
 assert.equal(tag,createHmac('sha256',key).update(JSON.stringify(body),'ascii').digest('hex'));
 key.fill(0);c.close();
});
test('response uses a distinct direction key',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret()),f=JSON.parse(s.exchange(c.sign(wire()),10)),{tag,...body}=f;
 const requestKey=Buffer.from(hkdfSync('sha256',secret(),Buffer.from(sessionId,'hex'),Buffer.from(AUTH_SCHEMA+':request'),32));
 const responseKey=Buffer.from(hkdfSync('sha256',secret(),Buffer.from(sessionId,'hex'),Buffer.from(AUTH_SCHEMA+':response'),32));
 assert.notDeepEqual(requestKey,responseKey);
 assert.notEqual(tag,createHmac('sha256',requestKey).update(JSON.stringify(body),'ascii').digest('hex'));
 assert.equal(tag,createHmac('sha256',responseKey).update(JSON.stringify(body),'ascii').digest('hex'));
 requestKey.fill(0);responseKey.fill(0);c.close();s.close();
});
test('wrong shared secret refuses without consuming quota',()=>{
 const c=auth('client',{secret:Buffer.alloc(32,9)}),s=createAuthenticatedFixtureSession(opts(),secret());
 assert.throws(()=>s.exchange(c.sign(wire()),10),refuse);assert.equal(s.status().accepted,0);
 c.close();s.close();
});
test('tampered payload and tag fail authentication',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret());
 const f=JSON.parse(c.sign(wire()));f.wire=wire(2);
 assert.throws(()=>s.exchange(JSON.stringify(f),10),refuse);
 const g=JSON.parse(c.sign(wire()));g.tag=(g.tag[0]==='0'?'1':'0')+g.tag.slice(1);
 assert.throws(()=>s.exchange(JSON.stringify(g),11),refuse);assert.equal(s.status().accepted,0);
 c.close();s.close();
});
test('session label is bound to the MAC and inner envelope',()=>{
 const c=auth('client',{sessionId:foreign}),s=createAuthenticatedFixtureSession(opts(),secret());
 assert.throws(()=>c.sign(wire()),refuse);
 assert.throws(()=>s.exchange(c.sign(wire(1,foreign)),10),refuse);
 c.close();s.close();
});
test('direction reflection and wrong signing role are refused',()=>{
 const c=auth(),server=auth('server'),q=c.sign(wire());
 assert.throws(()=>c.verify(q),refuse);assert.throws(()=>server.sign(wire()),refuse);
 c.close();server.close();
});
test('authenticated replay and duplicate request ID remain denied',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret()),q=c.sign(wire());
 s.exchange(q,10);assert.throws(()=>s.exchange(q,11),refuse);
 assert.throws(()=>s.exchange(c.sign(wire(2,sessionId,1)),12),refuse);
 assert.equal(s.status().accepted,1);c.close();s.close();
});
test('valid HMAC cannot bypass sequence checks',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret());
 assert.throws(()=>s.exchange(c.sign(wire(2)),10),refuse);assert.equal(s.status().accepted,0);
 c.close();s.close();
});
test('expiry closes the server authenticator',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret());
 assert.throws(()=>s.exchange(c.sign(wire()),30),refuse);
 assert.equal(s.status().state,'expired');assert.equal(s.status().authenticationClosed,true);
 c.close();
});
test('clock rollback closes the server authenticator',()=>{
 const s=createAuthenticatedFixtureSession(opts(),secret());s.advance(15);
 assert.throws(()=>s.advance(14),refuse);assert.equal(s.status().authenticationClosed,true);
});
test('quota terminal response is signed before closing server keys',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession({...opts(),maxMessages:1},secret()),q=wire();
 const reply=s.exchange(c.sign(q),10);assert.equal(s.status().state,'exhausted');assert.equal(s.status().authenticationClosed,true);
 assert.equal(verifyAuthenticatedFixtureResponse(c,q,reply).sequence,1);
 assert.throws(()=>s.exchange(c.sign(wire(2)),11),refuse);c.close();
});
test('explicit close is irreversible for both roles',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret());
 assert.equal(c.close(),true);assert.equal(c.close(),false);assert.equal(s.close(),true);assert.equal(s.close(),false);
 assert.throws(()=>c.sign(wire()),refuse);assert.throws(()=>c.verify('{}'),refuse);assert.equal(s.status().authenticationClosed,true);
});
test('caller buffer mutation cannot change an existing owned key',()=>{
 const k=secret(),c=auth('client',{secret:k}),s=createAuthenticatedFixtureSession(opts(),secret());k.fill(0);
 assert.equal(verifyAuthenticatedFixtureResponse(c,wire(),s.exchange(c.sign(wire()),10)).sequence,1);c.close();s.close();
});
test('closing authenticator does not mutate caller key or expose derived key',()=>{
 const k=secret(),c=auth('client',{secret:k});c.close();
 assert.deepEqual(k,secret());assert.deepEqual(Object.keys(c).sort(),['close','sign','status','verify']);
 assert.equal(c.status().closed,true);
});
test('malformed or oversized frames are refused',()=>{
 const s=auth('server');
 for(const v of [null,{},Buffer.from('{}'),'','{','é','x'.repeat(MAX_AUTH_WIRE_BYTES+1)])assert.throws(()=>s.verify(v),refuse);
 s.close();
});
test('noncanonical envelopes and unknown fields are refused',()=>{
 const c=auth(),s=auth('server'),q=c.sign(wire());
 for(const v of [q+' ',q.replace('"direction":"request"','"direction":"request","direction":"request"'),JSON.stringify({...JSON.parse(q),operationsEnabled:true}),q.replace(AUTH_SCHEMA,'negresco.ipc-auth-fixture.v2')])assert.throws(()=>s.verify(v),refuse);
 c.close();s.close();
});
test('wrong tags are refused including noncanonical hex',()=>{
 const c=auth(),s=auth('server'),f=JSON.parse(c.sign(wire()));
 for(const tag of ['0'.repeat(63),'g'.repeat(64),f.tag.toUpperCase(),null])assert.throws(()=>s.verify(JSON.stringify({...f,tag})),refuse);
 c.close();s.close();
});
test('authenticated response still requires matching original request',()=>{
 const c=auth(),s=createAuthenticatedFixtureSession(opts(),secret()),q=wire(),reply=s.exchange(c.sign(q),10);
 assert.throws(()=>verifyAuthenticatedFixtureResponse(c,wire(2),reply),refuse);c.close();s.close();
});
test('rejects invalid authenticator options without accessing getters',()=>{
 for(const patch of [{scope:'real-mod'},{sessionId:'x'},{secret:Buffer.alloc(31)},{secret:'key'},{role:'both'},{extra:true}])assert.throws(()=>auth('client',patch),refuse);
 let called=false;const o={scope:'synthetic-fixture',sessionId,role:'client'};Object.defineProperty(o,'secret',{enumerable:true,get(){called=true;return secret();}});
 assert.throws(()=>createFixtureAuthenticator(o),refuse);assert.equal(called,false);
});
test('equal keys and session labels across fresh instances are not global replay protection',()=>{
 const c=auth(),a=createAuthenticatedFixtureSession(opts(),secret()),b=createAuthenticatedFixtureSession(opts(),secret()),q=c.sign(wire());
 assert.equal(a.exchange(q,10),b.exchange(q,10));c.close();a.close();b.close();
});
