import {useMemo,useState} from 'react';
import {buildFixtureLoop} from './sound-loop-core.mjs';
const rate=8192,source=Array.from({length:4096},(_,i)=>Math.round(9000*Math.sin(2*Math.PI*127*i/rate+.6)+3000*Math.sin(2*Math.PI*271*i/rate))||0);
function Seam({samples,label}:{samples:readonly number[];label:string}){
 const n=48,values=[...samples.slice(-n),...samples.slice(0,n)];
 return <svg role="img" aria-label={label} viewBox="0 0 320 100" width="100%" style={{maxWidth:640}}>
  <line x1="0" x2="320" y1="50" y2="50" stroke="currentColor" opacity=".2"/>
  <line x1="160" x2="160" y1="0" y2="100" stroke="#f59e0b" strokeDasharray="4 3"/>
  <polyline points={values.map((v,i)=>`${i*320/(values.length-1)},${50-v/32768*48}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="1.5"/>
 </svg>;
}
export default function FixtureLoopStudio(){
 const [open,setOpen]=useState(false),[fade,setFade]=useState(256),[speed,setSpeed]=useState(1);
 const result=useMemo(()=>open?buildFixtureLoop({scope:'synthetic-fixture',samples:source,rate,channels:1,start:0,end:source.length,crossfadeFrames:fade,speed}):null,[open,fade,speed]);
 return <section aria-label="Editor de loops fictício" data-operations-enabled="false">
  <h3>Loop Intelligence · Crossfade e velocidade</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Editar loop e velocidade</summary>
   <p>Tom de teste mono independente, sem gravação real de motor. A sobreposição reduz a duração do ciclo; reamostragem altera velocidade e tonalidade juntas.</p>
   <label>Crossfade {fade} quadros<input aria-label="Crossfade do loop" type="range" min={0} max={1024} step={64} value={fade} onChange={e=>setFade(Number(e.target.value))}/></label>
   <label>Velocidade {speed.toFixed(2)}×<input aria-label="Velocidade do loop" type="range" min={.5} max={2} step={.25} value={speed} onChange={e=>setSpeed(Number(e.target.value))}/></label>
   {result&&<>
    <p data-testid="loop-period">{result.loopFrames} quadros no ciclo · {result.outputFrames} quadros processados</p>
    <p data-testid="loop-duration">Duração: {result.durationSeconds.toFixed(4)} s · velocidade efetiva {result.actualSpeed.toFixed(4)}×</p>
    <figure><figcaption>Emenda original · salto {result.originalSeamJump}</figcaption><Seam samples={source} label="Emenda original do loop"/></figure>
    <figure><figcaption>Emenda tratada · salto <span data-testid="loop-seam">{result.outputSeamJump}</span></figcaption><Seam samples={result.samples} label="Emenda processada do loop"/></figure>
    <p>Salto = diferença absoluta entre amostras adjacentes na repetição. Menor salto não garante ausência de estalos ou qualidade perceptiva.</p>
    <p>Reamostragem periódica com sinc janelado de 33 coeficientes e corte antialiasing. Rejeição finita; ausência de aliasing não certificada.</p>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setFade(256);setSpeed(1);}}>Restaurar loop de laboratório</button>
   <button type="button" className="btn secondary" disabled>Exportar loop (bloqueado)</button>
   <p>Sem reprodução, time stretch independente, pitch shift independente ou arquivos reais.</p>
  </details>
 </section>;
}
