// R05.5E.3B: evidence-linked local guidance. Consumes freshly computed comparison only.
const fail=()=>{throw Error('AUDIO_DIAGNOSTICS_REFUSED');};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const num=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export const LOW_COVERAGE_RATIO=.8,MAX_DIAGNOSTICS=512;
export function diagnoseAudioComparison(report){
 if(report?.method!=='descriptive-mixed-output-association'||!Array.isArray(report.windows)||!int(report.windowsTotal,1,240)||report.windows.length!==report.windowsTotal||!Array.isArray(report.layers)||report.layers.length>128||!int(report.arrivalMatched,0,report.windowsTotal)||!int(report.declaredBusMatched,0,report.arrivalMatched)||report.perLayerAudioMeasured!==false||report.causalAttributionVerified!==false)fail();
 const findings=[],n=report.windowsTotal;
 const add=(code,severity,scope,evidence,action)=>{if(findings.length<MAX_DIAGNOSTICS)findings.push({code,severity,scope,evidence,action,automaticEdit:false});};
 const ratio=report.declaredBusMatched/n;
 if(!report.arrivalMatched)add('NO_TELEMETRY_MATCH','review','session',{matched:0,total:n},'Verificar se o plugin e a gravação foram iniciados na mesma sessão.');
 else if(!report.declaredBusMatched)add('NO_BUS_MATCH','review','session',{arrivalMatched:report.arrivalMatched,busMatched:0},'Conferir o caminho BUS declarado; não substituir nomes automaticamente.');
 else if(ratio<LOW_COVERAGE_RATIO)add('LOW_DECLARED_BUS_COVERAGE','review','session',{matched:report.declaredBusMatched,total:n,ratio,heuristicThreshold:LOW_COVERAGE_RATIO},'Repetir a coleta com telemetria contínua e o mesmo veículo.');
 const channelStats=[0,1].map(channel=>({channel,windows:0,silentWindows:0,railWindows:0,railSamples:0,noSpectrumWindows:0}));
 const states={},unresolvedByLine=new Map();
 for(const w of report.windows){
  if(!Array.isArray(w.observed)||w.observed.length!==2||!Array.isArray(w.declared)||w.declared.length>128||typeof w.status!=='string')fail();
  states[w.status]=(states[w.status]??0)+1;
  for(const row of w.declared)if(row.status==='unresolved'){
   let detail=unresolvedByLine.get(row.line);if(!detail){detail={missing:new Set(),invalid:new Set()};unresolvedByLine.set(row.line,detail);}
   for(const k of row.missing??[])detail.missing.add(k);for(const k of row.invalid??[])detail.invalid.add(k);
  }
  for(let i=0;i<2;i++){
   const o=w.observed[i],s=channelStats[i];
   if(o.channel!==i||typeof o.silent!=='boolean'||!int(o.railSamples,0,12000)||!num(o.rms,0,1)||!num(o.peak,0,1)||(o.peakBinHz!==null&&!num(o.peakBinHz,0,24000)))fail();
   s.windows++;if(o.silent)s.silentWindows++;if(o.railSamples>0)s.railWindows++;s.railSamples+=o.railSamples;if(o.peakBinHz===null)s.noSpectrumWindows++;
  }
 }
 for(const s of channelStats){
  if(s.silentWindows===n)add('DIGITAL_SILENCE_ALL_WINDOWS','review',{channel:s.channel},{silentWindows:n,total:n},'Conferir a saída selecionada e se havia reprodução durante a gravação.');
  else if(s.silentWindows>0)add('DIGITAL_SILENCE_WINDOWS','info',{channel:s.channel},{silentWindows:s.silentWindows,total:n},'Ouvir os trechos silenciosos; pausas podem ser intencionais.');
  if(s.railSamples>0)add('PCM_RAIL_SAMPLES','review',{channel:s.channel},{railSamples:s.railSamples,railWindows:s.railWindows,total:n},'Ouvir os trechos no limite digital e revisar os níveis; isto não comprova distorção por clipping.');
 }
 for(const l of report.layers){
  if(!int(l.line,1,1000000)||typeof l.path!=='string'||!l.statusCounts||!Array.isArray(l.channels)||l.channels.length!==2)fail();
  const scope={line:l.line,path:l.path};
  const count=k=>{const v=l.statusCounts[k]??0;if(!int(v,0,report.declaredBusMatched))fail();return v;};
  const unresolved=count('unresolved'),unsupported=count('unsupported'),trigger=count('trigger-not-observed');
  if(unresolved){
   const {missing:names,invalid}=unresolvedByLine.get(l.line)??{missing:new Set(),invalid:new Set()};
   add('UNRESOLVED_LAYER','review',scope,{windows:unresolved,missing:[...names].sort(),invalid:[...invalid].sort()},'Conferir nomes exatos e valores das variáveis na ponte de telemetria; não inventar valores ausentes.');
  }
  if(unsupported)add('UNSUPPORTED_LAYER','review',scope,{windows:unsupported},'Revisar diretivas e condições no CFG; nenhuma correção automática foi proposta.');
  if(trigger)add('TRIGGER_NOT_OBSERVED','info',scope,{windows:trigger},'Coletar eventos do simulador antes de inferir disparos da camada.');
  for(const c of l.channels){
   if(!int(c.channel,0,1))fail();
   for(const [metric,a] of [['gain-vs-rms',c.declaredGainVsMixedRms],['pitch-vs-peak-bin',c.declaredPitchVsMixedPeakBin]]){
    if(!a||!int(a.pairs,0,report.declaredBusMatched)||!['descriptive-only','insufficient-pairs','insufficient-variation'].includes(a.status)||!(a.pearson===null||num(a.pearson,-1,1))||(a.status==='descriptive-only')!==(a.pearson!==null))fail();
    if(a.status!=='descriptive-only')continue;
    // A descriptive association is not an error, even when negative or weak.
    // No threshold-based gain or pitch recommendation on mixed audio.
   }
  }
 }
 return {schemaVersion:1,source:'fresh-comparison-deterministic-rules',coverage:{total:n,arrivalMatched:report.arrivalMatched,declaredBusMatched:report.declaredBusMatched,declaredBusRatio:ratio,states},channels:channelStats,findings,findingsTruncated:findings.length===MAX_DIAGNOSTICS,limitations:['mixed-output-not-isolated','arrival-clock-not-calibrated','session-source-not-authenticated','correlation-not-causation'],automaticEdits:false,sourceModified:false,simulatorOriginVerified:false,layerIsolationVerified:false,causalAttributionVerified:false};
}
