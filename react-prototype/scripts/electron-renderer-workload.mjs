// F4.08A.9: bounded workload for Playwright's isolated test window.
const refuse=()=>{throw Error('NEGRESCO_RENDERER_WORKLOAD_REFUSED');};
// Self-contained function: Playwright serializes it into the test renderer.
// Deadline checked after each 4096 operations; hard cap protects a stalled clock.
// No I/O, global writes, or game content. Not a performance benchmark.
export function runBoundedRendererWorkload(){
 const start=performance.now();let value=1,iterations=0;
 while(performance.now()-start<250&&iterations<1073741824){
  for(let j=0;j<4096;j++)value=(Math.imul(value,1664525)+1013904223)|0;
  iterations+=4096;
 }
 const elapsed=performance.now()-start;
 return {elapsed,iterations,value};
}
export function classifyRendererWorkloadResult(v){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==3)refuse();
 const q={};for(const k of ['elapsed','iterations','value']){
  const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();q[k]=d.value;
 }
 if(typeof q.elapsed!=='number'||!Number.isFinite(q.elapsed)||q.elapsed<0||
 !Number.isSafeInteger(q.iterations)||q.iterations<0||q.iterations>1073741824||q.iterations%4096!==0||
 !Number.isInteger(q.value)||q.value< -2147483648||q.value>2147483647)refuse();
 if(q.elapsed>=1500)return 'duration-exceeded';
 if(q.elapsed<250)return q.iterations===1073741824?'iteration-cap-reached':'duration-incomplete';
 if(q.iterations===0)return 'no-work-observed';
 return 'duration-completed';
}
