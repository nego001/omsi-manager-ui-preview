import {useState} from 'react';
import projection from 'virtual:negresco-fixture-library';
export default function FixtureWorkspacePreview({snapshotId}:{snapshotId:string}){
 const w=projection.workspace;
 const [active,setActive]=useState(false);
 if(w.sourceSnapshotId!==snapshotId)return null;
 return <section aria-label="Workspace descartável fictício" data-operations-enabled="false" data-source-snapshot={w.sourceSnapshotId}>
  <h3>Workspace de revisão</h3>
  <p>Ensaio calculado em buffers separados durante a geração da prévia. O navegador apenas apresenta o resultado; não cria pastas ou altera arquivos.</p>
  <button type="button" className="btn secondary" onClick={()=>setActive(true)} disabled={active}>Abrir ensaio de cópia de trabalho</button>
  {active&&<div data-testid="fixture-workspace-result">
   <p role="status">Cópia fictícia reanalisada · origem preservada</p>
   <dl>
    <dt>Índice da origem</dt><dd><code style={{overflowWrap:'anywhere'}}>{w.sourceDigest}</code></dd>
    <dt>Índice do derivado</dt><dd><code style={{overflowWrap:'anywhere'}}>{w.derivedDigest}</code></dd>
    <dt>Arquivo de exemplo alterado</dt><dd>{w.changedFile} · {w.originalBytes} → {w.derivedBytes} bytes</dd>
    <dt>Comparação</dt><dd>{w.comparisonDigest.slice(0,12)}</dd>
   </dl>
   <p>{w.summary.filesChanged} arquivo alterado · {w.summary.filesAdded} adicionados · {w.summary.filesRemoved} removidos</p>
   <p>{w.summary.dependencyChanges} mudanças nas referências reconhecidas · {w.summary.newlyDetected} achados novos · {w.summary.notDetectedAfter} não detectados depois</p>
   <p>Nenhuma correção ou compatibilidade comprovada. A alteração é somente de um texto fictício não alcançado pelo grafo.</p>
   <button type="button" className="btn secondary" onClick={()=>setActive(false)}>Descartar visualização da cópia</button>
   <button type="button" className="btn secondary" disabled>Aplicar no jogo (bloqueado)</button>
  </div>}
 </section>;
}
