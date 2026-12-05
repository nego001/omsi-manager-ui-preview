import {useMemo,useState} from 'react';
import {mixFixtureTracks,type MixTrack} from './sound-mix-core.mjs';
const rate=8192,frames=8192;
const tone=(hz:number,n:number,amp:number)=>Array.from({length:n},(_,i)=>Math.round(amp*Math.sin(2*Math.PI*hz*i/rate))||0);
const source=[
 {id:'engine',label:'Motor · tom sintético',samples:tone(128,8192,12000),offset:0,gainDb:-3,pan:0,mute:false,solo:false,fadeIn:128,fadeOut:128},
 {id:'turbo',label:'Turbina · tom sintético',samples:tone(768,6144,9000),offset:1024,gainDb:-9,pan:.3,mute:false,solo:false,fadeIn:512,fadeOut:512},
 {id:'compressor',label:'Compressor · tom sintético',samples:tone(320,2048,8000),offset:4096,gainDb:-6,pan:-.4,mute:false,solo:false,fadeIn:128,fadeOut:256}
];
type Track=typeof source[number];
const fmt=(v:number|null)=>v===null?'−∞':v.toFixed(2);
export default function FixtureMultitrack(){
 const [open,setOpen]=useState(false),[tracks,setTracks]=useState(source),[master,setMaster]=useState(0);
 const update=(id:string,patch:Partial<Track>)=>setTracks(old=>old.map(t=>t.id===id?{...t,...patch}:t));
 const result=useMemo(()=>open?mixFixtureTracks({scope:'synthetic-fixture',rate,frames,tracks:tracks.map(({label,...t}):MixTrack=>t),masterDb:master,ceilingDb:-1}):null,[open,tracks,master]);
 return <section aria-label="Mixer multitrack fictício" data-operations-enabled="false">
  <h3>Multitrack Studio · Mixer estéreo</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Abrir sessão multitrack</summary>
   <p>Três faixas de tons sintéticos, não gravações reais de motor. Mixagem numérica recalculada ao ajustar cada faixa; pan de potência constante e fades lineares.</p>
   <svg role="img" aria-label="Timeline multitrack" viewBox="0 0 320 100" width="100%" style={{maxWidth:640}}>
    {tracks.map((t,i)=><g key={t.id}><rect x={t.offset/frames*320} y={i*30+4} width={t.samples.length/frames*320} height="23" rx="3" fill={['#2563eb','#0d9488','#a16207'][i]} opacity={result?.tracks[i].active?1:.25}/><text x={t.offset/frames*320+4} y={i*30+19} fill="white" fontSize="10">{t.id}</text></g>)}
   </svg>
   {tracks.map((t,i)=><fieldset key={t.id}><legend>{t.label}</legend>
    <label><input type="checkbox" checked={t.mute} onChange={e=>update(t.id,{mute:e.target.checked})}/> Mute {t.id}</label>
    <label><input type="checkbox" checked={t.solo} onChange={e=>update(t.id,{solo:e.target.checked})}/> Solo {t.id}</label>
    <label>Ganho {t.gainDb} dB<input type="range" aria-label={'Ganho '+t.id} min={-60} max={12} value={t.gainDb} onChange={e=>update(t.id,{gainDb:Number(e.target.value)})}/></label>
    <label>Pan {t.pan.toFixed(1)}<input type="range" aria-label={'Pan '+t.id} min={-1} max={1} step={.1} value={t.pan} onChange={e=>update(t.id,{pan:Number(e.target.value)})}/></label>
    <label>Posição {Math.round(t.offset/rate*1000)} ms<input type="range" aria-label={'Posição '+t.id} min={0} max={frames-t.samples.length} step={128} disabled={t.samples.length===frames} value={t.offset} onChange={e=>update(t.id,{offset:Number(e.target.value)})}/></label>
    <p>{result?.tracks[i].active?'Na mixagem':'Fora da mixagem'} · pico pré-master {((result?.tracks[i].peak??0)*100).toFixed(1)}%</p>
   </fieldset>)}
   <label>Master {master} dB<input type="range" aria-label="Ganho master" min={-24} max={12} value={master} onChange={e=>setMaster(Number(e.target.value))}/></label>
   {result&&<>
    <p role="status">{result.tracks.filter(t=>t.active).length} faixas ativas</p>
    <p data-testid="mix-peak">Pico master: {fmt(result.outputMetrics.peakDbfs)} dBFS</p>
    <p data-testid="mix-rms">RMS master: {fmt(result.outputMetrics.rms?20*Math.log10(result.outputMetrics.rms):null)} dBFS</p>
    <p>Atenuação global: {result.peakProtectionGain.toFixed(4)}× · teto de amostra −1 dBFS, true peak não medido.</p>
    <svg role="img" aria-label="Envelope estéreo do master" viewBox="0 0 320 100" width="100%" style={{maxWidth:640}}>
     {[0,1].flatMap(c=>Array.from({length:128},(_,i)=>{let lo=0,hi=0;for(let j=0;j<64;j++){const v=result.samples[(i*64+j)*2+c];lo=Math.min(lo,v);hi=Math.max(hi,v);}return <line key={c+':'+i} x1={i*2.5} x2={i*2.5} y1={25+c*50-hi/32768*23} y2={25+c*50-lo/32768*23} stroke={c?'#0d9488':'#2563eb'}/>;}))}
    </svg>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setTracks(source);setMaster(0);}}>Restaurar sessão multitrack</button>
   <button type="button" className="btn secondary" disabled>Exportar mixagem (bloqueado)</button>
   <p>Sem reprodução, efeitos por faixa, automação editável, arquivos reais ou gravação no jogo.</p>
  </details>
 </section>;
}
