export type OmsiCurvePoint={x:number;y:number};
export type OmsiPreviewLayer={id:string;path:string;volume:number;reference:number;position:number[];range:number;threshold:number;points:OmsiCurvePoint[]};
export function interpolateOmsiCurve(points:readonly OmsiCurvePoint[],x:number):number;
export const omsiPreviewIds:readonly string[];
export function createOmsiPreviewLayers():OmsiPreviewLayer[];
export function evaluateOmsiPreviewLayer(l:OmsiPreviewLayer,rpm:number):{gain:number;rate:number;condition:boolean};
export function formatOmsiPreview(layers:readonly OmsiPreviewLayer[]):string;
