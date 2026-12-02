import {useLayoutEffect,useRef,useState} from 'react';
import {createAudioEngineeringSession,ENGINEERING_GOALS,MAX_ENGINEERING_WAV_BYTES,type EngineeringGoal,type EngineeringPlan} from './local-audio-engineering.mjs';
import type {LocalWavRender} from './local-wav-render.mjs';
const db=(v:number)=>v===0?'Silêncio':(20*Math.log10(v)).toFixed(2)+' dBFS';
export default function LocalAudioEngineering({bytes,onApprove}:{bytes:ArrayBuffer;onApprove:(render:LocalWavRender)=>void}){
 const [goal,setGoal]=useState<EngineeringGoal>('peak-headroom'),[plan,setPlan]=useState<EngineeringPlan|null>(null),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 const session=useRef<ReturnType<typeof createAudioEngineeringSession>|null>(null),epoch=useRef(0);
 useLayoutEffect(()=>()=>{epoch.current++;session.current?.cancel();session.current=null;},[bytes]);
 function invalidate(){epoch.current++;session.current?.cancel();setPlan(null);setBusy(false);setNote('');}
 async function prepare(){
  invalidate();const token=epoch.current;setBusy(true);
  try{const s=session.current??createAudioEngineeringSession(bytes);session.current=s;const next=await s.prepare(goal,{isCurrent:()=>token===epoch.current});if(token===epoch.current)setPlan(next);}
  catch{if(token===epoch.current)setNote('Proposta recusada ou processamento indisponível. Original preservado.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 async function approve(){
  if(!plan||!session.current||busy)return;const token=++epoch.current,s=session.current,id=plan.id;setPlan(null);setBusy(true);setNote('');
  try{const render=await s.approve(id,{isCurrent:()=>token===epoch.current});if(token===epoch.current){onApprove(render);setNote('Cópia integral preparada. Ouça no editor antes de exportar. Original preservado.');}}
  catch{if(token===epoch.current)setNote('Aprovação recusada. Gere uma nova proposta.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 return <details data-testid="audio-engineering-panel" className="premium-panel"><summary>Engenheiro de áudio · propostas supervisionadas</summary><p>Processamento real do WAV original selecionado, sem modelo generativo. Não usa a edição acumulada. A prévia numérica é calculada em uma cópia separada.</p>{bytes.byteLength>MAX_ENGINEERING_WAV_BYTES?<p>Este laboratório aceita WAV de até 8 MiB. O editor manual mantém seus limites anteriores.</p>:<><label>Objetivo da proposta<select aria-label="Objetivo da proposta sonora" value={goal} onChange={e=>{invalidate();setGoal(e.target.value as EngineeringGoal);}}>{ENGINEERING_GOALS.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label><p>{ENGINEERING_GOALS.find(g=>g.id===goal)?.description}</p><button type="button" className="btn secondary" disabled={busy} onClick={()=>void prepare()}>Preparar proposta sonora</button>{busy&&<button type="button" className="btn secondary" onClick={invalidate}>Cancelar proposta</button>}{plan&&<div data-testid="audio-engineering-plan"><h4>Resultado medido da cópia candidata</h4><p>Pico: {db(plan.before.peak)} → {db(plan.after.peak)}</p><p>RMS combinado: {db(plan.before.rms)} → {db(plan.after.rms)}</p><p>Amostras nos limites digitais: {plan.before.railSamples} → {plan.after.railSamples}</p><p>Quadros preservados: {plan.frames} · Teto de amostra: {plan.ceilingDb} dBFS</p><details><summary>Plano e hashes</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(plan,null,2)}</pre></details><p>Não é medição de true peak nem prova de melhoria perceptiva. Metadados auxiliares não são preservados.</p><button type="button" className="btn secondary" onClick={()=>void approve()}>Aprovar e substituir cópia integral</button><button type="button" className="btn secondary" onClick={invalidate}>Descartar proposta</button></div>}</>}<p role="status">{note}</p><p><small>Sem gravação do original ou do jogo. A exportação segue os bloqueios existentes do editor.</small></p></details>;
}
