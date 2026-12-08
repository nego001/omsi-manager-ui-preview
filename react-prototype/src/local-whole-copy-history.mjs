// Whole-copy transactions only, independent of the range-edit history.
export const MAX_WHOLE_COPY_STATES=4,MAX_WHOLE_COPY_HISTORY_BYTES=32*1024*1024;
const fail=()=>{throw Error('WHOLE_COPY_HISTORY_REFUSED');};
function entry(render,goal,decision=null){
 if(render!==null&&(!(render?.bytes instanceof ArrayBuffer)||render.bytes.byteLength<44||render.bytes.byteLength>MAX_WHOLE_COPY_HISTORY_BYTES||render.sourceModified!==false))fail();
 if(goal!==null&&!['peak-headroom','low-cut','parametric-eq'].includes(goal))fail();
 if(decision!==null&&(!render||decision.origin!=='explicit-user-approval'||decision.selected?.goal!==goal||decision.selected.frames!==render.frames||decision.selected.rate!==render.rate||decision.selected.channels!==render.channels||decision.sourceModified!==false))fail();
 return Object.freeze({render,goal,decision});
}
function state(entries,index){return Object.freeze({entries:Object.freeze(entries),index});}
export function createWholeCopyHistory(render=null){return state([entry(render,null)],0);}
export function appendWholeCopy(history,render,goal,decision=null){
 if(!render||render.bytes?.byteLength>8*1024*1024)fail();
 const entries=[...history.entries.slice(0,history.index+1),entry(render,goal,decision)];
 const size=()=>entries.reduce((sum,e)=>sum+(e.render?.bytes.byteLength??0),0);
 while(entries.length>MAX_WHOLE_COPY_STATES||size()>MAX_WHOLE_COPY_HISTORY_BYTES)entries.shift();
 return state(entries,entries.length-1);
}
export function moveWholeCopy(history,direction){
 if(direction!==-1&&direction!==1)fail();
 const index=history.index+direction;
 return index<0||index>=history.entries.length?history:state([...history.entries],index);
}
