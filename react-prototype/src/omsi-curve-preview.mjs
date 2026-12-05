// Only consumes validated, strictly increasing points from the parser.
export function interpolateOmsiCurve(points,x){
 if(x<=points[0].x)return points[0].y;
 if(x>=points.at(-1).x)return points.at(-1).y;
 let lo=0,hi=points.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].x<=x)lo=mid;else hi=mid;}
 const a=points[lo],b=points[hi];return a.y+(b.y-a.y)*((x-a.x)/(b.x-a.x));
}

const definitions=Object.freeze([
 Object.freeze({id:'low',path:'motor/low.wav',points:Object.freeze([1,.6,0])}),
 Object.freeze({id:'high',path:'motor/high.wav',points:Object.freeze([0,.6,1])})
]);
export const omsiPreviewIds=Object.freeze(definitions.map(x=>x.id));
export function createOmsiPreviewLayers(){
 return definitions.map(d=>({id:d.id,path:d.path,volume:.8,reference:1200,position:[0,-2,1],range:40,threshold:600,points:d.points.map((y,i)=>({x:600+i*900,y}))}));
}
export function evaluateOmsiPreviewLayer(l,rpm){
 return {gain:l.volume*interpolateOmsiCurve(l.points,rpm),rate:44100*rpm/l.reference,condition:rpm>=l.threshold};
}
export function formatOmsiPreview(layers){
 return layers.map(l=>['[loopsound]',l.path.replaceAll('/','\\'),44100,'engine_n',l.reference,l.volume,'[3d]',...l.position,l.range,'[conditionSingle]','engine_n',l.threshold,5,'[volcurve]','engine_n',...l.points.flatMap(p=>['[pnt]',p.x,p.y])].join('\n')).join('\n\n')+'\n';
}
