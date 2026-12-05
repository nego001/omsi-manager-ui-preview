import {useState} from 'react';
import {createOmsiPreviewLayers,evaluateOmsiPreviewLayer,formatOmsiPreview,type OmsiPreviewLayer} from './omsi-curve-preview.mjs';
export default function FixtureOmsiConfigStudio(){
 const [layers,setLayers]=useState(createOmsiPreviewLayers),[selected,setSelected]=useState('low'),[rpm,setRpm]=useState(1200);
 const layer=layers.find(l=>l.id===selected)!;
 const update=(change:Partial<OmsiPreviewLayer>)=>setLayers(old=>old.map(l=>l.id===selected?{...l,...change}:l));
 const result=evaluateOmsiPreviewLayer(layer,rpm);
 const changePoint=(i:number,y:number)=>update({points:layer.points.map((p,j)=>i===j?{...p,y}:p)});
 return <section aria-label="Editor de configuração OMSI fictício" data-operations-enabled="false">
  <h3>Sound Configuration Studio · OMSI</h3>
  <details><summary>Editar configuração sonora de demonstração</summary>
   <p>Projeto sintético com duas camadas de motor. Ajustes locais à sessão; nenhum arquivo do jogo é lido ou gravado.</p>
   <label>Camada sonora <select aria-label="Camada sonora OMSI" value={selected} onChange={e=>setSelected(e.target.value)}>
    {layers.map(l=><option key={l.id} value={l.id}>{l.id==='low'?'Motor — baixa':'Motor — alta'}</option>)}
   </select></label>
   <p><code>{layer.path}</code></p>
   <label>Rotação de teste {rpm} RPM<input aria-label="Rotação de teste OMSI" type="range" min={600} max={2400} step={50} value={rpm} onChange={e=>setRpm(Number(e.target.value))}/></label>
   <label>Volume da camada {layer.volume.toFixed(2)}<input aria-label="Volume da camada OMSI" type="range" min={0} max={1} step={.05} value={layer.volume} onChange={e=>update({volume:Number(e.target.value)})}/></label>
   <label>Referência de pitch {layer.reference} RPM<input aria-label="Referência de pitch OMSI" type="range" min={600} max={2400} step={100} value={layer.reference} onChange={e=>update({reference:Number(e.target.value)})}/></label>
   <svg role="img" aria-label="Curva de volume OMSI editável" viewBox="0 0 320 132" width="100%" style={{maxWidth:560}}>
    {[0,.5,1].map(y=><line key={y} x1="20" x2="300" y1={110-y*90} y2={110-y*90} stroke="currentColor" opacity=".2"/>)}
    <polyline points={layer.points.map(p=>`${20+(p.x-600)*280/1800},${110-p.y*90}`).join(' ')} fill="none" stroke="#2563eb" strokeWidth="2"/>
    {layer.points.map(p=><circle key={p.x} cx={20+(p.x-600)*280/1800} cy={110-p.y*90} r="4" fill="#2563eb"/>)}
    <line x1={20+(rpm-600)*280/1800} x2={20+(rpm-600)*280/1800} y1="12" y2="110" stroke="currentColor" strokeDasharray="4 3"/>
    {layer.points.map(p=><text key={p.x} x={20+(p.x-600)*280/1800} y="126" fontSize="10" textAnchor="middle" fill="currentColor">{p.x}</text>)}
   </svg>
   {layer.points.map((p,i)=><label key={p.x}>Ganho a {p.x} RPM: {p.y.toFixed(2)}<input aria-label={`Ganho OMSI ${p.x} RPM`} type="range" min={0} max={1} step={.05} value={p.y} onChange={e=>changePoint(i,Number(e.target.value))}/></label>)}
   <fieldset><legend>Posição espacial e condição</legend>
    {['X','Y','Z'].map((axis,i)=><label key={axis}>Posição {axis}: {layer.position[i]} m<input aria-label={`Posição OMSI ${axis}`} type="range" min={-15} max={15} step={.5} value={layer.position[i]} onChange={e=>update({position:layer.position.map((v,j)=>i===j?Number(e.target.value):v)})}/></label>)}
    <label>Alcance {layer.range} m<input aria-label="Alcance OMSI" type="range" min={5} max={100} step={5} value={layer.range} onChange={e=>update({range:Number(e.target.value)})}/></label>
    <label>Condição RPM mínimo {layer.threshold}<input aria-label="Condição RPM mínimo OMSI" type="range" min={600} max={2400} step={50} value={layer.threshold} onChange={e=>update({threshold:Number(e.target.value)})}/></label>
   </fieldset>
   <p data-testid="omsi-config-gain">Ganho paramétrico: {result.gain.toFixed(3)}×</p>
   <p data-testid="omsi-config-rate">Taxa prevista: {result.rate.toFixed(0)} Hz</p>
   <p role="status">Condição: {result.condition?'atendida':'não atendida'}</p>
   <details><summary>Inspecionar configuração gerada</summary><pre data-testid="omsi-config-text" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{formatOmsiPreview(layers)}</pre></details>
   <button type="button" className="btn secondary" onClick={()=>{setLayers(createOmsiPreviewLayers());setSelected('low');setRpm(1200);}}>Restaurar configuração OMSI</button>
   <button type="button" className="btn secondary" disabled>Exportar configuração OMSI (bloqueado)</button>
   <p>Prévia de parâmetros, não confirmação de reprodução ou compatibilidade integral. Três pontos fixos por curva.</p>
  </details>
 </section>;
}
