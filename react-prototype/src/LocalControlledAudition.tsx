import {useEffect,useMemo,useRef,useState} from 'react';
import {buildLocalRpmLayers,prepareLocalRpmAudio,type PreparedRpmLayer,type SelectedOmsiFile} from './local-omsi-rpm.mjs';
import {planLocalAudition,renderLocalAudition,type AuditionPlan} from './local-controlled-audition.mjs';
import type {DependencyReport} from './local-omsi-dependencies.mjs';
type Props={name:string;bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252';files:SelectedOmsiFile[];report:DependencyReport;beforeListen:()=>void;stopRef:{current:()=>void}};
export default function LocalControlledAudition({name,bytes,encoding,files,report,beforeListen,stopRef}:Props){
 const layers=useMemo(()=>buildLocalRpmLayers(bytes,encoding,report).filter(l=>l.eligible),[bytes,encoding,report]);
 const [line,setLine]=useState(layers[0]?.line??0),[prepared,setPrepared]=useState<PreparedRpmLayer|null>(null),[rpm,setRpm]=useState(1200),[gainDb,setGainDb]=useState(0),[pitch,setPitch]=useState(1),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(''),[error,setError]=useState('');
 const epoch=useRef(0),ctx=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null);
 function disconnect(){epoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}}
 function stop(){disconnect();setPlaying('');setBusy(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};disconnect();if(ctx.current){void ctx.current.close().catch(()=>{});ctx.current=null;}};},[stopRef]);
 const settings={rpm,gainDb,pitchMultiplier:pitch};let plan:AuditionPlan|null=null;
 if(prepared){try{plan=planLocalAudition(prepared,settings);}catch{}}
 async function prepare(){stop();setPrepared(null);setError('');const token=epoch.current;setBusy(true);try{const result=await prepareLocalRpmAudio(name,bytes,encoding,files,report,[line],()=>token===epoch.current);if(token===epoch.current)setPrepared(result[0]);}catch{if(token===epoch.current)setError('Camada recusada. Verifique os arquivos e os limites de leitura.');}finally{if(token===epoch.current)setBusy(false);}}
 async function listen(variant:'original'|'candidate'){
  if(!prepared||!plan)return;
  beforeListen();stop();setError('');const token=epoch.current;setBusy(true);
  try{const audio=ctx.current??new AudioContext();ctx.current=audio;await audio.resume();if(token!==epoch.current)return;
   const rendered=renderLocalAudition(prepared,settings,variant),buffer=audio.createBuffer(rendered.channels.length,rendered.frames,rendered.rate);
   rendered.channels.forEach((samples,i)=>buffer.getChannelData(i).set(samples));
   const n=audio.createBufferSource();n.buffer=buffer;n.connect(audio.destination);node.current=n;
   n.onended=()=>{n.disconnect();if(node.current===n){node.current=null;setPlaying('');}};
   n.start();setPlaying(variant==='original'?'A — original':'B — ajustado');
  }catch{if(token===epoch.current){stop();setError('Reprodução local indisponível.');}}finally{if(token===epoch.current)setBusy(false);}
 }
 function change(setter:(v:number)=>void,v:number){stop();setError('');setter(v);}
 return <fieldset><legend>Ouvir antes e depois (A/B)</legend><p>Escolha uma camada de loop verificada. Compare três segundos do mesmo WAV, com a mesma rotação e o mesmo limite de monitoramento. Os ajustes não são salvos.</p>
 <label>Camada para audição A/B<select aria-label="Camada para audição A/B" value={line} onChange={e=>{stop();setPrepared(null);setError('');setLine(Number(e.target.value));}}>{!layers.length&&<option value={0}>Nenhuma camada compatível</option>}{layers.map(l=><option key={l.line} value={l.line}>{l.line} · {l.path}</option>)}</select></label>
 <button type="button" className="btn secondary" disabled={busy||!line} onClick={()=>void prepare()}>Preparar camada A/B</button>
 {prepared&&<><p>Camada preparada: {prepared.layer.path} · variável declarada {prepared.layer.pitch?.variable}</p>
 <label>Rotação de prévia: {rpm} RPM<input aria-label="Rotação A/B" type="range" min={50} max={5000} step={50} value={rpm} onChange={e=>change(setRpm,Number(e.target.value))}/></label>
 <label>Ajuste de volume B: {gainDb} dB<input aria-label="Ganho candidato A/B" type="range" min={-12} max={12} step={1} value={gainDb} onChange={e=>change(setGainDb,Number(e.target.value))}/></label>
 <label>Velocidade de reprodução B: {pitch.toFixed(2)}×<input aria-label="Pitch candidato A/B" type="range" min={.5} max={2} step={.05} value={pitch} onChange={e=>change(setPitch,Number(e.target.value))}/></label>
 {!plan&&<p role="status">Prévia fora dos limites suportados. Ajuste a rotação ou a velocidade.</p>}
 {plan&&<p data-testid="local-audition-plan">A: {plan.original.rate.toFixed(3)}× · ganho {plan.original.gain.toFixed(3)} | B: {plan.candidate.rate.toFixed(3)}× · ganho {plan.candidate.gain.toFixed(3)}. Atenuação comum: {plan.commonScale.toFixed(4)}.</p>}
 <button type="button" className="btn secondary" disabled={busy||!plan} onClick={()=>void listen('original')}>Ouvir A — original</button>
 <button type="button" className="btn secondary" disabled={busy||!plan} onClick={()=>void listen('candidate')}>Ouvir B — ajustado</button>
 <button type="button" className="btn secondary" disabled={!playing&&!busy} onClick={stop}>Parar audição A/B</button><button type="button" className="btn secondary" onClick={()=>{stop();setGainDb(0);setPitch(1);}}>Restaurar ajustes de prévia</button>
 </>}
 {busy&&<p role="status">Preparando prévia…</p>}{playing&&<p role="status">{playing} · duração máxima 3 s</p>}{error&&<p role="alert">{error}</p>}
 <p>Prévia isolada de loop com interpolação linear, limite de pico de 25% da escala digital e fade nas extremidades. Não reproduz acústica 3D, mixagem ou execução do OMSI. Pode haver artefatos na emenda do loop ou reamostragem.</p>
 </fieldset>;
}
