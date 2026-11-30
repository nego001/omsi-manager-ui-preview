import type {Restoration} from './sound-restoration-core.mjs';
export function createRestorationFixture():Readonly<{rate:number;profileFrames:number;clean:readonly number[];noisy:readonly number[];rail:readonly number[]}>;
export function evaluateRestorationFixture(settings:{strength:number;declick:boolean}):Readonly<{fixture:ReturnType<typeof createRestorationFixture>;result:Restoration;baselineSnrDb:number|null;treatedSnrDb:number|null;improvementDb:number|null;evaluationFrames:number}>;
