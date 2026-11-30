import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
import FixtureDspRack from './FixtureDspRack';
import FixtureRestorationStudio from './FixtureRestorationStudio';
import FixtureMultitrack from './FixtureMultitrack';
import FixtureLoopStudio from './FixtureLoopStudio';
import FixtureTimePitch from './FixtureTimePitch';
import FixtureEngineDesigner from './FixtureEngineDesigner';
import FixtureVehicleEnvironment from './FixtureVehicleEnvironment';
import FixtureSpatialStudio from './FixtureSpatialStudio';
import FixtureOmsiConfigStudio from './FixtureOmsiConfigStudio';
function Wave({samples,channels,label,channel}:{samples:number[];channels:number;label:string;channel:number}){
 const values=samples.filter((_,i)=>i%channels===channel);
 const points=values.map((v,i)=>`${i*300/Math.max(1,values.length-1)},${50-v/32768*48}`).join(' ');
 return <svg role="img" aria-label={label} viewBox="0 0 300 100" width="100%" style={{maxWidth:420}}><line x1="0" y1="50" x2="300" y2="50" stroke="currentColor" opacity=".3"/><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke"/></svg>;
}
export default function FixtureSoundEditor(){
 const r=projection.soundPreview;
 const [mode,setMode]=useState<'gain-half'|'gain-double'|'normalize'>('gain-half');
 const [channel,setChannel]=useState(0);
 const d=r.modes.find(x=>x.mode===mode)!;
 return <section aria-label="Editor de áudio fictício" data-operations-enabled="false">
  <h3>Sound Studio · Amplitude PCM16</h3>
  <p>Amostra independente de {r.frames} quadros, {r.channels} canais e {r.sampleRate} Hz. Derivados calculados na geração da prévia, sem reprodução.</p>
  <details><summary>Comparar áudio original e derivado</summary>
   <label>Transformação de áudio <select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="gain-half">Ganho 50%</option><option value="gain-double">Ganho 200% com limite de pico</option><option value="normalize">Normalizar pico a 90%</option></select></label>
   <label>Canal exibido <select value={channel} onChange={e=>setChannel(Number(e.target.value))}><option value={0}>Esquerdo</option><option value={1}>Direito</option></select></label>
   <figure><figcaption>Original · Pico {r.originalMetrics.peak}</figcaption><Wave samples={r.originalSamples} channels={r.channels} channel={channel} label="Forma de onda original"/></figure>
   <figure><figcaption>Derivado · Pico <span data-testid="sound-derived-peak">{d.derivedMetrics.peak}</span></figcaption><Wave samples={d.derivedSamples} channels={r.channels} channel={channel} label="Forma de onda derivada"/></figure>
   <p>Ganho efetivo: {d.effectiveGain.toFixed(4)}×. {d.gainLimited?'Ganho reduzido para evitar saturação.':'Ganho aplicado sem saturação.'}</p>
   <p>RMS original: {r.originalMetrics.rms.toFixed(2)} · RMS derivado: {d.derivedMetrics.rms.toFixed(2)}</p>
   <p>Identidade derivada <code data-testid="sound-derived-digest" style={{overflowWrap:'anywhere'}}>{d.derivedDigest}</code></p>
   <p>Taxa, canais e duração preservados. Sem reprodução, conversão de codec ou compatibilidade comprovada.</p>
   <button type="button" className="btn secondary" disabled>Salvar áudio no jogo (bloqueado)</button>
  </details>
  <FixtureDspRack/>
  <FixtureRestorationStudio/>
  <FixtureMultitrack/>
  <FixtureLoopStudio/>
  <FixtureTimePitch/>
  <FixtureEngineDesigner/>
  <FixtureVehicleEnvironment/>
  <FixtureSpatialStudio/>
  <FixtureOmsiConfigStudio/>
 </section>;
}
