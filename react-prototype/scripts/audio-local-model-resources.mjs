// AI07.03C.1 — operator-only resource observations; never a resource controller.
import {cpus,freemem,totalmem,platform,arch} from 'node:os';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
const refuse=()=>{throw Error('RESOURCE_LAB_REFUSED');};
const finite=(v,min=0)=>typeof v==='number'&&Number.isFinite(v)&&v>=min;
const validPid=p=>Number.isSafeInteger(p)&&p>0&&p<=2147483647;
export const MAX_RESOURCE_SAMPLES=4096;
export function parseLinuxProcessStat(raw,pid){
 if(!validPid(pid)||typeof raw!=='string'||raw.length>65536||!raw.startsWith(pid+' ('))refuse();
 // comm can contain spaces and closing parentheses; the final ')' terminates it.
 const end=raw.lastIndexOf(')');if(end<0)refuse();
 const fields=raw.slice(end+1).trim().split(/\s+/);
 if(fields.length<20||!['R','S','D','Z','T','t','X','x','K','W','P','I'].includes(fields[0]))refuse();
 const ticks=[fields[11],fields[12],fields[19]];
 if(ticks.some(x=>!x||!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x))))refuse();
 const [user,system,startTicks]=ticks.map(Number);
 if(!Number.isSafeInteger(user+system))refuse();
 return {startTicks,cpuTicks:user+system};
}
export function readLinuxProcess(pid){
 if(platform()!=='linux'||!validPid(pid))refuse();
 try{
  const dir='/proc/'+pid,first=parseLinuxProcessStat(readFileSync(dir+'/stat','utf8'),pid);
  const status=readFileSync(dir+'/status','utf8'),rss=/^VmRSS:\s+(\d+)\s+kB\s*$/m.exec(status);
  const last=parseLinuxProcessStat(readFileSync(dir+'/stat','utf8'),pid);
  if(!rss||first.startTicks!==last.startTicks||last.cpuTicks<first.cpuTicks||!Number.isSafeInteger(Number(rss[1])*1024))return null;
  return {pid,startTicks:last.startTicks,cpuTicks:last.cpuTicks,rssBytes:Number(rss[1])*1024};
 }catch{return null;}
}
export function sampleResources(pids=[]){
 const cores=cpus(),cpu=cores.map(c=>{const {user,nice,sys,idle,irq}=c.times;return {idle,total:user+nice+sys+idle+irq};});
 const client=process.cpuUsage();
 return {atMs:performance.now(),cores:cpu,systemFreeBytes:freemem(),systemTotalBytes:totalmem(),clientRssBytes:process.memoryUsage.rss(),clientCpuUs:client.user+client.system,processes:pids.map(readLinuxProcess)};
}
export function summarizeResourceSamples(samples,pids=[]){
 if(!Array.isArray(samples)||samples.length<2||samples.length>MAX_RESOURCE_SAMPLES||!Array.isArray(pids)||pids.length>4||new Set(pids).size!==pids.length||pids.some(p=>!validPid(p)))refuse();
 let prev=null,busy=0,total=0,validIntervals=0,peakClient=0,minFree=Infinity,maxGap=0,systemIntervalsComplete=true;
 for(const s of samples){
  if(!s||!finite(s.atMs)||!finite(s.clientRssBytes)||!finite(s.clientCpuUs)||!finite(s.systemFreeBytes)||!finite(s.systemTotalBytes,1)||s.systemFreeBytes>s.systemTotalBytes||!Array.isArray(s.cores)||!s.cores.length||s.cores.length>4096||s.cores.some(c=>!finite(c?.idle)||!finite(c?.total)||c.idle>c.total)||!Array.isArray(s.processes)||s.processes.length!==pids.length)refuse();
  peakClient=Math.max(peakClient,s.clientRssBytes);minFree=Math.min(minFree,s.systemFreeBytes);
  if(prev){
   if(s.atMs<prev.atMs||s.clientCpuUs<prev.clientCpuUs)refuse();
   maxGap=Math.max(maxGap,s.atMs-prev.atMs);
   if(s.cores.length!==prev.cores.length){systemIntervalsComplete=false;}
   else{
    let dt=0,di=0,valid=true;
    for(let i=0;i<s.cores.length;i++){const a=s.cores[i],b=prev.cores[i],t=a.total-b.total,idle=a.idle-b.idle;if(t<0||idle<0||idle>t){valid=false;break;}dt+=t;di+=idle;}
    if(valid&&dt>0){total+=dt;busy+=dt-di;validIntervals++;}else systemIntervalsComplete=false;
   }
  }
  prev=s;
 }
 const selected=pids.map((pid,index)=>{
  const rows=samples.map(s=>s.processes[index]),first=rows[0],last=rows.at(-1);
  let complete=Boolean(first),previous=null,peak=null;
  for(const row of rows){
   if(!row||row.pid!==pid||!Number.isSafeInteger(row.startTicks)||row.startTicks<0||!Number.isSafeInteger(row.cpuTicks)||row.cpuTicks<0||!Number.isSafeInteger(row.rssBytes)||row.rssBytes<0||row.startTicks!==first?.startTicks||previous&&row.cpuTicks<previous.cpuTicks){complete=false;continue;}
   previous=row;peak=Math.max(peak??0,row.rssBytes);
  }
  // Never merge reused PIDs or missing intervals into a complete measurement.
  return {pid,complete,peakSampledRssBytes:complete?peak:null,cpuTicksDelta:complete?last.cpuTicks-first.cpuTicks:null,descendantsIncluded:false};
 });
 const first=samples[0],last=samples.at(-1);
 return {sampleCount:samples.length,elapsedMs:last.atMs-first.atMs,maxSampleGapMs:maxGap,systemCpuBusyPercent:total>0?100*busy/total:null,systemCpuIntervals:validIntervals,systemIntervalsComplete,systemFreeBytesBefore:first.systemFreeBytes,systemFreeBytesAfter:last.systemFreeBytes,minimumSampledSystemFreeBytes:minFree,systemTotalBytes:first.systemTotalBytes,peakSampledClientRssBytes:peakClient,clientCpuUsDelta:last.clientCpuUs-first.clientCpuUs,selectedLinuxProcesses:selected,daemonProcessTreeMeasured:false,resourceLimitsEnforced:false};
}
export async function observeResourceRun(run,{pids=[],intervalMs=1000,signal,sample=sampleResources}={}){
 if(typeof run!=='function'||!Array.isArray(pids)||pids.length>4||pids.some(p=>!validPid(p))||new Set(pids).size!==pids.length||(pids.length&&platform()!=='linux')||!Number.isInteger(intervalMs)||intervalMs<250||intervalMs>5000||signal?.aborted)refuse();
 const samples=[sample(pids)];let saturated=false,samplingFailed=false;
 const timer=setInterval(()=>{if(samples.length>=MAX_RESOURCE_SAMPLES-1){saturated=true;return;}try{samples.push(sample(pids));}catch{samplingFailed=true;}},intervalMs);
 try{
  const result=await run();if(signal?.aborted)throw Error('RESOURCE_LAB_CANCELLED');
  clearInterval(timer);samples.push(sample(pids));
  const summary=summarizeResourceSamples(samples,pids);
  return {result,resources:{...summary,platform:platform(),architecture:arch(),intervalMs,samplingComplete:!saturated&&!samplingFailed,systemCpuScope:'whole-host',freeMemoryScope:'os-reported-free-not-available',clientScope:'current-node-process',physicalDeviceQualified:false}};
 }finally{clearInterval(timer);}
}
