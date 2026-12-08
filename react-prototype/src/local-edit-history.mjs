// R03.6: bounded in-memory snapshot history, independent of source file writes.
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {editLocalWav} from './local-wav-edit.mjs';
export const MAX_EDIT_HISTORY_BYTES=64*1024*1024,MAX_EDIT_HISTORY_STEPS=16;
const fail=()=>{throw Error('LOCAL_EDIT_HISTORY_REFUSED');};
const known=new WeakSet();
function state(original,entries,index){
 const s=Object.freeze({original,entries:Object.freeze(entries),index,retainedBytes:entries.reduce((n,e)=>n+e.bytes.byteLength,0)});
 known.add(s);return s;
}
function check(s){if(!known.has(s))fail();}
export function createLocalEditHistory(original){inspectLocalPcmWav(original);return state(original,[],0);}
export function currentLocalEdit(s){check(s);return s.index?s.entries[s.index-1]:null;}
export function appendLocalEdit(s,operation,first,end){
 check(s);
 const bytes=currentLocalEdit(s)?.bytes??s.original,m=inspectLocalPcmWav(bytes);
 if(!['trim','delete','silence','reverse','fade-in','fade-out','invert'].includes(operation)||!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<0||first>=end||end>m.frames)fail();
 const frames=operation==='trim'?end-first:operation==='delete'?m.frames-(end-first):m.frames;
 const entries=s.entries.slice(0,s.index),size=44+frames*m.channels*2;
 if(frames<1||entries.length>=MAX_EDIT_HISTORY_STEPS||entries.reduce((n,e)=>n+e.bytes.byteLength,0)+size>MAX_EDIT_HISTORY_BYTES)fail();
 const edit=editLocalWav(bytes,operation,first,end);
 return state(s.original,[...entries,edit],entries.length+1);
}
export function moveLocalEditHistory(s,direction){
 check(s);
 if(direction!==-1&&direction!==1)fail();
 const index=s.index+direction;
 if(index<0||index>s.entries.length)fail();
 return state(s.original,[...s.entries],index);
}
