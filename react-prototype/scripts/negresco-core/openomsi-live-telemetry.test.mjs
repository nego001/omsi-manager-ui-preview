import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rename,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {decodeOpenOmsiTelemetry,assessTelemetry,MAX_TELEMETRY_BYTES} from '../../src/openomsi-telemetry-v2.mjs';
import {readTelemetryFile,pollTelemetry} from '../openomsi-live-telemetry.mjs';
const v={version:2,pid:123,updated:1000,paused:false,player:{speed_kmh:42.5,delay_s:-3,passengers:20,x:123,y:456},duty:{line:'secret'},ai_buses:[]};
const enc=x=>Buffer.from(JSON.stringify(x));
test('R05.5D.1 projects documented fields only; unsupported audio and motor fields stay null',()=>{
 const s=decodeOpenOmsiTelemetry(enc(v));assert.deepEqual(s.player,{speedKmh:42.5,delaySeconds:-3,passengers:20});const r=assessTelemetry(s,null,1001);assert.equal(r.freshness,'fresh');for(const k of ['rpm','gear','gain','pitchRatio'])assert.equal(r[k],null);assert.equal(r.runtimeAttested,false);assert.equal(r.vehicleIdentityVerified,false);assert.equal(assessTelemetry(decodeOpenOmsiTelemetry(enc({...v,player:null,paused:true})),null,1001).player,null);
});
test('R05.5D.1 distinguishes stale, future, duplicate timestamp, regression and changed PID',()=>{
 const s=decodeOpenOmsiTelemetry(enc(v));assert.equal(assessTelemetry(s,null,1006).freshness,'stale');assert.equal(assessTelemetry(s,null,997).freshness,'future');assert.equal(assessTelemetry(s,s,1001).freshness,'same-timestamp');assert.equal(assessTelemetry(s,{...s,updated:1001},1001).freshness,'regressed');assert.equal(assessTelemetry(s,{...s,pid:124},1001).sessionChanged,true);
});
test('R05.5D.1 refuses unknown version, malformed UTF8, missing and invalid values, oversized content',()=>{
 for(const x of [{...v,version:3},{...v,pid:0},{...v,updated:null},{...v,paused:0},{...v,player:{...v.player,speed_kmh:'42'}},{...v,player:{...v.player,passengers:-1}}])assert.throws(()=>decodeOpenOmsiTelemetry(enc(x)));
 assert.throws(()=>decodeOpenOmsiTelemetry(Buffer.alloc(MAX_TELEMETRY_BYTES+1)));assert.throws(()=>decodeOpenOmsiTelemetry(Buffer.from([255])));
});
test('R05.5D.1 reads real disposable file replacements without modifying source and stops on abort',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'negresco-telemetry-'));const p=join(dir,'telemetry.json'),next=join(dir,'next.json');
 try{await writeFile(p,enc(v));assert.equal((await readTelemetryFile(p)).player.speedKmh,42.5);const w={...v,updated:Date.now()/1000,player:{...v.player,speed_kmh:55}};await writeFile(next,enc(w));await rename(next,p);const c=new AbortController(),records=[];await pollTelemetry(p,{count:3,intervalMs:250,signal:c.signal,onRecord:r=>{records.push(r);c.abort();}});assert.equal(records.length,1);assert.equal(records[0].player.speedKmh,55);assert.deepEqual(await readFile(p),enc(w));await assert.rejects(readTelemetryFile(next));}
 finally{await rm(dir,{recursive:true,force:true});}
});
test('R05.5D.1 absent file remains absent and never starts telemetry',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'negresco-telemetry-'));try{const p=join(dir,'telemetry.json'),records=[];await pollTelemetry(p,{count:1,onRecord:r=>records.push(r)});assert.equal(records[0].freshness,'unavailable');await assert.rejects(readFile(p));}finally{await rm(dir,{recursive:true,force:true});}
});
