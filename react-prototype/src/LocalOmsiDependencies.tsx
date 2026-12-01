import {useEffect,useRef,useState} from 'react';
import {resolveLocalOmsiDependencies,MAX_FOLDER_ENTRIES,type DependencyReport,type DependencyStatus} from './local-omsi-dependencies.mjs';
import LocalVehicleAudioInventory from './LocalVehicleAudioInventory';
import LocalOmsiRpmDesigner from './LocalOmsiRpmDesigner';
import LocalOmsiEventBench from './LocalOmsiEventBench';
import LocalControlledAudition from './LocalControlledAudition';
import type {SelectedOmsiFile} from './local-omsi-rpm.mjs';
const labels:Record<DependencyStatus,string>={'matched-pcm16':'WAV PCM16 verificado','missing':'Ausente na seleção','case-mismatch':'Diferença de maiúsculas','ambiguous-case':'Ambiguidade de maiúsculas','unsafe-or-invalid':'Referência não autorizada','budget-refused':'Limite de leitura','read-failed':'Falha de leitura','invalid-or-unsupported-wav':'WAV inválido ou não suportado'};
export default function LocalOmsiDependencies({name,bytes,encoding,beforeListen,stopRef}:{name:string;bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252';beforeListen:()=>void;stopRef:{current:()=>void}}){
 const rpmStop=useRef<()=>void>(()=>{}),eventStop=useRef<()=>void>(()=>{}),auditionStop=useRef<()=>void>(()=>{});
 useEffect(()=>{stopRef.current=()=>{rpmStop.current();eventStop.current();auditionStop.current();};return()=>{stopRef.current=()=>{};};},[stopRef]);
 const [files,setFiles]=useState<SelectedOmsiFile[]>([]);
 const [report,setReport]=useState<DependencyReport|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0);const epoch=useRef(0);
 useEffect(()=>()=>{epoch.current++;},[]);
 function clear(){stopRef.current();epoch.current++;setFiles([]);setBusy(false);setReport(null);setError('');setPage(0);}
 async function inspect(files:FileList|null){
  clear();if(!files?.length)return;
  if(files.length>MAX_FOLDER_ENTRIES){setError('Pasta excede 4096 arquivos.');return;}
  const token=epoch.current;setBusy(true);
  try{const selected=Array.from(files,f=>({path:f.webkitRelativePath,size:f.size,read:()=>f.arrayBuffer()}));
   const result=await resolveLocalOmsiDependencies(name,bytes,encoding,selected,()=>token===epoch.current);
   if(token===epoch.current){setFiles(selected);setReport(result);}
  }catch{if(token===epoch.current)setError('Seleção recusada: escolha a pasta que contém o mesmo CFG na raiz, com conteúdo idêntico e caminhos válidos.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 return <fieldset><legend>Dependências WAV do projeto OMSI</legend>
  <p>Selecione a pasta que contém o CFG aberto na raiz. O programa confirma os bytes do CFG e lê apenas WAVs com referência relativa exata dentro dessa seleção.</p>
  <label>Selecionar pasta sonora OMSI <input aria-label="Selecionar pasta sonora OMSI" type="file" multiple ref={el=>{el?.setAttribute('webkitdirectory','');}} disabled={busy} onChange={e=>{const files=e.currentTarget.files;void inspect(files);e.currentTarget.value='';}}/></label>
  {busy&&<p role="status">Verificando arquivos selecionados…</p>}{error&&<p role="alert">{error}</p>}
  {report&&<>
   <p data-testid="local-omsi-dependencies-summary">{report.counts['matched-pcm16']??0}/{report.rows.length} referências WAV verificadas · {report.entryCount} arquivos selecionados</p>
   <p>CFG idêntico confirmado · pasta {report.root} · {(report.readBytes/1048576).toFixed(2)} MiB solicitados para leitura.</p>
   <div style={{overflowX:'auto'}}><table aria-label="Dependências WAV selecionadas"><thead><tr><th>Linha</th><th>Referência</th><th>Diagnóstico</th><th>Arquivo candidato</th><th>Áudio</th></tr></thead><tbody>{report.rows.slice(page*20,page*20+20).map(row=><tr key={row.line}><td>{row.line}</td><td>{row.path}</td><td>{labels[row.status]}</td><td>{row.candidate??'—'}</td><td>{row.audio?row.audio.rate+' Hz · '+row.audio.channels+' canal(is) · '+row.audio.durationSeconds.toFixed(3)+' s'+(row.declaredRateDiffers?' · taxa declarada diferente (revisar)':''):'—'}</td></tr>)}</tbody></table></div>
   <button type="button" className="btn secondary" disabled={!page} onClick={()=>setPage(p=>p-1)}>Dependências anteriores</button><button type="button" className="btn secondary" disabled={(page+1)*20>=report.rows.length} onClick={()=>setPage(p=>p+1)}>Próximas dependências</button>
   <details><summary>WAVs sem correspondência exata ({report.unmatchedWavs.length})</summary><p>Primeiros 100 caminhos; podem ser usados por outras configurações.</p><ul>{report.unmatchedWavs.slice(0,100).map(p=><li key={p}>{p}</li>)}</ul></details>
   <LocalVehicleAudioInventory name={name} bytes={bytes} encoding={encoding} files={files}/>
   <LocalOmsiRpmDesigner name={name} bytes={bytes} encoding={encoding} files={files} report={report} beforeListen={beforeListen} stopRef={rpmStop}/>
   <LocalOmsiEventBench name={name} bytes={bytes} encoding={encoding} files={files} report={report} beforeListen={beforeListen} stopRef={eventStop}/>
   <LocalControlledAudition name={name} bytes={bytes} encoding={encoding} files={files} report={report} beforeListen={beforeListen} stopRef={auditionStop}/>
   <p>Verificação limitada à seleção e ao formato PCM16 suportado. Não confirma execução no jogo.</p>
  </>}
  <button type="button" className="btn secondary" disabled={!busy&&!report&&!error} onClick={clear}>Limpar verificação WAV</button>
 </fieldset>;
}
