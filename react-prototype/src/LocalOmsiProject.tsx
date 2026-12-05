import {useEffect,useRef,useState} from 'react';
import {inspectLocalOmsiCfg,MAX_LOCAL_CFG_BYTES,type LocalOmsiReport} from './local-omsi-cfg.mjs';
import LocalOmsiDependencies from './LocalOmsiDependencies';
import LocalOmsiDraftEditor from './LocalOmsiDraftEditor';
type Encoding='utf-8'|'windows-1252';
export default function LocalOmsiProject({beforeListen,stopRef}:{beforeListen:()=>void;stopRef:{current:()=>void}}){
 const [encoding,setEncoding]=useState<Encoding>('windows-1252'),[source,setSource]=useState<{name:string;bytes:ArrayBuffer}|null>(null),[report,setReport]=useState<LocalOmsiReport|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[page,setPage]=useState(0),[showRaw,setShowRaw]=useState(false);
 const epoch=useRef(0);
 useEffect(()=>()=>{epoch.current++;},[]);
 function inspect(bytes:ArrayBuffer,enc:Encoding){setReport(null);setError('');setPage(0);setShowRaw(false);try{setReport(inspectLocalOmsiCfg(bytes,enc));}catch{setError('Configuração inválida, codificação incorreta ou limites excedidos.');}}
 async function load(file:File|undefined){
  const token=++epoch.current;setSource(null);setReport(null);setError('');setBusy(false);setPage(0);setShowRaw(false);
  if(!file)return;
  if(!file.name.toLowerCase().endsWith('.cfg')||file.size>MAX_LOCAL_CFG_BYTES){setError('Selecione um CFG de até 1 MiB.');return;}
  setBusy(true);
  try{const bytes=await file.arrayBuffer();if(token===epoch.current){setSource({name:file.name,bytes});inspect(bytes,encoding);}}
  catch{if(token===epoch.current)setError('Não foi possível ler o CFG selecionado.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 return <fieldset><legend>Projeto sonoro OMSI · configuração local</legend>
  <details><summary>Inspecionar sound.cfg real</summary>
   <p>Escolha manualmente a configuração de um veículo. Nenhuma referência é aberta automaticamente e nenhuma instrução é executada.</p>
   <label>Codificação CFG <select aria-label="Codificação CFG OMSI" value={encoding} disabled={busy} onChange={e=>{const enc=e.target.value as Encoding;setEncoding(enc);if(source)inspect(source.bytes,enc);}}><option value="windows-1252">Windows-1252</option><option value="utf-8">UTF-8</option></select></label>
   <label>Selecionar configuração OMSI <input aria-label="Selecionar configuração OMSI" type="file" accept=".cfg" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void load(f);}}/></label>
   {busy&&<p role="status">Lendo configuração…</p>}{error&&<p role="alert">{error}</p>}
   {source&&<p>{source.name} · {source.bytes.byteLength} bytes</p>}
   {report&&<>
    <p data-testid="local-omsi-summary">{report.layers.length} camada(s) · {report.directives.length} diretiva(s) · {report.issues.length} aviso(s)</p>
    <p>Referências declaradas: veja a verificação da pasta selecionada abaixo. Valores são uma projeção parcial; não demonstram compatibilidade com o OMSI.</p>
    <div style={{overflowX:'auto'}}><table aria-label="Camadas sonoras declaradas"><thead><tr><th>Linha</th><th>Tipo</th><th>WAV declarado</th><th>Volume</th><th>Pitch declarado</th><th>Referência</th></tr></thead><tbody>{report.layers.slice(page*20,page*20+20).map(l=><tr key={l.line}><td>{l.line}</td><td>{l.kind}</td><td style={{overflowWrap:'anywhere'}}>{l.path||'Ausente'}</td><td>{l.volume??'Não interpretado'}</td><td>{l.pitch?l.pitch.variable+' / '+l.pitch.reference+' / '+l.pitch.sampleRate+' Hz':'—'}</td><td>{l.referenceStatus==='declared-relative'?'Relativa · não resolvida':l.referenceStatus==='unsafe-path'?'Caminho não autorizado':'Inválida'}</td></tr>)}</tbody></table></div>
    <button type="button" className="btn secondary" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Camadas anteriores</button>
    <button type="button" className="btn secondary" disabled={(page+1)*20>=report.layers.length} onClick={()=>setPage(p=>p+1)}>Próximas camadas</button>
    <details><summary>Diretivas e avisos (primeiros 100 de cada)</summary><ul>{report.directives.slice(0,100).map(d=><li key={d.line}>Linha {d.line} · [{d.tag}] · {d.status}</li>)}</ul><ul>{report.issues.slice(0,100).map((i,n)=><li key={n}>Linha {i.line} · {i.code}</li>)}</ul></details>
    <button type="button" className="btn secondary" onClick={()=>setShowRaw(x=>!x)}>{showRaw?'Ocultar CFG original':'Mostrar CFG original'}</button>
    {showRaw&&<textarea aria-label="Conteúdo original CFG" readOnly value={report.sourceText} rows={12} style={{width:'100%',maxWidth:'100%'}}/>}
    {source&&<LocalOmsiDraftEditor key={epoch.current+':'+encoding} name={source.name} bytes={source.bytes} encoding={encoding}/>}
    {source&&<LocalOmsiDependencies key={epoch.current+':'+encoding} name={source.name} bytes={source.bytes} encoding={encoding} beforeListen={beforeListen} stopRef={stopRef}/>}
   </>}
   <button type="button" className="btn secondary" disabled={!source&&!busy} onClick={()=>void load(undefined)}>Fechar configuração OMSI</button>
   <p>Leitura local somente. Sem acesso fora da seleção, gravação no jogo ou execução de scripts.</p>
  </details>
 </fieldset>;
}
