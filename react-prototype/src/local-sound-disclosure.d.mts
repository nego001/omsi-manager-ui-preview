import type {SoundProfile} from './local-sound-experience.mjs';
export type SoundDisclosure='rack'|'whole'|'repair'|'spectrum'|'loop'|'runtime';
export const SOUND_DISCLOSURES:readonly SoundDisclosure[];
export function defaultSoundDisclosure(group:SoundDisclosure,profile:SoundProfile,dedicated?:boolean):boolean;
export function soundDisclosureOpen(group:SoundDisclosure,profile:SoundProfile,dedicated:boolean,overrides:Record<string,boolean>):boolean;
export function setSoundDisclosure(overrides:Record<string,boolean>,group:SoundDisclosure,profile:SoundProfile,dedicated:boolean,open:boolean):Record<string,boolean>;
