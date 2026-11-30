import type {DspStage} from './sound-dsp-core.mjs';
import type {LocalWavRender} from './local-wav-render.mjs';
export function renderLocalWavRack(bytes:ArrayBuffer,chain:DspStage[],ceilingDb?:number,blockFrames?:number):LocalWavRender&Readonly<{scratchBytes:number}>;
