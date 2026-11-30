import {useEffect,useRef,useState} from 'react';
import {inventoryLocalVehicleAudio,type VehicleAudioInventory,type InventoryStatus} from './local-vehicle-audio-inventory.mjs';
import type {SelectedOmsiFile} from './local-omsi-rpm.mjs';
const qualityLabels={'full-scale-samples':'Amostras no limite digital (possível clipping)','digital-silence':'Silêncio digital','silent-channel':'Canal silencioso','very-low-level':'Nível muito baixo','dc-offset':'Deslocamento DC'};
const dbLabel=(v:number|null)=>v===null?'−∞ dBFS':v.toFixed(1)+' dBFS';
const statusLabels:Record<InventoryStatus,string>={'verified-pcm16':'PCM16 verificado','ambiguous-case':'Ambiguidade de maiúsculas','budget-refused':'Limite de leitura','read-failed':'Falha de leitura','invalid-or-unsupported-wav':'Formato inválido ou não suportado'};
export default function LocalVehicleAudioInventory({name,bytes,encoding,files}:{name:string;bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252';files:SelectedOmsiFile[]}){
 const [report,setReport]=useState<VehicleAudioInventory|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const epoch=useRef(0);
 useEffect(()=>()=>{epoch.current++;},[]);
 function clear(){epoch.current++;setBusy(false);setReport(null);setError('');setProgress('');setPage(0);}
 async function scan(){
  clear();const token=epoch.current;setBusy(true);
  try{const result=await inventoryLocalVehicleAudio(name,bytes,encoding,files,()=>token===epoch.current,(done,total)=>{if(token===epoch.current)setProgress(done+'/'+total+' WAVs');});if(token===epoch.current)setReport(result);}
  catch{if(token===epoch.current)setError('Inventário recusado: seleção alterada, CFG divergente ou limites inválidos.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 const rows=report?.rows.filter(r=>(filter==='all'||(filter==='unreferenced'?r.reference==='not-in-selected-cfg':filter==='issues'?r.status!=='verified-pcm16'||r.reference==='case-only':filter==='quality'?Boolean(r.quality?.warnings.length||r.rateMismatchLines.length||(r.loopDeclared&&r.quality?.loopSeamSuspect)):r.reference==='exact'))&&r.path.toLowerCase().includes(query.toLowerCase()))??[];
 return <fieldset><legend>Inventário sonoro do veículo</legend>
  <p>Leitura opcional dos WAVs da pasta já selecionada, incluindo os que não constam neste CFG. Limites: 32 MiB por WAV e 128 MiB por varredura. Arquivos não WAV não são lidos, exceto o CFG selecionado para confirmação de identidade.</p>
  <button type="button" className="btn secondary" disabled={busy} onClick={()=>void scan()}>Inventariar WAVs da pasta</button>
  <button type="button" className="btn secondary" disabled={!busy&&!report&&!error} onClick={clear}>{busy?'Cancelar inventário':'Limpar inventário'}</button>
  {busy&&<p role="status">Analisando {progress||'arquivos selecionados'}…</p>}{error&&<p role="alert">{error}</p>}
  {report&&<>
   <p data-testid="local-vehicle-inventory-summary">{report.counts['verified-pcm16']??0}/{report.wavCount} WAVs verificados · {report.rows.filter(r=>r.reference==='not-in-selected-cfg').length} não referenciados neste CFG</p>
   <p>{(report.totalWavBytes/1048576).toFixed(2)} MiB selecionados em WAV · {(report.readBytes/1048576).toFixed(2)} MiB solicitados para leitura. Arquivos sem referência neste CFG podem ser necessários para outras configurações.</p>
   <label>Buscar WAV <input aria-label="Buscar WAV no inventário" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
   <label>Filtro do inventário <select aria-label="Filtro do inventário" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}><option value="all">Todos</option><option value="referenced">Referenciados</option><option value="unreferenced">Não referenciados neste CFG</option><option value="issues">Com ressalvas</option><option value="quality">Alertas de sinal</option></select></label>
   <div style={{overflowX:'auto'}}><table aria-label="Inventário WAV do veículo"><thead><tr><th>Arquivo</th><th>Referência</th><th>Estado</th><th>Formato e duração</th><th>Qualidade do sinal</th><th>SHA-256</th></tr></thead><tbody>{rows.slice(page*20,page*20+20).map(r=><tr key={r.path}><td>{r.path}</td><td>{r.reference==='exact'?'Linhas '+r.lines.join(', '):r.reference==='case-only'?'Diferença de maiúsculas':'Não consta neste CFG'}</td><td>{statusLabels[r.status]}</td><td>{r.audio?r.audio.rate+' Hz · '+r.audio.channels+' canal(is) · '+r.audio.durationSeconds.toFixed(3)+' s':'—'}</td><td>{r.quality?<details><summary>{r.quality.warnings.length+r.rateMismatchLines.length+Number(r.loopDeclared&&r.quality.loopSeamSuspect)?'Revisar sinal':'Sem alertas medidos'}</summary><ul>{r.quality.warnings.map(w=><li key={w}>{qualityLabels[w]}</li>)}{r.rateMismatchLines.length>0&&<li>Taxa CFG diferente nas linhas {r.rateMismatchLines.join(', ')}</li>}{r.loopDeclared&&r.quality.loopSeamSuspect&&<li>Possível descontinuidade no loop</li>}</ul>{r.quality.channels.map((c,i)=><p key={i}>Canal {i+1}: pico {dbLabel(c.peakDbfs)} · RMS {dbLabel(c.rmsDbfs)} · {c.railSamples} amostra(s) no limite · DC {(c.dcOffset*100).toFixed(2)}% · salto de loop {(c.loopJump*100).toFixed(2)}%</p>)}</details>:'—'}</td><td>{r.sha256?<details><summary>Hash</summary><code style={{overflowWrap:'anywhere'}}>{r.sha256}</code></details>:'—'}</td></tr>)}</tbody></table></div>
   <button type="button" className="btn secondary" disabled={!page} onClick={()=>setPage(p=>p-1)}>Inventário anterior</button><button type="button" className="btn secondary" disabled={(page+1)*20>=rows.length} onClick={()=>setPage(p=>p+1)}>Próximo inventário</button>
   <p>{rows.length} resultado(s). Alertas heurísticos: amostras no limite não comprovam clipping, salto de loop não comprova estalo e diferenças de taxa podem ser intencionais. Não verifica execução no simulador nem autoriza alteração ou exclusão de arquivos.</p>
  </>}
 </fieldset>;
}
