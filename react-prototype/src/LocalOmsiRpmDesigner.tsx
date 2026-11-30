import {useEffect,useMemo,useRef,useState} from 'react';
import {buildLocalRpmLayers,evaluateLocalRpmLayers,prepareLocalRpmAudio,type SelectedOmsiFile,type PreparedRpmLayer} from './local-omsi-rpm.mjs';
import type {DependencyReport} from './local-omsi-dependencies.mjs';
import {inspectLocalPcmWav} from './local-pcm-wav.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
type Props={name:string;bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252';files:SelectedOmsiFile[];report:DependencyReport;beforeListen:()=>void;stopRef:{current:()=>void}};
export default function LocalOmsiRpmDesigner({name,bytes,encoding,files,report,beforeListen,stopRef}:Props){
 const layers=useMemo(()=>buildLocalRpmLayers(bytes,encoding,report),[bytes,encoding,report]),variables=[...new Set(layers.filter(l=>l.eligible).map(l=>l.pitch!.variable))];
 const [variable,setVariable]=useState(variables[0]??''),[rpm,setRpm]=useState(1200),[selected,setSelected]=useState<number[]>([]),[prepared,setPrepared]=useState<readonly PreparedRpmLayer[]>([]),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false),[error,setError]=useState('');
 const epoch=useRef(0),ctx=useRef<AudioContext|null>(null),nodes=useRef<{line:number;node:AudioBufferSourceNode;gain:GainNode}[]>([]),latestRpm=useRef(rpm);
 const chosen=layers.filter(l=>selected.includes(l.line)&&l.eligible&&l.pitch?.variable===variable),values=evaluateLocalRpmLayers(chosen,rpm);
 function disconnect(){epoch.current++;for(const n of nodes.current){try{n.node.stop();}catch{}n.node.disconnect();n.gain.disconnect();}nodes.current=[];}
 function stop(){disconnect();setPlaying(false);setBusy(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};disconnect();if(ctx.current){void ctx.current.close().catch(()=>{});ctx.current=null;}};},[stopRef]);
 function clear(){stop();setPrepared([]);setError('');}
 async function prepare(){clear();const token=epoch.current;setBusy(true);try{const p=await prepareLocalRpmAudio(name,bytes,encoding,files,report,chosen.map(l=>l.line),()=>token===epoch.current);if(token===epoch.current)setPrepared(p);}catch{if(token===epoch.current)setError('Prévia recusada: arquivos alterados, incompatíveis ou limite de 16 MiB excedido.');}finally{if(token===epoch.current)setBusy(false);}}
 async function listen(){if(!prepared.length)return;beforeListen();stop();const token=epoch.current;try{
  const c=ctx.current??new AudioContext();ctx.current=c;await c.resume();if(token!==epoch.current)return;
  const parameters=evaluateLocalRpmLayers(prepared.map(p=>p.layer),latestRpm.current),start=c.currentTime+.02;
  const decoded=new Map<ArrayBuffer,AudioBuffer>();
  for(const p of prepared){let b=decoded.get(p.bytes);if(!b){const m=inspectLocalPcmWav(p.bytes);b=c.createBuffer(m.channels,m.frames,m.rate);for(let k=0;k<m.channels;k++)copyLocalChannel(p.bytes,k,0,m.frames,b.getChannelData(k));decoded.set(p.bytes,b);}const n=c.createBufferSource(),g=c.createGain(),value=parameters.find(x=>x.line===p.layer.line)!;n.buffer=b;n.loop=true;n.playbackRate.value=value.rate??1;g.gain.value=value.monitorGain;n.connect(g);g.connect(c.destination);nodes.current.push({line:p.layer.line,node:n,gain:g});}
  for(const n of nodes.current)n.node.start(start);setPlaying(true);
 }catch{if(token===epoch.current){stop();setError('Audição dinâmica indisponível.');}}}
 function changeRpm(n:number){latestRpm.current=n;setRpm(n);if(ctx.current&&nodes.current.length){const p=evaluateLocalRpmLayers(prepared.map(x=>x.layer),n);for(const x of nodes.current){const v=p.find(y=>y.line===x.line);if(v){x.node.playbackRate.setTargetAtTime(v.rate??1,ctx.current.currentTime,.015);x.gain.gain.setTargetAtTime(v.monitorGain,ctx.current.currentTime,.015);}}}}
 return <fieldset><legend>Designer RPM · camadas verificadas</legend>
 <p>Prévia experimental de loops contínuos: ganho declarado × curvas da mesma variável; pitch proporcional à rotação. Até quatro camadas e 16 MiB de WAVs. Condições, triggers e comandos não suportados bloqueiam a audição. Posição e perspectiva 3D são ignoradas nesta prévia.</p>
 <label>Variável de rotação <select aria-label="Variável RPM OMSI" value={variable} disabled={busy} onChange={e=>{clear();setVariable(e.target.value);setSelected([]);}}>{!variables.length&&<option value="">Nenhuma elegível</option>}{variables.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
 <label>Rotação simulada {rpm} RPM<input type="range" aria-label="Rotação simulada OMSI" min={0} max={5000} step={50} value={rpm} onChange={e=>changeRpm(Number(e.target.value))}/></label>
 <p>Primeiras 100 camadas de loop. Selecione até quatro com a mesma variável.</p>
 <div style={{overflowX:'auto'}}><table aria-label="Camadas RPM OMSI"><thead><tr><th>Selecionar</th><th>WAV</th><th>Referência</th><th>Prévia</th></tr></thead><tbody>{layers.slice(0,100).map(l=>{const value=values.find(x=>x.line===l.line);return <tr key={l.line}><td><input type="checkbox" aria-label={'Selecionar camada RPM linha '+l.line} checked={selected.includes(l.line)} disabled={busy||!l.eligible||l.pitch?.variable!==variable||(!selected.includes(l.line)&&selected.length>=4)} onChange={e=>{clear();setSelected(old=>e.target.checked?[...old,l.line]:old.filter(x=>x!==l.line));}}/></td><td>{l.path}</td><td>{l.pitch?.reference??'—'}</td><td>{value?<span data-testid={'rpm-layer-'+l.line}>{value.rate===null?'Fora do limite':value.rate.toFixed(3)+'×'} · ganho {value.gain.toFixed(3)}</span>:l.eligible?'Disponível':l.reasons.join(', ')}</td></tr>;})}</tbody></table></div>
 {chosen.length>0&&<svg role="img" aria-label="Curvas de ganho por RPM" viewBox="0 0 640 150" width="100%" style={{background:'#101827',borderRadius:8}}><line x1="0" x2="640" y1="145" y2="145" stroke="#64748b"/>{chosen.map((l,i)=><polyline key={l.line} points={Array.from({length:101},(_,j)=>{const g=evaluateLocalRpmLayers([l],j*50)[0].gain;return (j*6.4)+','+(145-Math.min(1,g)*135);}).join(' ')} fill="none" stroke={['#38bdf8','#34d399','#fbbf24','#a78bfa'][i]} strokeWidth="2"/>)}<line x1={rpm/5000*640} x2={rpm/5000*640} y1="0" y2="150" stroke="#fff"/></svg>}
 <p>Curvas visuais limitadas a ganho 0–1; ganho de monitoramento normalizado para soma máxima de 25%. Playback entre 0,125× e 4×, demais valores silenciados.</p>
 <button type="button" className="btn secondary" disabled={busy||!chosen.length} onClick={()=>void prepare()}>Preparar WAVs para prévia RPM</button>
 {prepared.length>0&&<p data-testid="local-rpm-prepared">{prepared.length} camada(s) preparada(s)</p>}
 <button type="button" className="btn secondary" disabled={!prepared.length||busy||playing} onClick={()=>void listen()}>Ouvir motor por RPM</button><button type="button" className="btn secondary" disabled={!playing&&!busy} onClick={stop}>Parar motor RPM</button>
 {error&&<p role="alert">{error}</p>}{playing&&<p role="status">Prévia de motor em reprodução · ajuste o RPM</p>}
 </fieldset>;
}
