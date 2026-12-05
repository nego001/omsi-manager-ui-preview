import {useMemo,useState} from 'react';
import {analyzeFixtureSpectrum} from './sound-spectral-core.mjs';
type Props={original:readonly number[];derived:readonly number[];rate:number;channels:number};
const color=(db:number)=>{const t=Math.max(0,Math.min(1,(db+100)/100));return `hsl(${240-210*t} 85% ${8+52*t}%)`;};
export default function FixtureSpectralAnalyzer({original,derived,rate,channels}:Props){
 const [open,setOpen]=useState(false),[channel,setChannel]=useState(0),[size,setSize]=useState(1024),[view,setView]=useState<'original'|'derived'>('derived');
 const a=useMemo(()=>open?analyzeFixtureSpectrum({samples:original,rate,channels,channel,fftSize:size}):null,[open,original,rate,channels,channel,size]);
 const b=useMemo(()=>open?analyzeFixtureSpectrum({samples:derived,rate,channels,channel,fftSize:size}):null,[open,derived,rate,channels,channel,size]);
 const current=view==='original'?a:b;
 const plot=(s:NonNullable<typeof a>)=>s.spectrum.map((p,i)=>`${i*320/(s.spectrum.length-1)},${10-Math.max(-100,Math.min(0,p.dbfs))*1.2}`).join(' ');
 return <section aria-label="Analisador espectral fictício" data-operations-enabled="false">
  <h3>Spectral Intelligence · FFT / STFT</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Analisar frequências e espectrograma</summary>
   <p>Transformada FFT radix-2, janela Hann periódica e sobreposição de 50%. A análise derivada acompanha os ajustes DSP. Sem reprodução.</p>
   <label>Resolução FFT <select value={size} onChange={e=>setSize(Number(e.target.value))}>{[256,512,1024,2048].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
   <label>Canal espectral <select value={channel} onChange={e=>setChannel(Number(e.target.value))}><option value={0}>Esquerdo</option>{channels===2&&<option value={1}>Direito</option>}</select></label>
   <label>Fonte do espectrograma <select value={view} onChange={e=>setView(e.target.value as typeof view)}><option value="original">Original</option><option value="derived">Processada</option></select></label>
   {a&&b&&current&&<>
    <p data-testid="spectral-resolution">{current.binSpacingHz.toFixed(2)} Hz por bin · {current.frameCount} janelas</p>
    <p>Original (tracejado) e derivado (contínuo) · frequência linear · amplitude de bin em dBFS</p>
    <svg role="img" aria-label="Espectros original e processado" viewBox="0 0 320 144" width="100%" style={{maxWidth:640}}>
     {[0,-20,-40,-60,-80,-100].map(v=><g key={v}><line x1="0" x2="320" y1={10-v*1.2} y2={10-v*1.2} stroke="currentColor" opacity=".15"/><text x="2" y={8-v*1.2} fontSize="7" fill="currentColor">{v}</text></g>)}
     <polyline points={plot(a)} data-testid="spectral-original" stroke="currentColor" strokeDasharray="3 3" opacity=".65" fill="none"/>
     <polyline points={plot(b)} data-testid="spectral-derived" stroke="#38bdf8" strokeWidth="1.5" fill="none"/>
    </svg>
    <p>0 Hz — {rate/2} Hz (Nyquist)</p>
    <p data-testid="spectral-dominant">Bin dominante sem DC: {current.dominantBin?current.dominantBin.hz.toFixed(2)+' Hz · '+current.dominantBin.dbfs.toFixed(2)+' dBFS':'Nenhum acima de −120 dBFS'}</p>
    <svg role="img" aria-label="Espectrograma calculado" viewBox="0 0 320 144" width="100%" style={{maxWidth:640,shapeRendering:'crispEdges'}}>
     {current.frames.flatMap((f,i)=>Array.from({length:48},(_,k)=>{
      const lo=Math.floor(k*f.dbfs.length/48),hi=Math.floor((k+1)*f.dbfs.length/48);
      let peak=-120;for(let j=lo;j<hi;j++)peak=Math.max(peak,f.dbfs[j]);
      return <rect key={i+':'+k} x={i*320/current.frameCount} y={(47-k)*3} width={320/current.frameCount} height={3} fill={color(peak)}/>;
     }))}
    </svg>
    <p>Frequência: 0 a {rate/2} Hz de baixo para cima. Tempo: centros das janelas de {current.frames[0].timeSeconds.toFixed(4)} a {current.frames.at(-1)!.timeSeconds.toFixed(4)} s. Cada faixa mostra o maior bin; escala de cor −100 a 0 dBFS.</p>
    <p>Resolução limitada pela janela; amplitude corrigida pelo ganho coerente Hann, não densidade espectral de potência nem LUFS. Cauda sem janela completa: {current.uncoveredTailSamples} amostras.</p>
   </>}
  </details>
 </section>;
}
