import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
function Pixels({rows,label}:{rows:string[][];label:string}){
 return <svg role="img" aria-label={label} viewBox={`0 0 ${rows[0].length} ${rows.length}`} width="100%" style={{maxWidth:224,shapeRendering:'crispEdges'}}>{rows.flatMap((row,y)=>row.map((color,x)=><rect key={x+':'+y} x={x} y={y} width={1} height={1} fill={color}/>))}</svg>;
}
export default function FixtureTextureEditor(){
 const r=projection.texturePreview;
 const [mode,setMode]=useState<'grayscale'|'flip-horizontal'>('grayscale');
 const d=r.modes.find(x=>x.mode===mode)!;
 return <section aria-label="Editor de textura fictícia" data-operations-enabled="false">
  <h3>Skin Studio · Ensaio de transformação</h3>
  <p>Amostra BMP24 fictícia independente, {r.width} × {r.height} px. Pixels calculados na geração da prévia; selecionar um modo mostra o derivado já calculado.</p>
  <details><summary>Comparar textura original e derivada</summary>
   <label>Transformação de textura <select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="grayscale">Escala de cinza</option><option value="flip-horizontal">Espelhar horizontalmente</option></select></label>
   <div style={{display:'flex',flexWrap:'wrap',gap:16}}>
    <figure style={{margin:0,flex:'1 1 140px'}}><figcaption>Original</figcaption><Pixels rows={r.originalPixels} label="Pixels da textura original"/><p><code style={{overflowWrap:'anywhere'}}>{r.originalDigest}</code></p></figure>
    <figure style={{margin:0,flex:'1 1 140px'}}><figcaption>Derivado</figcaption><Pixels rows={d.derivedPixels} label="Pixels da textura derivada"/><p><code data-testid="texture-derived-digest" style={{overflowWrap:'anywhere'}}>{d.derivedDigest}</code></p></figure>
   </div>
   <p>Origem preservada · Dimensões e estrutura BMP preservadas · {r.storedBytes} bytes por versão.</p>
   <p>Não converte DDS, não edita mods reais e não verifica compatibilidade no jogo.</p>
   <button type="button" className="btn secondary" disabled>Salvar textura no jogo (bloqueado)</button>
  </details>
 </section>;
}
