import {useMemo,useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
import {processDspSamples,linearDspResponse,type DspStage} from './sound-dsp-core.mjs';
import FixtureSpectralAnalyzer from './FixtureSpectralAnalyzer';
const defaults={hp:45,eqHz:120,eqDb:6,q:1.2,threshold:-18,ratio:4,gain:3,ceiling:-1,compressor:true,eq:true};
type Settings=typeof defaults;
const controls: {key:Exclude<keyof Settings,'compressor'|'eq'>;label:string;min:number;max:number;step:number;unit:string}[]=[
 {key:'hp',label:'Passa-altas',min:20,max:500,step:5,unit:'Hz'},
 {key:'eqHz',label:'Frequência EQ',min:40,max:8000,step:20,unit:'Hz'},
 {key:'eqDb',label:'Ganho EQ',min:-12,max:12,step:1,unit:'dB'},
 {key:'q',label:'Q EQ',min:.2,max:8,step:.1,unit:''},
 {key:'threshold',label:'Limiar compressor',min:-48,max:0,step:1,unit:'dBFS'},
 {key:'ratio',label:'Razão compressor',min:1,max:12,step:.5,unit:':1'},
 {key:'gain',label:'Ganho de saída',min:-12,max:12,step:1,unit:'dB'},
 {key:'ceiling',label:'Teto de amostra',min:-12,max:0,step:1,unit:'dBFS'}];
function db(v:number){return v>0?20*Math.log10(v):null;}
const format=(v:number|null)=>v===null?'−∞':v.toFixed(2);
export default function FixtureLiveDsp(){
 const source=projection.dspPreview;
 const [settings,setSettings]=useState<Settings>(defaults);
 const [bypass,setBypass]=useState(false);
 const [open,setOpen]=useState(false);
 const result=useMemo(()=>{
  if(!open)return null;
  const chain:DspStage[]=bypass?[]:[{type:'highpass',hz:settings.hp,q:.707},...(settings.eq?[{type:'peaking' as const,hz:settings.eqHz,q:settings.q,db:settings.eqDb}]:[]),...(settings.compressor?[{type:'compressor' as const,thresholdDb:settings.threshold,ratio:settings.ratio,attackMs:5,releaseMs:80}]:[]),{type:'gain',db:settings.gain}];
  return {chain,processed:processDspSamples({samples:source.samples,rate:source.sampleRate,channels:source.channels,chain,ceilingDb:settings.ceiling}),response:linearDspResponse(chain,source.sampleRate)};
 },[open,settings,bypass,source]);
 return <section aria-label="Controles DSP interativos fictícios" data-operations-enabled="false">
  <h3>Rack Pro · Ajuste interativo</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Ajustar efeitos e resposta de frequência</summary>
   <p>O navegador recalcula as 4.096 amostras por canal da fonte fictícia com o mesmo núcleo matemático do Reader. Sem reprodução ou acesso a arquivos.</p>
   <label><input type="checkbox" checked={bypass} onChange={e=>setBypass(e.target.checked)}/> Bypass de efeitos (proteção de pico permanece)</label>
   <div><label><input type="checkbox" checked={settings.eq} disabled={bypass} onChange={e=>setSettings(s=>({...s,eq:e.target.checked}))}/> EQ ativo</label> <label><input type="checkbox" checked={settings.compressor} disabled={bypass} onChange={e=>setSettings(s=>({...s,compressor:e.target.checked}))}/> Compressor ativo</label></div>
   {controls.map(c=><div key={c.key}><label>{c.label} <output>{settings[c.key].toFixed(c.step<1?1:0)} {c.unit}</output><input type="range" aria-label={c.label} min={c.min} max={c.max} step={c.step} value={settings[c.key]} disabled={c.key!=='ceiling'&&(bypass||(!settings.eq&&['eqHz','eqDb','q'].includes(c.key))||(!settings.compressor&&['threshold','ratio'].includes(c.key)))} onChange={e=>setSettings(s=>({...s,[c.key]:Number(e.target.value)}))}/></label></div>)}
   {result&&<>
    <p>Resposta linear calculada · exclui compressor e teto de pico. Gráfico limitado a ±48 dB.</p>
    <svg role="img" aria-label="Resposta de frequência DSP" viewBox="0 0 320 150" width="100%" style={{maxWidth:600}}>
     {[-48,-24,0,24,48].map(v=><g key={v}><line x1="0" x2="320" y1={75-v*1.35} y2={75-v*1.35} stroke="currentColor" opacity=".2"/><text x="2" y={71-v*1.35} fontSize="8" fill="currentColor">{v} dB</text></g>)}
     <polyline data-testid="live-dsp-response" fill="none" stroke="currentColor" strokeWidth="2" points={result.response.map((p,i)=>`${i*320/128},${75-Math.max(-48,Math.min(48,p.db))*1.35}`).join(' ')}/>
    </svg>
    <p>20 Hz — 20 kHz · escala logarítmica</p>
    <p data-testid="live-dsp-peak">Pico: {format(result.processed.outputMetrics.peakDbfs)} dBFS</p>
    <p data-testid="live-dsp-rms">RMS: {format(db(result.processed.outputMetrics.rms))} dBFS</p>
    <p>Redução máxima do compressor: {format(db(result.processed.stages.find(s=>s.settings.type==='compressor')?.minimumCompressorGain??1))} dB · Atenuação global: {format(db(result.processed.peakProtectionGain))} dB</p>
    <svg role="img" aria-label="Envelope de áudio recalculado" viewBox="0 0 320 100" width="100%" style={{maxWidth:600}}><line x1="0" x2="320" y1="50" y2="50" stroke="currentColor" opacity=".2"/>
     {Array.from({length:128},(_,i)=>{let lo=0,hi=0;for(let j=0;j<32;j++){const v=result.processed.outputSamples[(i*32+j)*source.channels];lo=Math.min(lo,v);hi=Math.max(hi,v);}return <line key={i} x1={i*320/128} x2={i*320/128} y1={50-hi/32768*48} y2={50-lo/32768*48} stroke="currentColor"/>;})}
    </svg>
    <FixtureSpectralAnalyzer original={source.samples} derived={result.processed.outputSamples} rate={source.sampleRate} channels={source.channels}/>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setSettings(defaults);setBypass(false);}}>Restaurar parâmetros DSP</button>
   <button type="button" className="btn secondary" disabled>Exportar edição interativa (bloqueado)</button>
  </details>
 </section>;
}
