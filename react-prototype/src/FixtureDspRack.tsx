import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
import FixtureLiveDsp from './FixtureLiveDsp';
const names:Record<string,string>={gain:'Ganho',lowpass:'Passa-baixas',highpass:'Passa-altas',peaking:'EQ paramétrico',compressor:'Compressor estéreo vinculado'};
export default function FixtureDspRack(){
 const r=projection.dspPreview;
 const [id,setId]=useState('engine');
 const p=r.modes.find(m=>m.id===id)!;
 const points=p.waveform.map((s,i)=>`${i*300/127},${50-s/32768*48}`).join(' ');
 return <section aria-label="Rack DSP profissional fictício" data-operations-enabled="false">
  <h3>Sound Studio Pro · Rack DSP</h3>
  <p>Cadeias de efeitos não destrutivas em amostra de tons sintéticos. Resultados calculados antes da exibição, sem reprodução.</p>
  <details><summary>Explorar rack DSP e cadeia de efeitos</summary>
   <label>Preset DSP <select value={id} onChange={e=>setId(e.target.value)}>{r.modes.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
   <p role="status">{p.stages.length} efeitos na cadeia</p>
   <ol>{p.stages.map((s,i)=><li key={i}><strong>{names[s.settings.type]}</strong> · {Object.entries(s.settings).filter(([k])=>k!=='type').map(([k,v])=>k+': '+v).join(' · ')}
    <p>Pico após estágio: {s.metrics.peakDbfs===null?'Silêncio':s.metrics.peakDbfs.toFixed(2)+' dBFS'}</p>
   </li>)}</ol>
   <svg role="img" aria-label="Onda DSP processada" viewBox="0 0 300 100" width="100%" style={{maxWidth:420}}><line x1="0" y1="50" x2="300" y2="50" stroke="currentColor" opacity=".3"/><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2"/></svg>
   <p>RMS original: {p.originalMetrics.rms.toFixed(4)} · RMS derivado: {p.outputMetrics.rms.toFixed(4)}</p>
   <p>Teto de pico de amostra: {p.ceilingDb} dBFS · Atenuação global de segurança: {p.peakProtectionGain.toFixed(4)}×. True peak não verificado.</p>
   <p>Derivado <code data-testid="dsp-derived-digest" style={{overflowWrap:'anywhere'}}>{p.derivedDigest}</code></p>
   <p>Origem preservada. Sem edição de arquivo real ou certificação de qualidade sonora.</p>
   <button type="button" className="btn secondary" disabled>Exportar para o jogo (bloqueado)</button>
  </details>
  <FixtureLiveDsp/>
 </section>;
}
