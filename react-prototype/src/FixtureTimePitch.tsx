import {useMemo,useState} from 'react';
import {transformFixtureTimePitch} from './sound-time-pitch-core.mjs';
import {analyzeFixtureSpectrum} from './sound-spectral-core.mjs';
const rate=8192,source=Array.from({length:4096},(_,i)=>Math.round(10000*Math.sin(2*Math.PI*256*i/rate)+2500*Math.sin(2*Math.PI*512*i/rate))||0);
const spectrum=(samples:readonly number[])=>analyzeFixtureSpectrum({samples,rate,channels:1,channel:0,fftSize:1024});
export default function FixtureTimePitch(){
 const [open,setOpen]=useState(false),[mode,setMode]=useState<'stretch'|'pitch'>('stretch'),[stretch,setStretch]=useState(1.5),[pitch,setPitch]=useState(0);
 const result=useMemo(()=>{
  if(!open)return null;
  const r=transformFixtureTimePitch({scope:'synthetic-fixture',samples:source,rate,channels:1,mode,amount:mode==='stretch'?stretch:pitch});
  return {r,before:spectrum(source),after:spectrum(r.samples)};
 },[open,mode,stretch,pitch]);
 const plot=(a:ReturnType<typeof spectrum>)=>a.spectrum.map((v,i)=>`${i*320/(a.spectrum.length-1)},${10-Math.max(-100,Math.min(0,v.dbfs))*1.1}`).join(' ');
 return <section aria-label="Editor independente de tempo e tom fictício" data-operations-enabled="false">
  <h3>Time & Pitch · WSOLA experimental</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Ajustar duração e tonalidade</summary>
   <p>Fonte tonal periódica sintética. WSOLA alinha segmentos por correlação com sobreposição linear; pitch combina reamostragem periódica e ajuste de duração.</p>
   <label>Modo de processamento <select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="stretch">Time stretch</option><option value="pitch">Pitch shift</option></select></label>
   {mode==='stretch'?<label>Duração {stretch.toFixed(2)}×<input aria-label="Fator de duração" type="range" min={.5} max={2} step={.25} value={stretch} onChange={e=>setStretch(Number(e.target.value))}/></label>:<label>Semitons {pitch}<input aria-label="Semitons" type="range" min={-12} max={12} step={1} value={pitch} onChange={e=>setPitch(Number(e.target.value))}/></label>}
   {result&&<>
    <p data-testid="time-pitch-frames">{result.r.sourceFrames} quadros originais · {result.r.outputFrames} quadros derivados</p>
    <p data-testid="time-pitch-bin">Bin dominante: {result.before.dominantBin?.hz.toFixed(0)??'—'} Hz → {result.after.dominantBin?.hz.toFixed(0)??'—'} Hz</p>
    <p>Duração: {(result.r.sourceFrames/rate).toFixed(3)} s → {(result.r.outputFrames/rate).toFixed(3)} s. Razão de reamostragem: {result.r.actualPitchRatio.toFixed(4)}×.</p>
    <svg role="img" aria-label="Comparação espectral de tempo e tom" viewBox="0 0 320 132" width="100%" style={{maxWidth:640}}>
     {[0,-20,-40,-60,-80,-100].map(v=><g key={v}><line x1="0" x2="320" y1={10-v*1.1} y2={10-v*1.1} stroke="currentColor" opacity=".15"/><text x="2" y={8-v*1.1} fontSize="7" fill="currentColor">{v}</text></g>)}
     <polyline points={plot(result.before)} stroke="currentColor" strokeDasharray="3 3" opacity=".7" fill="none"/><polyline points={plot(result.after)} stroke="#38bdf8" strokeWidth="1.5" fill="none"/>
    </svg>
    <p>Original tracejado, derivado contínuo; 0 a 4096 Hz. Resolução 8 Hz por bin. {result.r.segments} segmentos WSOLA · desvio máximo de alinhamento {result.r.maximumAlignmentOffset} quadros.</p>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setMode('stretch');setStretch(1);setPitch(0);}}>Restaurar identidade tempo e tom</button>
   <button type="button" className="btn secondary" disabled>Exportar tempo e tom (bloqueado)</button>
   <p>Preservação aproximada da tonalidade em sinais periódicos; qualidade perceptiva, transientes e gravações reais não homologados. Sem reprodução ou exportação.</p>
  </details>
 </section>;
}
