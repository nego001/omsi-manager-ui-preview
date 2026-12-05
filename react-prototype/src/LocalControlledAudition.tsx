import {useEffect,useMemo,useRef,useState} from 'react';
import {buildLocalRpmLayers,prepareLocalRpmAudio,type PreparedRpmLayer,type SelectedOmsiFile} from './local-omsi-rpm.mjs';
import {planMultilayerAudition,renderMultilayerAudition,type MultilayerPlan,type LayerAdjustment} from './local-controlled-audition.mjs';
import type {DependencyReport} from './local-omsi-dependencies.mjs';
type Props={name:string;bytes:ArrayBuffer;encoding:'utf-8'|'windows-1252';files:SelectedOmsiFile[];report:DependencyReport;beforeListen:()=>void;stopRef:{current:()=>void}};
export default function LocalControlledAudition({name,bytes,encoding,files,report,beforeListen,stopRef}:Props){
 const layers=useMemo(()=>buildLocalRpmLayers(bytes,encoding,report).filter(l=>l.eligible),[bytes,encoding,report]);
 const variables=[...new Set(layers.map(l=>l.pitch!.variable))];
 const [variable,setVariable]=useState(variables[0]??''),[selected,setSelected]=useState<number[]>(layers.length?[layers[0].line]:[]),[prepared,setPrepared]=useState<readonly PreparedRpmLayer[]>([]),[rpm,setRpm]=useState(1200),[adjustments,setAdjustments]=useState<LayerAdjustment[]>([]),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(''),[error,setError]=useState('');
 const epoch=useRef(0),ctx=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null);
 function disconnect(){epoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}}
 function stop(){disconnect();setPlaying('');setBusy(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};disconnect();if(ctx.current){void ctx.current.close().catch(()=>{});ctx.current=null;}};},[stopRef]);
 function invalidate(){stop();setPrepared([]);setAdjustments([]);setError('');}
 const settings={rpm,adjustments};let plan:MultilayerPlan|null=null;
 if(prepared.length){try{plan=planMultilayerAudition(prepared,settings);}catch{}}
 async function prepare(){invalidate();const token=epoch.current;setBusy(true);try{const result=await prepareLocalRpmAudio(name,bytes,encoding,files,report,selected,()=>token===epoch.current);if(token===epoch.current){setPrepared(result);setAdjustments(result.map(p=>({line:p.layer.line,gainDb:0,pitchMultiplier:1})));}}catch{if(token===epoch.current)setError('Camadas recusadas. Verifique os arquivos, a variável em comum e o limite de 16 MiB.');}finally{if(token===epoch.current)setBusy(false);}}
 async function listen(variant:'original'|'candidate'){
  if(!prepared.length||!plan)return;
  beforeListen();stop();setError('');const token=epoch.current;setBusy(true);
  try{const audio=ctx.current??new AudioContext();ctx.current=audio;await audio.resume();if(token!==epoch.current)return;
   const rendered=renderMultilayerAudition(prepared,settings,variant),buffer=audio.createBuffer(rendered.channels.length,rendered.frames,rendered.rate);
   rendered.channels.forEach((samples,i)=>buffer.getChannelData(i).set(samples));
   const n=audio.createBufferSource();n.buffer=buffer;n.connect(audio.destination);node.current=n;
   n.onended=()=>{n.disconnect();if(node.current===n){node.current=null;setPlaying('');}};
   n.start();setPlaying(variant==='original'?'A — original':'B — ajustado');
  }catch{if(token===epoch.current){stop();setError('Reprodução local indisponível.');}}finally{if(token===epoch.current)setBusy(false);}
 }
 function adjust(line:number,key:'gainDb'|'pitchMultiplier',value:number){stop();setError('');setAdjustments(old=>old.map(a=>a.line===line?{...a,[key]:value}:a));}
 return <fieldset><legend>Ouvir antes e depois (A/B)</legend><p>Selecione de uma a quatro camadas verificadas com a mesma variável. Compare três segundos das duas mixagens na mesma rotação, sem salvar alterações.</p>
 <label>Variável da mixagem A/B<select aria-label="Variável da mixagem A/B" value={variable} onChange={e=>{invalidate();setVariable(e.target.value);setSelected([]);}}>{!variables.length&&<option value="">Nenhuma compatível</option>}{variables.map(v=><option key={v} value={v}>{v}</option>)}</select></label>
 <div style={{maxHeight:240,overflowY:'auto'}}>{layers.filter(l=>l.pitch?.variable===variable).map(l=><label key={l.line}><input type="checkbox" aria-label={'Camada A/B linha '+l.line} checked={selected.includes(l.line)} disabled={busy||(!selected.includes(l.line)&&selected.length>=4)} onChange={e=>{invalidate();setSelected(old=>e.target.checked?[...old,l.line]:old.filter(x=>x!==l.line));}}/>{l.line} · {l.path}</label>)}</div>
 <p>{selected.length}/4 camadas selecionadas</p><button type="button" className="btn secondary" disabled={busy||!selected.length} onClick={()=>void prepare()}>Preparar camadas A/B</button>
 {prepared.length>0&&<><p>{prepared.length} camada(s) preparada(s) · estéreo 48 kHz</p>
 <label>Rotação de prévia: {rpm} RPM<input aria-label="Rotação A/B" type="range" min={50} max={5000} step={50} value={rpm} onChange={e=>{stop();setRpm(Number(e.target.value));}}/></label>
 {prepared.map(p=>{const a=adjustments.find(x=>x.line===p.layer.line);if(!a)return null;const v=plan?.layers.find(x=>x.line===p.layer.line);return <details key={p.layer.line}><summary>{p.layer.path} · linha {p.layer.line} · {a.gainDb} dB · {a.pitchMultiplier.toFixed(2)}×</summary>
 <label>Volume B: {a.gainDb} dB<input aria-label={'Ganho candidato A/B linha '+a.line} type="range" min={-12} max={12} step={1} value={a.gainDb} onChange={e=>adjust(a.line,'gainDb',Number(e.target.value))}/></label>
 <label>Velocidade B: {a.pitchMultiplier.toFixed(2)}×<input aria-label={'Pitch candidato A/B linha '+a.line} type="range" min={.5} max={2} step={.05} value={a.pitchMultiplier} onChange={e=>adjust(a.line,'pitchMultiplier',Number(e.target.value))}/></label>
 {v&&<p>A: {v.original.rate.toFixed(3)}× · ganho {v.original.gain.toFixed(3)} | B: {v.candidate.rate.toFixed(3)}× · ganho {v.candidate.gain.toFixed(3)}</p>}</details>;})}
 {!plan&&<p role="status">Uma ou mais camadas estão fora dos limites suportados. Ajuste a rotação ou a velocidade.</p>}
 {plan&&<p data-testid="local-audition-plan">Soma de ganho A: {plan.originalSum.toFixed(3)} · B: {plan.candidateSum.toFixed(3)} · Atenuação comum: {plan.commonScale.toFixed(4)}.</p>}
 <button type="button" className="btn secondary" disabled={busy||!plan} onClick={()=>void listen('original')}>Ouvir A — original</button>
 <button type="button" className="btn secondary" disabled={busy||!plan} onClick={()=>void listen('candidate')}>Ouvir B — ajustado</button>
 <button type="button" className="btn secondary" disabled={!playing&&!busy} onClick={stop}>Parar audição A/B</button><button type="button" className="btn secondary" onClick={()=>{stop();setAdjustments(old=>old.map(a=>({...a,gainDb:0,pitchMultiplier:1})));}}>Restaurar ajustes de prévia</button>
 </>}
 {busy&&<p role="status">Preparando prévia…</p>}{playing&&<p role="status">{playing} · duração máxima 3 s</p>}{error&&<p role="alert">{error}</p>}
 <p>Mixagem de loops em fase inicial comum, mono duplicado em estéreo, interpolação linear e pico digital combinado limitado a 25% da escala. Não reproduz acústica 3D ou o mixer do simulador; emendas e reamostragem podem gerar artefatos.</p>
 </fieldset>;
}
