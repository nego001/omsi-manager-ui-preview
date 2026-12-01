// R05.5F.4: disclosure defaults are presentation-only; no audio or permission mutation.
export const SOUND_DISCLOSURES=Object.freeze(['rack','whole','repair','spectrum','loop','runtime']);
export function defaultSoundDisclosure(group,profile,dedicated=true){
 if(!SOUND_DISCLOSURES.includes(group))throw Error('UNKNOWN_SOUND_DISCLOSURE');
 if(!dedicated||profile==='professional'||profile==='engineering')return true;
 return false;
}
export function soundDisclosureOpen(group,profile,dedicated,overrides){
 const initial=defaultSoundDisclosure(group,profile,dedicated);
 const key=(dedicated?profile:'library')+':'+group;
 return typeof overrides?.[key]==='boolean'?overrides[key]:initial;
}
export function setSoundDisclosure(overrides,group,profile,dedicated,open){
 defaultSoundDisclosure(group,profile,dedicated);
 if(typeof open!=='boolean')throw Error('INVALID_SOUND_DISCLOSURE');
 return {...overrides,[(dedicated?profile:'library')+':'+group]:open};
}
