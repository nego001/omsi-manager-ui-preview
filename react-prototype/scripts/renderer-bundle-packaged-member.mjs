// Archive inventory uses canonical slash paths; ASAR lookup uses native paths.
import {join} from 'node:path';
import {extractFile} from '@electron/asar';
export function nativeArchiveMember(name){
 if(typeof name!=='string'||!name.startsWith('dist/')||name.includes('\\')||
  name.split('/').some(p=>!p||p==='.'||p==='..'||/[:\x00-\x1f]/.test(p)))
  throw Error('INVALID_DIST_MEMBER');
 return join(...name.split('/'));
}
export function extractDistMember(archive,name){
 return extractFile(archive,nativeArchiveMember(name));
}
