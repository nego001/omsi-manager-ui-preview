// Read-only receiver: explicitly started; IPv4 loopback only; no simulator mutation.
import {createSocket} from 'node:dgram';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {BRIDGE_PORT,decodeBridgePacket,trackBridgeSequence} from '../src/openomsi-advanced-bridge.mjs';
export async function receiveBridge({port=BRIDGE_PORT,durationMs=60000,maxPackets=6000,signal,onRecord=()=>{},onReady=()=>{}}={}){
 if(!Number.isInteger(port)||port<0||port>65535||!Number.isSafeInteger(durationMs)||durationMs<100||durationMs>3600000||!Number.isSafeInteger(maxPackets)||maxPackets<1||maxPackets>36000||typeof onRecord!=='function'||typeof onReady!=='function')throw Error('BRIDGE_RECEIVER_REFUSED');
 if(signal?.aborted)return {accepted:0,rejected:0};
 const socket=createSocket('udp4');let accepted=0,rejected=0,previous=null,timer,done=false,started=performance.now();
 return new Promise((resolveResult,reject)=>{
  function finish(err){if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);const end=()=>err?reject(err):resolveResult({accepted,rejected});try{socket.close(end);}catch{end();}}
  function stop(){finish();}
  signal?.addEventListener('abort',stop,{once:true});
  socket.on('error',finish);
  socket.on('message',(msg,remote)=>{
   if(done)return;
   if(remote.address!=='127.0.0.1'){rejected++;return;}
   let packet;try{packet=decodeBridgePacket(msg);}catch{rejected++;return;}
   const order=trackBridgeSequence(packet,previous);
   if(order.order==='regressed-or-restarted'||order.order==='duplicate'){rejected++;return;}
   previous=packet.sequence;accepted++;
   try{onRecord(Object.freeze({...packet,order:order.order,missingEstimate:order.missingEstimate,receivedMs:Math.round(performance.now()-started)}));}catch(e){finish(e);return;}
   if(accepted>=maxPackets)finish();
  });
  socket.bind({port,address:'127.0.0.1',exclusive:true},()=>{if(done)return;started=performance.now();timer=setTimeout(stop,durationMs);try{onReady(socket.address().port);}catch(e){finish(e);}});
 });
}
async function main(args){
 if(args.length!==0&&(args.length!==2||args[0]!=='--seconds'||!/^[1-9][0-9]{0,3}$/.test(args[1]))){process.stderr.write('Usage: node scripts/openomsi-advanced-bridge.mjs [--seconds 60]\n');process.exitCode=2;return;}
 const c=new AbortController(),stop=()=>c.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{const summary=await receiveBridge({durationMs:args.length?Number(args[1])*1000:60000,signal:c.signal,onReady:p=>process.stderr.write('Listening on 127.0.0.1:'+p+'\n'),onRecord:r=>{if(!process.stdout.write(JSON.stringify(r)+'\n'))c.abort();}});process.stderr.write(JSON.stringify(summary)+'\n');}
 catch{process.stderr.write('Bridge receiver refused or port unavailable.\n');process.exitCode=1;}
 finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await main(process.argv.slice(2));
