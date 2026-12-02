import {useLayoutEffect,useRef,useState} from 'react';
import {identifyMemorySource,projectMemoryScope,openProjectMemory,type ProjectMemoryScope,type ProjectMemoryRecord} from './local-project-memory.mjs';
import type {EngineeringDecision} from './local-audio-engineering.mjs';
export default function LocalProjectMemory({bytes,decision}:{bytes:ArrayBuffer;decision:EngineeringDecision|null}){
 const [name,setName]=useState(''),[scope,setScope]=useState<ProjectMemoryScope|null>(null),[rows,setRows]=useState<readonly ProjectMemoryRecord[]>([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[confirmClear,setConfirmClear]=useState(false);
 const epoch=useRef(0);
 useLayoutEffect(()=>()=>{epoch.current++;},[bytes]);
 function disconnect(){epoch.current++;setScope(null);setRows([]);setStatus('');setBusy(false);setConfirmClear(false);}
 async function open(){
  disconnect();const token=epoch.current;setBusy(true);
  try{const s=projectMemoryScope(name.trim(),await identifyMemorySource(bytes));if(token!==epoch.current)return;const r=openProjectMemory(window.localStorage,s).read();setScope(s);setRows(r);setStatus('Memória local aberta. Nenhuma configuração aplicada.');}
  catch{if(token===epoch.current)setStatus('Memória indisponível, inválida ou nome recusado. Nenhum dado foi sobrescrito.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 function update(action:'save'|'remove'|'clear',id?:string){
  if(!scope)return;
  try{const memory=openProjectMemory(window.localStorage,scope);if(action==='save'){if(!decision||decision.selected.inputSha256!==scope.inputSha256)return;setRows(memory.save(decision,{approved:true}));setStatus('Decisão registrada neste projeto.');}
   else if(action==='remove'&&id){setRows(memory.remove(id,{approved:true}));setStatus('Registro excluído.');}
   else if(action==='clear'&&confirmClear){setRows(memory.clear({approved:true}));setConfirmClear(false);setStatus('Memória deste projeto excluída.');}}
  catch{setStatus('Operação recusada: limite, armazenamento indisponível ou dados inválidos.');}
 }
 return <details data-testid="audio-project-memory"><summary>Memória local do projeto · opcional</summary><p>Escolha um nome para abrir a memória vinculada ao conteúdo exato deste WAV. Apenas decisões salvas manualmente persistem no armazenamento local deste aplicativo. Sem áudio, caminhos, conversas ou envio externo. Dados locais podem ser alterados fora do aplicativo e não são provas autenticadas.</p><label>Nome do projeto<input aria-label="Nome do projeto de áudio" maxLength={48} value={name} onChange={e=>{disconnect();setName(e.target.value);}}/></label><button type="button" className="btn secondary" disabled={busy||!name.trim()} onClick={()=>void open()}>Abrir memória do projeto</button>{scope&&<><p>Projeto ativo: {scope.name} · {rows.length}/16 decisões</p><button type="button" className="btn secondary" disabled={!decision||decision.selected.inputSha256!==scope.inputSha256||rows.some(r=>r.id===decision.selected.id)} onClick={()=>update('save')}>Guardar decisão atual neste projeto</button><div data-testid="audio-project-memory-records">{rows.map(r=><div key={r.id}><p><strong>{r.goal}</strong> · {Object.entries(r.settings).map(([k,v])=>k+': '+v).join(' · ')}</p><p>Motivo: {r.reason} · Critério: {r.criterion}. Preferência histórica, sem validação física.</p><details><summary>Dados registrados</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(r,null,2)}</pre></details><button type="button" className="btn secondary" onClick={()=>update('remove',r.id)}>Excluir este registro</button></div>)}</div><label><input type="checkbox" checked={confirmClear} onChange={e=>setConfirmClear(e.target.checked)}/>Confirmo excluir todos os registros deste projeto e WAV</label><button type="button" className="btn secondary" disabled={!confirmClear||!rows.length} onClick={()=>update('clear')}>Limpar memória deste projeto</button><button type="button" className="btn secondary" onClick={disconnect}>Fechar memória</button></>}<p role="status">{status}</p><p>Até 12 projetos e 16 decisões por projeto. Sem sincronização, reaplicação automática ou treinamento de modelo.</p></details>;
}
