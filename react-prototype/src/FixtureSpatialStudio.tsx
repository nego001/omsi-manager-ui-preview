import {useMemo,useState} from 'react';
import {renderFixtureSpatial} from './sound-spatial-core.mjs';
import {analyzeFixtureSpectrum} from './sound-spectral-core.mjs';
const rate=8192,source=Array.from({length:8192},(_,i)=>Math.round(10000*Math.sin(2*Math.PI*512*i/rate))||0);
export default function FixtureSpatialStudio(){
 const [open,setOpen]=useState(false),[velocity,setVelocity]=useState(-10),[distance,setDistance]=useState(40),[wet,setWet]=useState(.5),[pan,setPan]=useState(0);
 const data=useMemo(()=>{
  if(!open)return null;
  const r=renderFixtureSpatial({scope:'synthetic-fixture',samples:source,rate,distance,velocity,pan,wet});
  const start=Math.ceil(r.arrivalSeconds*rate)+512,mono=Array.from({length:4096},(_,i)=>r.samples[(start+i)*2]+r.samples[(start+i)*2+1]);
  const spectrum=analyzeFixtureSpectrum({samples:mono,rate,channels:1,channel:0,fftSize:2048});
  return {r,peak:spectrum.dominantBin};
 },[open,velocity,distance,wet,pan]);
 return <section aria-label="Laboratório de áudio espacial fictício" data-operations-enabled="false">
  <h3>Spatial Audio · Doppler e reflexões</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Simular propagação e reflexões</summary>
   <p>Tom sintético de 512 Hz, ouvinte fixo, movimento radial uniforme. Velocidade negativa aproxima a fonte; positiva afasta.</p>
   <label>Velocidade radial {velocity} m/s<input type="range" aria-label="Velocidade radial" min={-20} max={20} step={5} value={velocity} onChange={e=>setVelocity(Number(e.target.value))}/></label>
   <label>Distância inicial {distance} m<input type="range" aria-label="Distância inicial espacial" min={25} max={60} value={distance} onChange={e=>setDistance(Number(e.target.value))}/></label>
   <label>Reflexões {Math.round(wet*100)}%<input type="range" aria-label="Intensidade das reflexões" min={0} max={1} step={.1} value={wet} onChange={e=>setWet(Number(e.target.value))}/></label>
   <label>Panorama {pan.toFixed(1)}<input type="range" aria-label="Panorama espacial" min={-1} max={1} step={.1} value={pan} onChange={e=>setPan(Number(e.target.value))}/></label>
   {data&&<>
    <p data-testid="spatial-target">Frequência prevista: {(512*data.r.dopplerRatio).toFixed(2)} Hz</p>
    <p>Bin dominante medido: {data.peak?.hz.toFixed(2)??'—'} Hz · resolução 4 Hz</p>
    <p>Atraso inicial: {(data.r.arrivalSeconds*1000).toFixed(2)} ms · distância final {data.r.endDistance.toFixed(2)} m.</p>
    <p data-testid="spatial-wet">RMS das reflexões: {data.r.wetRms.toFixed(6)}</p>
    <svg role="img" aria-label="Envelope estéreo espacial calculado" viewBox="0 0 320 100" width="100%" style={{maxWidth:640}}>
     {[0,1].flatMap(c=>Array.from({length:128},(_,i)=>{let lo=0,hi=0;for(let j=Math.floor(i*data.r.frames/128);j<Math.floor((i+1)*data.r.frames/128);j++){const v=data.r.samples[j*2+c];lo=Math.min(lo,v);hi=Math.max(hi,v);}return <line key={c+':'+i} x1={i*2.5} x2={i*2.5} y1={25+c*50-hi/32768*230} y2={25+c*50-lo/32768*230} stroke={c?'#0d9488':'#2563eb'}/>;}))}
    </svg>
    <p>Envelope ampliado 10× para inspeção. Reflexões em 20 e 43 ms, eco recursivo de 71 ms. Cauda limitada a 450 ms quando ativa.</p>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setVelocity(-10);setDistance(40);setWet(.5);setPan(0);}}>Restaurar parâmetros espaciais</button>
   <button type="button" className="btn secondary" disabled>Exportar áudio espacial (bloqueado)</button>
   <p>Interpolação linear, sem garantia antialiasing, HRTF, simulação de geometria acústica ou reprodução. Não é uma trajetória completa de passagem lateral.</p>
  </details>
 </section>;
}
