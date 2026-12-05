// AI07.02 — a projection of the current in-memory comparison, never an authority grant.
// Hashes bind selected input bytes and settings, not their physical provenance.
const hash=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const count=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export function inspectComparisonEvidence(context){
 const r=context?.route==='comparison'?context.comparison:null,i=r?.inputIdentity;
 if(!r||!i||i.schemaVersion!==1||!hash(i.wavSha256)||!hash(i.sessionSha256)||!hash(i.cfgSha256)||!hash(r.revisionId)||i.wavSha256!==r.wavSha256||i.bus!==r.expectedBus||typeof i.bus!=='string'||!['utf-8','windows-1252'].includes(i.encoding)||r.wavMatchesDeclaredHash!==true||r.sessionAuthenticityVerified!==false||r.sourceModified!==false||!count(r.windowsTotal,1,240)||!count(r.declaredBusMatched,0,r.windowsTotal)||!count(r.arrivalMatched,r.declaredBusMatched,r.windowsTotal))return {state:'unavailable',revisionId:null,records:[],physicalOriginVerified:false,automaticAction:false};
 const records=[
  {id:'selected-inputs',kind:'measurement',title:'Identidade dos arquivos selecionados',detail:'SHA-256 dos três arquivos e identidade da revisão, calculados localmente.',data:{...i},qualification:'Identidade dos bytes, não autenticidade da fonte.'},
  {id:'wav-integrity',kind:'verification',title:'Integridade WAV',detail:'Hash calculado coincide com a declaração da sessão.',data:{sha256:r.wavSha256},qualification:'Correspondência de hash não comprova origem do áudio.'},
  {id:'capture-declaration',kind:'declaration',title:'Identificação do veículo',detail:'Rótulo BUS selecionado para a comparação de telemetria.',data:{bus:i.bus,sessionAuthenticated:false},qualification:'Rótulo e sessão não autenticados; identidade física não comprovada.'},
  {id:'coverage',kind:'measurement',title:'Cobertura calculada',detail:r.declaredBusMatched+'/'+r.windowsTotal+' janelas com BUS correspondente.',data:{matched:r.declaredBusMatched,total:r.windowsTotal,arrivalMatched:r.arrivalMatched},qualification:'Associação temporal aproximada; não mede causalidade.'},
  {id:'causality',kind:'hypothesis',title:'Causa de diferenças sonoras',detail:'Nenhuma causa isolada foi demonstrada.',data:null,qualification:'Exige experimento controlado e evidência adicional.'},
  {id:'physical-listening',kind:'observation',title:'Observação de audição física',detail:'Nenhuma observação humana coletada por esta análise.',data:null,qualification:'Ainda não registrada.'}
 ];
 return {state:'current',revisionId:r.revisionId,records,physicalOriginVerified:false,automaticAction:false};
}
