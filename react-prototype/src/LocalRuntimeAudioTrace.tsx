import {useEffect,useRef,useState} from 'react';
import type {VehicleAudioMap} from './local-vehicle-audio-map.mjs';
import {MAX_AUDIO_TRACE_BYTES,validateRuntimeAudioTrace,type AudioTraceReport} from './local-runtime-audio-trace.mjs';
export default function LocalRuntimeAudioTrace({map}:{map:VehicleAudioMap}){
 const [report,setReport]=useState<AudioTraceReport|null>(null),[note,setNote]=useState(''),[page,setPage]=useState(0);const epoch=useRef(0);
 useEffect(()=>()=>{epoch.current++;},[]);
 async function load(f:File|undefined){const token=++epoch.current;setReport(null);setNote('');setPage(0);if(!f)return;if(f.size>MAX_AUDIO_TRACE_BYTES){setNote('Relatório excede 2 MiB.');return;}try{const bytes=await f.arrayBuffer();if(token!==epoch.current)return;if(bytes.byteLength!==f.size)throw Error();setReport(validateRuntimeAudioTrace(bytes,map));}catch{if(token===epoch.current)setNote('Relatório recusado: confira o formato, limites e BUS selecionado.');}}
 return <fieldset><legend>Validação de observações sonoras</legend><p>Importe um JSON de observações externas. A origem é autodeclarada, não autenticada; nenhuma captura do simulador é iniciada.</p>
 <label>Relatório sonoro JSON <input aria-label="Relatório sonoro JSON" type="file" accept=".json,application/json" onChange={e=>{void load(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label>
 <button type="button" className="btn secondary" onClick={()=>{epoch.current++;setReport(null);setNote('');setPage(0);}}>Limpar observações</button>
 {note&&<p role="alert">{note}</p>}
 {report&&<><p data-testid="local-audio-trace-summary">{report.eventCount} eventos · {report.matched} correspondências · {report.unmatched} sem referência · {report.ambiguous} ambíguos · {report.dependencyReview} dependências para revisão</p><p>Origem declarada: {report.source} · Cobertura: {report.coveredDeclarations}/{report.eligibleDeclarations} declarações elegíveis</p><p>Amostras correlacionadas: {report.measurements} · Ganho máximo: {report.peakGain??'—'} · Razão pitch: {report.minPitch??'—'} a {report.maxPitch??'—'}</p>
 <div style={{overflowX:'auto'}}><table aria-label="Observações sonoras correlacionadas"><thead><tr><th>Tempo (ms)</th><th>Evento</th><th>CFG / linha</th><th>Nome</th><th>Estado</th></tr></thead><tbody>{report.results.slice(page*25,page*25+25).map((e,i)=><tr key={i}><td>{e.timeMs}</td><td>{e.kind}</td><td>{e.cfg}:{e.line}</td><td>{e.name}</td><td>{e.status}</td></tr>)}</tbody></table></div><button type="button" className="btn secondary" disabled={!page} onClick={()=>setPage(p=>p-1)}>Observações anteriores</button><button type="button" className="btn secondary" disabled={(page+1)*25>=report.eventCount} onClick={()=>setPage(p=>p+1)}>Próximas observações</button></>}
 <p>Correspondência nominal não prova execução, integridade WAV, correção de curvas, audibilidade ou compatibilidade.</p></fieldset>;
}
