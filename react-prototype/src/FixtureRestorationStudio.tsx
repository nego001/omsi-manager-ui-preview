import {useMemo,useState} from 'react';
import {evaluateRestorationFixture} from './sound-restoration-fixture.mjs';
const fmt=(v:number|null)=>v===null?'Sem erro medido':v.toFixed(2)+' dB';
function Envelope({samples,label}:{samples:readonly number[];label:string}){
 return <svg role="img" aria-label={label} viewBox="0 0 320 90" width="100%" style={{maxWidth:640}}><line x1="0" x2="320" y1="45" y2="45" stroke="currentColor" opacity=".2"/>{Array.from({length:256},(_,i)=>{let lo=0,hi=0;for(let j=0;j<32;j++){const v=samples[i*32+j];lo=Math.min(lo,v);hi=Math.max(hi,v);}return <line key={i} x1={i*320/256} x2={i*320/256} y1={45-hi/32768*43} y2={45-lo/32768*43} stroke="currentColor"/>;})}</svg>;
}
export default function FixtureRestorationStudio(){
 const [open,setOpen]=useState(false),[strength,setStrength]=useState(1.5),[declick,setDeclick]=useState(true);
 const e=useMemo(()=>open?evaluateRestorationFixture({strength,declick}):null,[open,strength,declick]);
 return <section aria-label="Laboratório de restauração sonora" data-operations-enabled="false">
  <h3>Audio Restoration · Redução de ruído e impulsos</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Comparar restauração com referência limpa</summary>
   <p>Corpus mono sintético independente: tom útil, interferência periódica e impulsos adicionados. Os primeiros 1.024 quadros contêm apenas ruído. A referência limpa serve exclusivamente para medir o erro.</p>
   <label>Intensidade da redução espectral <output>{strength.toFixed(1)}</output><input aria-label="Intensidade da redução espectral" type="range" min={0} max={2} step={.1} value={strength} onChange={e=>setStrength(Number(e.target.value))}/></label>
   <label><input type="checkbox" checked={declick} onChange={e=>setDeclick(e.target.checked)}/> Interpolar impulsos isolados</label>
   {e&&<>
    <figure><figcaption>Contaminado</figcaption><Envelope samples={e.fixture.noisy} label="Envelope contaminado"/></figure>
    <figure><figcaption>Tratado</figcaption><Envelope samples={e.result.samples} label="Envelope restaurado"/></figure>
    <p>SNR antes: {fmt(e.baselineSnrDb)}</p><p data-testid="restoration-snr">SNR depois: {fmt(e.treatedSnrDb)}</p>
    <p data-testid="restoration-improvement">Variação de SNR: {fmt(e.improvementDb)}</p>
    <p data-testid="restoration-clicks">{e.result.clicks.length} impulsos interpolados · {e.result.profileWindows} janelas de perfil utilizadas</p>
    <p>Avaliação em {e.evaluationFrames} quadros com referência conhecida; não representa qualidade em gravações reais. A redução espectral pode atenuar sinal útil.</p>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setStrength(0);setDeclick(false);}}>Comparar sem tratamento</button>
   <button type="button" className="btn secondary" onClick={()=>{setStrength(1.5);setDeclick(true);}}>Restaurar parâmetros de laboratório</button>
   <button type="button" className="btn secondary" disabled>Exportar áudio restaurado (bloqueado)</button>
  </details>
 </section>;
}
