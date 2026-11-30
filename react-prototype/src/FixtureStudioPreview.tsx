import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
import FixtureTextureEditor from './FixtureTextureEditor';
import FixtureSoundEditor from './FixtureSoundEditor';
type Category='all'|'model'|'texture'|'audio';
const names={all:'Todos',model:'Modelos 3D',texture:'Texturas',audio:'Áudio'} as const;
export default function FixtureStudioPreview(){
 const r=projection.studio;
 const [category,setCategory]=useState<Category>('all');
 const assets=r.assets.filter(a=>category==='all'||a.category===category);
 return <section className="library-by-game" aria-label="Negresco Studio recursos fictícios" data-operations-enabled="false">
  <div className="library-by-game-heading"><h2>Negresco Studio · Recursos</h2><span>INSPEÇÃO ESTÁTICA · CORPUS INDEPENDENTE</span></div>
  <p>Recursos gerados em memória e inspecionados pelo Reader durante a geração da prévia. Não pertencem ao corpus de dependências anterior nem a um mod real.</p>
  <details><summary>Explorar recursos inspecionados</summary>
   <p>Índice {r.sourceDigest.slice(0,12)} · Relatório {r.analysisDigest.slice(0,12)}</p>
   <p>{r.summary.assets} recursos · {r.summary.parsed} interpretados no subconjunto · {r.summary.unreadable} ilegíveis ou não suportados</p>
   <label>Tipo de recurso <select value={category} onChange={e=>setCategory(e.target.value as Category)}>{(Object.keys(names) as Category[]).map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label>
   <p role="status">{assets.length} recursos nesta seleção</p>
   <ul>{assets.map(a=><li key={a.path}>
    <article aria-label={a.path}><h3>{a.path}</h3><p>{names[a.category]} · {a.format.toUpperCase()} · {a.size} bytes armazenados</p>
     <p>{a.reachability==='matched-graph'?'Alcançado no grafo: '+a.affectedVariants.join(', '):'Não alcançado no grafo; uso real desconhecido.'}</p>
     {a.metrics===null?<p>Subconjunto ilegível ou não suportado. Métricas indisponíveis.</p>:<dl>
      {a.category==='texture'&&<><dt>Dimensões</dt><dd>{a.metrics.width} × {a.metrics.height} px</dd><dt>Compressão</dt><dd>{a.metrics.compression}</dd><dt>RGBA8 estimado</dt><dd>{a.metrics.rgba8EstimateBytes} bytes</dd></>}
      {a.category==='audio'&&<><dt>Codec e canais</dt><dd>{a.metrics.codec} · {a.metrics.channels} canais</dd><dt>Taxa de amostragem</dt><dd>{a.metrics.sampleRate} Hz</dd><dt>PCM16 estimado</dt><dd>{a.metrics.pcm16EstimateBytes} bytes</dd></>}
      {a.category==='model'&&<><dt>Geometria declarada</dt><dd>{a.metrics.vertices} vértice(s) · {a.metrics.triangles} triângulo(s)</dd><dt>Buffer geométrico estimado</dt><dd>{a.metrics.geometryBufferEstimateBytes} bytes</dd></>}
     </dl>}
    </article>
   </li>)}</ul>
   <h3>Conteúdos idênticos</h3>
   {r.duplicates.map(d=><p key={d.sha256}>{d.paths.join(' e ')} · {d.repeatedContentBytes} bytes repetidos. Exclusão não autorizada.</p>)}
   <p>Estimativas teóricas, não RAM/VRAM medidas. Nenhum pixel ou áudio é reproduzido; compatibilidade não verificada.</p>
   <button type="button" className="btn secondary" disabled>Editar recurso real (bloqueado)</button>
  </details>
  <FixtureTextureEditor/>
  <FixtureSoundEditor/>
 </section>;
}
