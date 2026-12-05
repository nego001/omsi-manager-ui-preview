import {open,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {extname} from 'node:path';
import {MAX_LOCAL_CFG_BYTES} from '../src/local-omsi-cfg.mjs';
import {compileLiveAudioCfg} from '../src/local-live-audio-model.mjs';
export async function loadLiveAudioCfg(path,encoding){
 if(extname(path).toLowerCase()!=='.cfg')throw Error('CFG_REFUSED');
 const b=await lstat(path);if(!b.isFile()||b.isSymbolicLink()||b.size<1||b.size>MAX_LOCAL_CFG_BYTES)throw Error('CFG_REFUSED');
 const f=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
 try{const s=await f.stat();if(!s.isFile()||s.dev!==b.dev||s.ino!==b.ino||s.size!==b.size)throw Error('CFG_REFUSED');
 const buf=Buffer.alloc(s.size+1);let offset=0;while(offset<buf.length){const r=await f.read(buf,offset,buf.length-offset,offset);if(!r.bytesRead)break;offset+=r.bytesRead;}
 const after=await f.stat(),end=await lstat(path);
 if(offset!==s.size||after.size!==s.size||after.mtimeMs!==s.mtimeMs||!end.isFile()||end.isSymbolicLink()||end.dev!==s.dev||end.ino!==s.ino)throw Error('CFG_REFUSED');
 return compileLiveAudioCfg(buf.buffer.slice(buf.byteOffset,buf.byteOffset+offset),encoding);
 }finally{await f.close();}
}
export function parseLiveDashboardArgs(args){
 const options={seconds:120,cfg:null,bus:null,encoding:'windows-1252'},seen=new Set();
 const keys={'--seconds':'seconds','--cfg':'cfg','--bus':'bus','--encoding':'encoding'};
 if(args.length%2||args.length>8)throw Error('ARGS_REFUSED');
 for(let i=0;i<args.length;i+=2){const k=keys[args[i]],v=args[i+1];if(!Object.hasOwn(keys,args[i])||seen.has(k)||!v)throw Error('ARGS_REFUSED');seen.add(k);options[k]=v;}
 if(!/^[1-9][0-9]{0,3}$/.test(String(options.seconds))||Number(options.seconds)>3600||Boolean(options.cfg)!==Boolean(options.bus)||!['windows-1252','utf-8'].includes(options.encoding))throw Error('ARGS_REFUSED');
 if(options.bus&&(!/\.(bus|ovh)$/i.test(options.bus)||options.bus.length>512||/[:*?"<>|\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(options.bus)||!options.bus.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[. ]$/.test(s))))throw Error('ARGS_REFUSED');
 return {...options,seconds:Number(options.seconds)};
}
