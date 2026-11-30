import {useEffect,useMemo,useRef,useState} from 'react';
import {buildLocalEventLayers,evaluateLocalEvent,prepareLocalEventAudio,type PreparedEvent} from './local-omsi-events.mjs';
import type {SelectedOmsiFile} from './local-omsi-rpm.mjs';
import type {DependencyReport} from './local-omsi-dependencies.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
type Props={name:string;bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252';files:SelectedOmsiFile[];report:DependencyReport;beforeListen:()=>void;stopRef:{current:()=>void}};
export default function LocalOmsiEventBench({name,bytes,encoding,files,report,beforeListen,stopRef}:Props){
 const layers=useMemo(()=>buildLocalEventLayers(bytes,encoding,report),[bytes,encoding,report]),triggers=[...new Set(layers.flatMap(l=>l.trigger?[l.trigger]:[]))];
 const [trigger,setTrigger]=useState(triggers[0]??''),[values,setValues]=useState<Record<string,string>>({}),[prepared,setPrepared]=useState<readonly PreparedEvent[]>([]),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false),[error,setError]=useState('');
 const epoch=useRef(0),ctx=useRef<AudioContext|null>(null),nodes=useRef<{node:AudioBufferSourceNode;gain:GainNode}[]>([]);
 const variableNames=[...new Set(layers.filter(l=>l.trigger===trigger).flatMap(l=>l.conditions.map(c=>c.variable)))];
 const variables=variableNames.flatMap(n=>{const v=Object.hasOwn(values,n)?values[n]:'';return v.trim()!==''&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e9?[{name:n,value:Number(v)}]:[];});
 const evaluation=trigger&&variableNames.length<=256?evaluateLocalEvent(layers,trigger,variables):[];
 function disconnect(){epoch.current++;for(const n of nodes.current){n.node.onended=null;try{n.node.stop();}catch{}n.node.disconnect();n.gain.disconnect();}nodes.current=[];}
 function stop(){disconnect();setBusy(false);setPlaying(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};disconnect();if(ctx.current){void ctx.current.close().catch(()=>{});ctx.current=null;}};},[stopRef]);
 function invalidate(){stop();setPrepared([]);setError('');}
 async function prepare(){invalidate();const token=epoch.current;setBusy(true);try{const p=await prepareLocalEventAudio(name,bytes,encoding,files,report,trigger,variables,()=>token===epoch.current);if(token===epoch.current)setPrepared(p);}catch{if(token===epoch.current)setError('Evento recusado: revise condições, referências e limite de áudio.');}finally{if(token===epoch.current)setBusy(false);}}
 async function play(){if(!prepared.length)return;beforeListen();stop();const token=epoch.current;try{
  const c=ctx.current??new AudioContext();ctx.current=c;await c.resume();if(token!==epoch.current)return;
  const decoded=new Map<ArrayBuffer,AudioBuffer>();
  for(const p of prepared){let b=decoded.get(p.bytes);if(!b){const m=inspectLocalPcmWav(p.bytes);b=c.createBuffer(m.channels,m.frames,m.rate);for(let k=0;k<m.channels;k++)copyLocalChannel(p.bytes,k,0,m.frames,b.getChannelData(k));decoded.set(p.bytes,b);}const node=c.createBufferSource(),gain=c.createGain();node.buffer=b;node.loop=false;gain.gain.value=p.monitorGain;node.connect(gain);gain.connect(c.destination);nodes.current.push({node,gain});node.onended=()=>{node.disconnect();gain.disconnect();if(token===epoch.current){nodes.current=nodes.current.filter(n=>n.node!==node);if(!nodes.current.length)setPlaying(false);}};}
  const at=c.currentTime+.02;for(const n of nodes.current)n.node.start(at);setPlaying(true);
 }catch{if(token===epoch.current){stop();setError('Audição do evento indisponível.');}}}
 const ready=evaluation.filter(x=>x.status==='ready').length,canPrepare=ready>0&&ready<=4&&evaluation.every(x=>x.status==='ready'||x.status==='condition-false');
 return <fieldset><legend>Bancada de eventos sonoros OMSI</legend><details><summary>Testar eventos do veículo</summary>
 <p>Prévia manual de [sound] com [trigger]. Política local experimental: todas as condições devem ser satisfeitas; condição ausente ou comando não suportado impede audição parcial. Não reproduz a lógica de scripts do jogo. Espacialização ignorada.</p>
 <label>Evento declarado <select aria-label="Evento sonoro OMSI" value={trigger} disabled={busy} onChange={e=>{invalidate();setTrigger(e.target.value);setValues({});}}>{!triggers.length&&<option value="">Nenhum trigger identificado</option>}{triggers.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
 {variableNames.length>256&&<p>Evento excede o limite de variáveis da bancada.</p>}
 {variableNames.slice(0,256).map(n=><label key={n}>{n} (valor manual)<input type="text" inputMode="decimal" aria-label={'Variável evento '+n} value={Object.hasOwn(values,n)?values[n]:''} onChange={e=>{invalidate();setValues(old=>({...old,[n]:e.target.value.slice(0,64)}));}}/></label>)}
 <p data-testid="local-event-summary">{ready} camada(s) pronta(s) · {evaluation.length} declarada(s)</p>
 <table aria-label="Diagnóstico de eventos OMSI"><thead><tr><th>Linha</th><th>WAV</th><th>Estado</th></tr></thead><tbody>{evaluation.slice(0,100).map(x=><tr key={x.line}><td>{x.line}</td><td>{x.path}</td><td>{({ready:'Pronta',blocked:'Bloqueada',unresolved:'Condição não resolvida','condition-false':'Condição falsa'})[x.status]}</td></tr>)}</tbody></table>
 <button type="button" className="btn secondary" disabled={!canPrepare||busy} onClick={()=>void prepare()}>Preparar evento WAV</button>
 {prepared.length>0&&<p data-testid="local-event-prepared">{prepared.length} WAV(s) preparado(s)</p>}
 <button type="button" className="btn secondary" disabled={!prepared.length||busy||playing} onClick={()=>void play()}>Disparar evento sonoro</button>
 <button type="button" className="btn secondary" disabled={!playing&&!busy} onClick={stop}>Parar evento sonoro</button>
 {error&&<p role="alert">{error}</p>}{playing&&<p role="status">Evento em reprodução</p>}
 <p>Até quatro camadas e 16 MiB, disparo único manual, ganho de monitoramento combinado até 25%. Sem gravação ou exportação.</p>
 </details></fieldset>;
}
