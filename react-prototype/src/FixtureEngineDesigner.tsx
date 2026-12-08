import {useMemo,useState} from 'react';
import {renderFixtureEngine} from './sound-engine-designer.mjs';
const rate=8192,frames=8192,names=['Marcha lenta','Motor baixa','Motor alta','Turbina','Transmissão'],colors=['#94a3b8','#38bdf8','#34d399','#f59e0b','#a78bfa'];
export default function FixtureEngineDesigner(){
 const [open,setOpen]=useState(false),[rpm,setRpm]=useState(1400),[load,setLoad]=useState(.7),[ramp,setRamp]=useState(false);
 const result=useMemo(()=>open?renderFixtureEngine({scope:'synthetic-fixture',rate,frames,masterDb:0,points:[{frame:0,rpm:ramp?600:rpm,load:ramp?0:load},{frame:frames-1,rpm,load}]}):null,[open,rpm,load,ramp]);
 return <section aria-label="Designer de motor sintético" data-operations-enabled="false">
  <h3>Engine Sound Designer · RPM e carga</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Simular camadas por rotação e carga</summary>
   <p>Motor ilustrativo de seis cilindros e quatro tempos. Tons sintéticos, não gravações. A fase é integrada por amostra e as camadas são somadas pelo mixer existente.</p>
   <label>Rotação alvo {rpm} RPM<input type="range" aria-label="Rotação do motor" min={600} max={2400} step={50} value={rpm} onChange={e=>setRpm(Number(e.target.value))}/></label>
   <label>Carga {Math.round(load*100)}%<input type="range" aria-label="Carga do motor" min={0} max={1} step={.1} value={load} onChange={e=>setLoad(Number(e.target.value))}/></label>
   <label><input type="checkbox" checked={ramp} onChange={e=>setRamp(e.target.checked)}/> Rampa desde marcha lenta e carga zero</label>
   {result&&<>
    <p data-testid="engine-target">{rpm} RPM · {Math.round(load*100)}% de carga</p>
    <svg role="img" aria-label="Curvas de ganho das camadas" viewBox="0 0 320 120" width="100%" style={{maxWidth:640}}>
     {[0,.5,1].map(v=><line key={v} x1="0" x2="320" y1={110-v*100} y2={110-v*100} stroke="currentColor" opacity=".2"/>)}
     {names.map((name,j)=><polyline key={name} points={result.trajectory.map(p=>`${p.frame*320/(frames-1)},${110-p.weights[j]*100}`).join(' ')} fill="none" stroke={colors[j]} strokeWidth="2"/>)}
    </svg>
    {result.layers.map((layer,i)=><div key={layer.id}><label>{names[i]} · ganho final {(result.trajectory.at(-1)!.weights[i]*100).toFixed(1)}%</label><meter min={0} max={1} value={result.trajectory.at(-1)!.weights[i]}/><p data-testid={'engine-layer-'+layer.id}>Pico da faixa pré-master: {(layer.peak*100).toFixed(2)}%</p></div>)}
    <p data-testid="engine-master">Pico master: {result.outputMetrics.peakDbfs===null?'−∞':result.outputMetrics.peakDbfs.toFixed(2)} dBFS · RMS {result.outputMetrics.rms.toFixed(4)}</p>
    <svg role="img" aria-label="Envelope estéreo de motor calculado" viewBox="0 0 320 100" width="100%" style={{maxWidth:640}}>
     {[0,1].flatMap(c=>Array.from({length:128},(_,i)=>{let lo=0,hi=0;for(let j=0;j<64;j++){const v=result.samples[(i*64+j)*2+c];lo=Math.min(lo,v);hi=Math.max(hi,v);}return <line key={c+':'+i} x1={i*2.5} x2={i*2.5} y1={25+c*50-hi/32768*23} y2={25+c*50-lo/32768*23} stroke={c?'#0d9488':'#2563eb'}/>;}))}
    </svg>
    <p>Um segundo de PCM calculado; teto de amostra −1 dBFS. Sem certificação de som real, reprodução, engrenagens físicas ou exportação.</p>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setRpm(1400);setLoad(.7);setRamp(false);}}>Restaurar motor fictício</button>
   <button type="button" className="btn secondary" disabled>Exportar motor para o jogo (bloqueado)</button>
  </details>
 </section>;
}
