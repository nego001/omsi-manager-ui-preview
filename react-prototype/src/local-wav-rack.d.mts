import type {DspStage} from './sound-dsp-core.mjs';
import type {LocalWavRender} from './local-wav-render.mjs';
export function renderLocalWavRack(bytes:ArrayBuffer,chain:DspStage[],ceilingDb?:number,blockFrames?:number):LocalWavRender&Readonly<{scratchBytes:number}>;

export function renderLocalWavRackAsync(bytes:ArrayBuffer,chain:DspStage[],ceilingDb?:number,blockFrames?:number,isCurrent?:()=>boolean):Promise<LocalWavRender&Readonly<{scratchBytes:number}>>;
