// R05.5F.1: presentation preference only, not permissions or project persistence.
export const SOUND_MODE_KEY='negresco.sound-studio.experience.v1';
export const SOUND_PROFILES=Object.freeze(['simple','professional','engineering']);
const freezeRows=rows=>Object.freeze(rows.map(([id,label])=>Object.freeze({id,label})));
const common=[['all','Visão completa'],['editor','Editor e efeitos'],['mix','Multitrack'],['omsi','Projeto OMSI'],['batch','Lote WAV'],['comparison','Comparar sons']];
const routes=Object.freeze({
 simple:freezeRows([['home','Tarefas'],['editor','Editar áudio'],['omsi','Trabalhar com ônibus'],['comparison','Comparar sons']]),
 professional:freezeRows(common),
 engineering:freezeRows([common[0],common[5],common[3],common[1],common[2],common[4]])
});
export function normalizeSoundProfile(value){return SOUND_PROFILES.includes(value)?value:'simple';}
export function loadSoundProfile(getStorage){try{return normalizeSoundProfile(getStorage().getItem(SOUND_MODE_KEY));}catch{return 'simple';}}
export function saveSoundProfile(getStorage,profile){if(!SOUND_PROFILES.includes(profile))return false;try{getStorage().setItem(SOUND_MODE_KEY,profile);return true;}catch{return false;}}
export function soundRoutes(profile){return routes[normalizeSoundProfile(profile)];}
export function soundRoute(profile,remembered){const list=soundRoutes(profile);return list.some(x=>x.id===remembered)?remembered:list[0].id;}
export function createSoundNavigation(profile){return {profile:normalizeSoundProfile(profile),routes:{simple:'home',professional:'all',engineering:'all'}};}
export function changeSoundProfile(state,profile){if(!SOUND_PROFILES.includes(profile))return state;return {...state,profile};}
export function changeSoundRoute(state,route){if(!soundRoutes(state.profile).some(x=>x.id===route))return state;return {...state,routes:{...state.routes,[state.profile]:route}};}
export function activeSoundRoute(state){return soundRoute(state.profile,state.routes[state.profile]);}
