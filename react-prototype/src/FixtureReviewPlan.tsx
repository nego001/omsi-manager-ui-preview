import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
const requirements={'source-review':'Conferir requisito de origem','backup-review':'Conferir requisito de backup','rollback-review':'Conferir requisito de restauração'} as const;
const severity={error:'Referência a conferir',warning:'Aviso',unknown:'Inconclusivo'} as const;
export default function FixtureReviewPlan({snapshotId}:{snapshotId:string}){
 const plan=Object.hasOwn(projection.reviewPlans,snapshotId)?projection.reviewPlans[snapshotId]:null;
 const [checked,setChecked]=useState<string[]>([]);
 if(!plan)return null;
 const total=plan.steps.length+plan.requirements.length;
 const complete=checked.length===total;
 function toggle(id:string,value:boolean){setChecked(old=>value?(old.includes(id)?old:[...old,id]):old.filter(x=>x!==id));}
 return <section aria-label="Plano de revisão fictício" data-operations-enabled="false" data-snapshot-id={plan.snapshotId} data-plan-digest={plan.planDigest}>
  <h3>Plano de revisão manual</h3>
  <p>Checklist vinculado ao relatório calculado {plan.reportDigest.slice(0,12)}. Não é um plano executável, autorização ou correção automática.</p>
  <details><summary>Preparar revisão do diagnóstico</summary>
   <p role="status" aria-live="polite">{checked.length} de {total} itens conferidos nesta simulação</p>
   <ol>{plan.steps.map(step=><li key={step.id}>
    <strong>{step.title} · {step.subject}</strong><p>{severity[step.severity]} · {step.affected.join(', ')}</p>
    <p>{step.description}</p>
    <label><input type="checkbox" checked={checked.includes(step.id)} onChange={e=>toggle(step.id,e.target.checked)}/> Revisar {step.subject}</label>
   </li>)}</ol>
   <h4>Requisitos antes de qualquer operação futura</h4>
   {plan.requirements.map(id=><div key={id}><label><input type="checkbox" checked={checked.includes(id)} onChange={e=>toggle(id,e.target.checked)}/> {requirements[id]}</label></div>)}
   {complete&&<p role="note">Checklist fictício completo. Nenhuma execução foi autorizada.</p>}
   <p>Destino não selecionado · Workspace não criado · Backup e restauração não verificados.</p>
   <button type="button" className="btn secondary" onClick={()=>setChecked([])} disabled={checked.length===0}>Reiniciar revisão</button>
   <button type="button" className="btn secondary" disabled>Executar alterações (bloqueado)</button>
  </details>
 </section>;
}
