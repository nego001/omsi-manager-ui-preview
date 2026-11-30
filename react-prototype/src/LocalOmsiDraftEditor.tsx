import {useMemo,useState} from 'react';
import {inspectLocalOmsiEditFields,draftLocalOmsiCfg,type OmsiDraft} from './local-omsi-draft.mjs';
const labels:Record<string,string>={'volume':'Volume','sample-rate':'Frequência declarada','pitch-reference':'Referência de pitch','curve-x':'Ponto X da curva','curve-y':'Ganho da curva','condition-value':'Valor da condição','condition-relation':'Código de relação'};
export default function LocalOmsiDraftEditor({bytes,encoding}:{bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252'}){
 const model=useMemo(()=>inspectLocalOmsiEditFields(bytes,encoding),[bytes,encoding]);
 const [layer,setLayer]=useState(model.layers[0]?.line??0),[changes,setChanges]=useState<Record<number,string>>({}),[draft,setDraft]=useState<OmsiDraft|null>(null),[error,setError]=useState(''),[page,setPage]=useState(0);
 const fields=model.fields.filter(f=>f.layerLine===layer),count=Object.keys(changes).length;
 function update(line:number,value:string){setDraft(null);setError('');setChanges(old=>{const next={...old};if(value===String(model.fields.find(f=>f.line===line)?.value))delete next[line];else next[line]=value;return next;});}
 function generate(){setDraft(null);setError('');try{setDraft(draftLocalOmsiCfg(bytes,encoding,Object.entries(changes).map(([line,value])=>({line:Number(line),value}))));}catch{setError('Rascunho recusado: revise limites numéricos, inteiros e ordem crescente dos pontos da curva.');}}
 return <fieldset><legend>Editor de parâmetros CFG · rascunho</legend><details><summary>Editar volume, pitch e condições</summary>
  <p>Edite apenas valores numéricos existentes e reconhecidos. Caminhos, variáveis, diretivas desconhecidas e texto não editado são preservados. Condições são valores declarados; não são executadas.</p>
  <label>Camada do rascunho <select aria-label="Camada do rascunho OMSI" value={layer} onChange={e=>{setLayer(Number(e.target.value));setPage(0);}}>{!model.layers.length&&<option value={0}>Nenhuma camada</option>}{model.layers.map(l=><option key={l.line} value={l.line}>Linha {l.line} · {l.path}</option>)}</select></label>
  {!fields.length&&<p>Não há parâmetros reconhecidos para edição nesta camada.</p>}
  {fields.slice(page*20,page*20+20).map(f=><label key={f.line}>{labels[f.kind]??f.kind} · linha {f.line} (original {f.value})<input type="text" inputMode="decimal" aria-label={'Parâmetro CFG linha '+f.line} value={changes[f.line]??String(f.value)} onChange={e=>update(f.line,e.target.value.slice(0,64))}/></label>)}
  <button type="button" className="btn secondary" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Parâmetros anteriores</button><button type="button" className="btn secondary" disabled={(page+1)*20>=fields.length} onClick={()=>setPage(p=>p+1)}>Próximos parâmetros</button>
  <p>{count} parâmetro(s) alterado(s) em todas as camadas.</p>
  <button type="button" className="btn secondary" disabled={!count||count>512} onClick={generate}>Gerar rascunho CFG</button>
  <button type="button" className="btn secondary" disabled={!count} onClick={()=>{setChanges({});setDraft(null);setError('');}}>Restaurar parâmetros CFG</button>
  {error&&<p role="alert">{error}</p>}
  {draft&&<><p data-testid="local-omsi-draft-summary">{draft.changes.length} alteração(ões) validada(s) no rascunho textual</p><ul>{draft.changes.slice(0,50).map(c=><li key={c.line}>Linha {c.line}: {c.before} → {c.after}</li>)}</ul><textarea aria-label="Rascunho CFG OMSI" value={draft.text} readOnly rows={15} style={{width:'100%',maxWidth:'100%'}}/></>}
  <p>Rascunho separado, não aplicado à prévia RPM original. Sem exportação de CFG ou gravação no jogo nesta fase.</p>
 </details></fieldset>;
}
