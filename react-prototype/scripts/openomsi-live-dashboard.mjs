// Explicit local dashboard, separate from Electron and its IPC/CSP.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {receiveBridge} from './openomsi-advanced-bridge.mjs';
import {createTelemetryHistory} from '../src/openomsi-telemetry-history.mjs';
import {html,css,js} from './openomsi-dashboard-assets.mjs';
import {loadLiveAudioCfg,parseLiveDashboardArgs} from './openomsi-live-audio-cfg.mjs';
import {evaluateLiveAudio} from '../src/local-live-audio-model.mjs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
export async function openDashboard(history){
 const token=randomBytes(24).toString('hex'),prefix='/'+token+'/';let host;
 const server=createServer((req,res)=>{
  const reply=(status,type,body)=>{res.writeHead(status,{...headers,'Content-Type':type});res.end(body);};
  if(req.method!=='GET'||req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host)||['cross-site','same-site'].includes(req.headers['sec-fetch-site'])){reply(403,'text/plain','Refused');return;}
  if(req.url===prefix){reply(200,'text/html; charset=utf-8',html);return;}
  if(req.url===prefix+'style.css'){reply(200,'text/css; charset=utf-8',css);return;}
  if(req.url===prefix+'app.js'){reply(200,'text/javascript; charset=utf-8',js);return;}
  if(req.url===prefix+'snapshot.json'){reply(200,'application/json; charset=utf-8',JSON.stringify(history.snapshot()));return;}
  reply(404,'text/plain','Not found');
 });
 server.maxConnections=16;server.requestTimeout=5000;server.headersTimeout=5000;server.keepAliveTimeout=1000;server.setTimeout(5000,s=>s.destroy());
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen({host:'127.0.0.1',port:0,exclusive:true},()=>{server.removeListener('error',fail);ok();});});
 host='127.0.0.1:'+server.address().port;
 return {url:'http://'+host+prefix,close:()=>new Promise(ok=>{server.close(()=>ok());server.closeAllConnections?.();})};
}
async function main(args){
 let options;try{options=parseLiveDashboardArgs(args);}catch{process.stderr.write('Usage: node scripts/openomsi-live-dashboard.mjs [--seconds 120] [--cfg /path/sound.cfg --bus Vehicles/Bus/main.bus] [--encoding utf-8]\n');process.exitCode=2;return;}
 const {seconds}=options;
 const controller=new AbortController(),stop=()=>controller.abort(),history=createTelemetryHistory();let dashboard;
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{const model=options.cfg?await loadLiveAudioCfg(resolve(options.cfg),options.encoding):null;const view={snapshot:()=>{const s=history.snapshot();return {...s,audio:model?evaluateLiveAudio(model,s,options.bus):null};}};dashboard=await openDashboard(view);await receiveBridge({durationMs:seconds*1000,maxPackets:Math.min(36000,seconds*30),signal:controller.signal,onReady:()=>process.stdout.write('Open locally: '+dashboard.url+'\n'),onRecord:r=>history.ingest(r)});}
 catch{process.stderr.write('Dashboard or telemetry receiver unavailable.\n');process.exitCode=1;}
 finally{if(dashboard)await dashboard.close();process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await main(process.argv.slice(2));
