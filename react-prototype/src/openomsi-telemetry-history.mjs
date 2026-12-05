// R05.5D.3 — bounded in-memory projection of already decoded bridge records.
export const HISTORY_LIMIT=600,EVENT_LIMIT=120,STALE_MS=1500;
export function createTelemetryHistory({clock=()=>performance.now()}={}){
 let latest=null,receivedAt=null,history=[],events=[],received=0,missing=0;
 function addEvent(record,kind,value){events.push({timeMs:record.receivedMs,sequence:record.sequence,kind,value});if(events.length>EVENT_LIMIT)events.shift();}
 function ingest(record){
  if(!record||record.runtimeAttested!==false||record.audioMeasured!==false||!Number.isSafeInteger(record.sequence)||record.sequence<1||!Number.isSafeInteger(record.receivedMs)||record.receivedMs<0||!Number.isSafeInteger(record.missingEstimate)||record.missingEstimate<0||!record.signals||!record.custom||typeof record.active!=='boolean')throw Error('DASHBOARD_RECORD_REFUSED');
  if(latest&&(record.sequence<=latest.sequence||record.receivedMs<latest.receivedMs))throw Error('DASHBOARD_ORDER_REFUSED');
  const changed=latest&&(record.busFile!==latest.busFile||record.active!==latest.active);
  if(changed){history=[];events=[];addEvent(record,'vehicle-context-change',record.busFile);}
  const s=record.signals;
  if(record.missingEstimate){missing=Math.min(Number.MAX_SAFE_INTEGER,missing+record.missingEstimate);addEvent(record,'sequence-gap',record.missingEstimate);}
  if(latest&&!changed&&record.active)for(const k of ['gear','engine','doors_open','handbrake','horn','stop_request'])if(s[k]!==null&&latest.signals[k]!==null&&s[k]!==latest.signals[k])addEvent(record,k,s[k]);
  history.push({timeMs:record.receivedMs,sequence:record.sequence,breakBefore:!latest||Boolean(changed)||record.missingEstimate>0||record.receivedMs-latest.receivedMs>STALE_MS,rpm:s.rpm,speed:s.speed,throttle:s.throttle,brake:s.brake,clutch:s.clutch});
  if(history.length>HISTORY_LIMIT)history.shift();
  latest=record;receivedAt=clock();received++;
 }
 function snapshot(){
  const ageMs=receivedAt===null?null:Math.max(0,Math.round(clock()-receivedAt));
  const status=!latest?'waiting':ageMs>STALE_MS?'stale':latest.active?'receiving':'no-player';
  return {status,ageMs,received,missingEstimate:missing,latest:status==='receiving'?latest:null,lastBusLabel:latest?.busFile??null,history:history.slice(),events:events.slice(),runtimeAttested:false,vehicleIdentityVerified:false,audioMeasured:false};
 }
 return Object.freeze({ingest,snapshot});
}
