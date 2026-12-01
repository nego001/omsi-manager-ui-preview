// R05.5E.2C — arrival-clock correlation; not device or simulator clock synchronization.
export const MAX_SESSION_RECORDS=2048,MAX_ARRIVAL_SKEW_MS=150,MAX_ARRIVAL_GAP_MS=500;
const fail=()=>{throw Error('CAPTURE_SYNC_REFUSED');};
const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function createSessionTimeline(){
 const records=[];let previous=null;
 return Object.freeze({
  ingest(record,arrivalMs){
   if(records.length>=MAX_SESSION_RECORDS||!record||!Number.isSafeInteger(record.sequence)||record.sequence<1||!number(arrivalMs,0,120000)||typeof record.active!=='boolean'||!record.signals||!record.custom||!Number.isSafeInteger(record.missingEstimate)||record.missingEstimate<0)fail();
   if(previous&&(arrivalMs<previous.arrivalMs||record.sequence<=previous.sequence))fail();
   const row={arrivalMs,sequence:record.sequence,active:record.active,busFile:record.busFile,signals:{...record.signals},custom:{...record.custom},missingEstimate:record.missingEstimate,breakBefore:!previous||record.missingEstimate>0||record.sequence!==previous.sequence+1||arrivalMs-previous.arrivalMs>MAX_ARRIVAL_GAP_MS||record.active!==previous.active||record.busFile!==previous.busFile};
   records.push(row);previous=row;
  },
  snapshot(){return structuredClone(records);}
 });
}
export function correlateCaptureArrival(capture,records){
 const a=capture?.evidence,t=capture?.timing;
 if(!a||!t||a.rate!==48000||a.channels!==2||!number(a.durationMs,1000,60000)||!Array.isArray(a.windows)||a.windows.length<1||a.windows.length>240||!Array.isArray(records)||records.length>MAX_SESSION_RECORDS||!number(t.captureStartMs,0,120000)||!number(t.firstChunkArrivalMs,0,68000)||!Number.isSafeInteger(t.firstChunkBytes)||t.firstChunkBytes<1||t.firstChunkBytes>a.frames*4)fail();
 // First received bytes may be buffered. This is an approximate nominal origin, not a bound.
 const estimatedOriginMs=t.captureStartMs+t.firstChunkArrivalMs-t.firstChunkBytes/192;
 let j=0,matched=0;const states={};
 const rows=a.windows.map(w=>{
  const targetMs=estimatedOriginMs+(w.startMs+w.endMs)/2;
  while(j+1<records.length&&records[j+1].arrivalMs<=targetMs)j++;
  const left=records[j],right=records[j+1];let status='outside-coverage',sample=null,skewMs=null;
  if(left&&targetMs>=records[0].arrivalMs&&targetMs<=records.at(-1).arrivalMs){
   if(right?.breakBefore&&targetMs>left.arrivalMs&&targetMs<right.arrivalMs)status='gap-or-context-change';
   else{
    const c=right&&Math.abs(right.arrivalMs-targetMs)<Math.abs(left.arrivalMs-targetMs)?right:left;
    const skew=c.arrivalMs-targetMs;
    if(Math.abs(skew)>MAX_ARRIVAL_SKEW_MS)status='outside-skew';
    else if(!c.active||!c.busFile)status='no-vehicle-context';
    else{status='arrival-correlated-estimate';sample=c.sequence;skewMs=skew;matched++;}
   }
  }
  states[status]=(states[status]??0)+1;
  return {firstFrame:w.firstFrame,targetMs,status,sequence:sample,arrivalSkewMs:skewMs};
 });
 return {method:'shared-process-arrival-clock',estimatedAudioOriginMs:estimatedOriginMs,maxArrivalSkewMs:MAX_ARRIVAL_SKEW_MS,matched,total:rows.length,states,rows,hardwareLatencyKnown:false,absoluteErrorBoundMs:null,clockSynchronizationVerified:false,driftEstimated:false,runtimeAttested:false,simulatorOriginVerified:false,layerIsolationVerified:false};
}
