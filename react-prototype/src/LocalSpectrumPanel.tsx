import {useEffect,useMemo,useRef,useState} from 'react';
import {analyzeLocalWav,localSpectrogramBands,type LocalSpectrum} from './local-spectrum.mjs';
import type {LocalWavInfo} from './local-pcm-wav.mjs';
type Props={bytes:ArrayBuffer;processed:ArrayBuffer|null;info:LocalWavInfo;start:number;end:number;cursor:number;playing:string};
const db=(v:number|null)=>v===null?'−∞':v.toFixed(1);
function Levels({name,value}:{name:string;value:LocalSpectrum}){
 return <div><strong>{name}</strong><p>Pico {db(value.peakDbfs)} dBFS · RMS {db(value.rmsDbfs)} dBFS</p><meter aria-label={name+' pico'} min={0} max={1} value={value.peak}/><meter aria-label={name+' RMS'} min={0} max={1} value={value.rms}/><p>Frequência dominante: <span data-testid={name==='Original'?'local-spectrum-original-dominant':'local-spectrum-processed-dominant'}>{value.spectrum.dominantBin?value.spectrum.dominantBin.hz.toFixed(2)+' Hz':'Não detectada'}</span></p></div>;
}
export default function LocalSpectrumPanel({bytes,processed,info,start,end,cursor,playing}:Props){
 const [enabled,setEnabled]=useState(false),[fftSize,setFftSize]=useState(1024),[channel,setChannel]=useState(0),[follow,setFollow]=useState(false),[liveCursor,setLiveCursor]=useState(0);
 const current=useRef(cursor);
 useEffect(()=>{current.current=cursor;},[cursor]);
 const live=enabled&&follow&&(playing==='Original'||playing==='Cópia integral');
 useEffect(()=>{if(!live)return;setLiveCursor(current.current);const id=window.setInterval(()=>setLiveCursor(current.current),125);return()=>window.clearInterval(id);},[live]);
 const span=Math.min(end-start,live?fftSize:8192),first=live?Math.max(start,Math.min(end-span,liveCursor-span)):start,last=first+span;
 const data=useMemo(()=>{
  if(!enabled||span<fftSize)return null;
  const original=analyzeLocalWav(bytes,first,last,channel,fftSize),derived=processed?analyzeLocalWav(processed,first,last,channel,fftSize):null;
  return {original,derived,bands:localSpectrogramBands((derived??original).spectrum)};
 },[enabled,bytes,processed,first,last,channel,fftSize,span]);
 const trace=(s:LocalSpectrum)=>s.spectrum.spectrum.map((p,i)=>`${i*640/(s.spectrum.spectrum.length-1)},${Math.max(0,Math.min(160,-p.dbfs/120*160))}`).join(' ');
 return <fieldset><legend>Analisador espectral de áudio local</legend>
  <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Ativar análise espectral local</label>
  {enabled&&<>
   <label>Resolução FFT <select aria-label="Resolução FFT local" value={fftSize} onChange={e=>setFftSize(Number(e.target.value))}>{[256,512,1024,2048].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
   <label>Canal espectral <select aria-label="Canal espectral local" value={channel} onChange={e=>setChannel(Number(e.target.value))}><option value={0}>{info.channels===1?'Mono':'Esquerdo'}</option>{info.channels===2&&<option value={1}>Direito</option>}</select></label>
   <label><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/>Acompanhar cursor de reprodução</label>
   <p>{live?'Atualização durante audição (~8 Hz).':'Análise estática dos primeiros 8192 quadros da seleção.'} Acompanhar funciona com original ou cópia integral, antes do volume de monitoramento.</p>
   {span<fftSize?<p role="status">Seleção curta demais para FFT de {fftSize} pontos.</p>:data&&<>
    <p data-testid="local-spectrum-range">Quadros {first}–{last} · Resolução {(info.rate/fftSize).toFixed(2)} Hz</p>
    <Levels name="Original" value={data.original}/>{data.derived&&<Levels name="Processado" value={data.derived}/>}
    <svg role="img" aria-label="Comparação espectral WAV local" viewBox="0 0 640 180" width="100%" style={{background:'#101827',borderRadius:8}}>
     {[0,40,80,120,160].map(y=><line key={y} x1="0" x2="640" y1={y} y2={y} stroke="#475569"/>)}
     <polyline points={trace(data.original)} fill="none" stroke="#38bdf8" strokeWidth="1.5"/>
     {data.derived&&<polyline points={trace(data.derived)} fill="none" stroke="#34d399" strokeWidth="1.5"/>}
     <text x="4" y="174" fontSize="11" fill="#cbd5e1">0 Hz</text><text x="635" y="174" textAnchor="end" fontSize="11" fill="#cbd5e1">{info.rate/2} Hz</text>
    </svg><p>Azul: original · Verde: cópia integral (quando disponível). Escala linear de frequência, −120 a 0 dBFS.</p>
    <svg role="img" aria-label="Espectrograma WAV local" viewBox="0 0 640 144" width="100%" style={{background:'#101827',borderRadius:8}}>
     {data.bands.map((col,i)=>col.map((level,j)=><rect key={i+':'+j} x={i*640/data.bands.length} y={(col.length-1-j)*144/col.length} width={640/data.bands.length+.1} height={144/col.length+.1} fill={`hsl(${240-200*Math.max(0,Math.min(1,(level+120)/120))} 85% ${8+55*Math.max(0,Math.min(1,(level+120)/120))}%)`}/>))}
    </svg><p>Espectrograma {data.derived?'da cópia integral':'do original'} · frequência alta no topo · máximo por banda visual. {data.original.spectrum.uncoveredTailSamples} quadros finais fora das janelas FFT; pico/RMS usam todo o intervalo.</p>
   </>}
  </>}
 </fieldset>;
}
