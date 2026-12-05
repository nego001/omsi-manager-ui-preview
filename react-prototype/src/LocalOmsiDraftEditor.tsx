import {useEffect,useMemo,useRef,useState} from 'react';
import {prepareLocalOmsiExport,verifyLocalOmsiRecovery,type LocalOmsiExport} from './local-omsi-export.mjs';
import {inspectLocalOmsiEditFields,draftLocalOmsiCfg,type OmsiDraft} from './local-omsi-draft.mjs';
const labels:Record<string,string>={'volume':'Volume','sample-rate':'Frequência declarada','pitch-reference':'Referência de pitch','curve-x':'Ponto X da curva','curve-y':'Ganho da curva','condition-value':'Valor da condição','condition-relation':'Código de relação'};
export default function LocalOmsiDraftEditor({name,bytes,encoding}:{name:string;bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252'}){
 const model=useMemo(()=>inspectLocalOmsiEditFields(bytes,encoding),[bytes,encoding]);
 const [layer,setLayer]=useState(model.layers[0]?.line??0),[changes,setChanges]=useState<Record<number,string>>({}),[draft,setDraft]=useState<OmsiDraft|null>(null),[error,setError]=useState(''),[page,setPage]=useState(0);
 const [bundle,setBundle]=useState<LocalOmsiExport|null>(null),[busy,setBusy]=useState(false),[backupRequested,setBackupRequested]=useState(false),[backupVerified,setBackupVerified]=useState(false),[consent,setConsent]=useState(false),[note,setNote]=useState('');
 const epoch=useRef(0),desktop=Boolean(window.omsiPreview)||/Electron\//i.test(navigator.userAgent);
 useEffect(()=>()=>{epoch.current++;},[]);
 function resetBundle(){epoch.current++;setBundle(null);setBusy(false);setBackupRequested(false);setBackupVerified(false);setConsent(false);setNote('');}
 async function prepare(){resetBundle();setError('');const token=epoch.current;setBusy(true);try{const b=await prepareLocalOmsiExport(name,bytes,encoding,Object.entries(changes).map(([line,value])=>({line:Number(line),value})));if(token===epoch.current)setBundle(b);}catch{if(token===epoch.current)setError('Exportação recusada: parâmetros inválidos, sem alteração efetiva ou integridade não confirmada.');}finally{if(token===epoch.current)setBusy(false);}}
 async function download(kind:'backup'|'candidate'){
  if(!bundle||desktop||busy||(kind==='candidate'&&(!backupRequested||!backupVerified||!consent)))return;
  const token=epoch.current;setBusy(true);setError('');if(kind==='backup'){setBackupVerified(false);setConsent(false);setBackupRequested(false);}
  const data=kind==='backup'?bundle.backup:bundle.candidate,hash=kind==='backup'?bundle.backupSha256:bundle.candidateSha256;
  try{
   const snapshot=data.slice(0);if(!await verifyLocalOmsiRecovery(snapshot,hash))throw Error('hash');if(token!==epoch.current)return;
   const url=URL.createObjectURL(new Blob([snapshot],{type:'application/octet-stream'}));
   try{const link=document.createElement('a');link.href=url;link.download=kind==='backup'?bundle.backupName:bundle.candidateName;document.body.appendChild(link);try{link.click();}finally{link.remove();}}finally{window.setTimeout(()=>URL.revokeObjectURL(url),10000);}
   if(kind==='backup')setBackupRequested(true);setNote('Download solicitado. Confirme a existência e a integridade do arquivo salvo; o navegador não confirma a gravação.');
  }catch{if(token===epoch.current)setError('Não foi possível solicitar a cópia verificada.');}finally{if(token===epoch.current)setBusy(false);}
 }
 async function verifyRecovery(file:File|undefined){if(!file||!bundle||busy)return;const token=epoch.current;setBusy(true);setNote('');setBackupVerified(false);setConsent(false);try{if(file.size!==bundle.backup.byteLength){setNote('Backup diferente do original.');return;}const ok=await verifyLocalOmsiRecovery(await file.arrayBuffer(),bundle.backupSha256);if(token===epoch.current){setBackupVerified(ok);setNote(ok?'Backup confere com o SHA-256 do original.':'Backup diferente do original.');}}catch{if(token===epoch.current)setError('Falha na verificação do backup.');}finally{if(token===epoch.current)setBusy(false);}}
 const fields=model.fields.filter(f=>f.layerLine===layer),count=Object.keys(changes).length;
 function update(line:number,value:string){resetBundle();setDraft(null);setError('');setChanges(old=>{const next={...old};if(value===String(model.fields.find(f=>f.line===line)?.value))delete next[line];else next[line]=value;return next;});}
 function generate(){resetBundle();setDraft(null);setError('');try{setDraft(draftLocalOmsiCfg(bytes,encoding,Object.entries(changes).map(([line,value])=>({line:Number(line),value}))));}catch{setError('Rascunho recusado: revise limites numéricos, inteiros e ordem crescente dos pontos da curva.');}}
 return <fieldset><legend>Editor de parâmetros CFG · rascunho</legend><details><summary>Editar volume, pitch e condições</summary>
  <p>Edite apenas valores numéricos existentes e reconhecidos. Caminhos, variáveis, diretivas desconhecidas e texto não editado são preservados. Condições são valores declarados; não são executadas.</p>
  <label>Camada do rascunho <select aria-label="Camada do rascunho OMSI" value={layer} onChange={e=>{setLayer(Number(e.target.value));setPage(0);}}>{!model.layers.length&&<option value={0}>Nenhuma camada</option>}{model.layers.map(l=><option key={l.line} value={l.line}>Linha {l.line} · {l.path}</option>)}</select></label>
  {!fields.length&&<p>Não há parâmetros reconhecidos para edição nesta camada.</p>}
  {fields.slice(page*20,page*20+20).map(f=><label key={f.line}>{labels[f.kind]??f.kind} · linha {f.line} (original {f.value})<input type="text" inputMode="decimal" aria-label={'Parâmetro CFG linha '+f.line} value={changes[f.line]??String(f.value)} onChange={e=>update(f.line,e.target.value.slice(0,64))}/></label>)}
  <button type="button" className="btn secondary" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Parâmetros anteriores</button><button type="button" className="btn secondary" disabled={(page+1)*20>=fields.length} onClick={()=>setPage(p=>p+1)}>Próximos parâmetros</button>
  <p>{count} parâmetro(s) alterado(s) em todas as camadas.</p>
  <button type="button" className="btn secondary" disabled={!count||count>512} onClick={generate}>Gerar rascunho CFG</button>
  <button type="button" className="btn secondary" disabled={!count} onClick={()=>{resetBundle();setChanges({});setDraft(null);setError('');}}>Restaurar parâmetros CFG</button>
  {error&&<p role="alert">{error}</p>}
  {draft&&<><p data-testid="local-omsi-draft-summary">{draft.changes.length} alteração(ões) validada(s) no rascunho textual</p><ul>{draft.changes.slice(0,50).map(c=><li key={c.line}>Linha {c.line}: {c.before} → {c.after}</li>)}</ul><textarea aria-label="Rascunho CFG OMSI" value={draft.text} readOnly rows={15} style={{width:'100%',maxWidth:'100%'}}/></>}
  <fieldset><legend>Exportação controlada e recuperação CFG</legend>
   <p>Preserva bytes não editados e codificação original. Gera duas cópias independentes com nomes distintos. Nenhuma substituição automática na pasta do jogo.</p>
   <button type="button" className="btn secondary" disabled={!draft||busy} onClick={()=>void prepare()}>Preparar pacote CFG verificado</button>
   {bundle&&<>
    <p data-testid="local-omsi-export-summary">CFG candidato e backup preparados · {bundle.changes.length} alteração(ões)</p>
    <p>SHA-256 original: <code style={{overflowWrap:'anywhere'}}>{bundle.backupSha256}</code></p><p>SHA-256 candidato: <code style={{overflowWrap:'anywhere'}}>{bundle.candidateSha256}</code></p>
    <button type="button" className="btn secondary" disabled={desktop||busy} onClick={()=>void download('backup')}>Baixar backup CFG original</button>
    <label><input type="checkbox" checked={consent} disabled={!backupRequested||!backupVerified||desktop||busy} onChange={e=>setConsent(e.target.checked)}/>Conferi a cópia de segurança e autorizo baixar somente o CFG candidato</label>
    <button type="button" className="btn secondary" disabled={desktop||busy||!consent||!backupRequested||!backupVerified} onClick={()=>void download('candidate')}>Baixar CFG candidato</button>
    <label>Verificar backup CFG <input type="file" accept=".cfg" aria-label="Verificar backup CFG" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void verifyRecovery(f);}}/></label>
    <p>A exportação do candidato exige selecionar novamente o backup e confirmar seu SHA-256. Recuperação manual: mantenha o backup original e confira o hash antes de qualquer restauração externa. Não há rollback automático.</p>
   </>}
   {desktop&&<p>Exportação de arquivos bloqueada no desktop pela política atual.</p>}{busy&&<p role="status">Verificando integridade…</p>}{note&&<p role="status">{note}</p>}
  </fieldset>
  <p>Rascunho separado, não aplicado à prévia RPM original. Exportação de cópias somente no navegador; gravação no jogo bloqueada.</p>
 </details></fieldset>;
}
