import {useEffect,useRef,useState} from 'react';
import {repairLocalAudio,MAX_REPAIR_FRAMES,type AudioRepair} from './local-audio-repair.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
import {localWavDerivativeName} from './local-wav-render.mjs';
import type {LocalWavInfo} from './local-pcm-wav.mjs';
export default function LocalAudioRepairPanel({name,bytes,info,first,end,desktop,beforeListen,stopRef}:{name:string;bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;desktop:boolean;beforeListen:()=>void;stopRef:{current:()=>void}}){
 const [declick,setDeclick]=useState(true),[declip,setDeclip]=useState(true),[threshold,setThreshold]=useState(12000),[run,setRun]=useState(8),[result,setResult]=useState<AudioRepair|null>(null),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false),[note,setNote]=useState('');
 const epoch=useRef(0),ctx=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),gain=useRef<GainNode|null>(null);
 function stop(){epoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();gain.current=null;setBusy(false);setPlaying(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};epoch.current++;const n=node.current;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();if(ctx.current)void ctx.current.close().catch(()=>{});};},[stopRef]);
 const valid=end-first>=5&&end-first<=MAX_REPAIR_FRAMES;
 function reset(){stop();setResult(null);setNote('');}
 async function render(){if(!valid)return;beforeListen();reset();const token=epoch.current;setBusy(true);try{const r=await repairLocalAudio(bytes,first,end,{declick,declip,clickThreshold:threshold,maxRailRun:run},()=>token===epoch.current);if(token===epoch.current)setResult(r);}catch{if(token===epoch.current)setNote('Tratamento recusado.');}finally{if(token===epoch.current)setBusy(false);}}
 async function listen(repaired:boolean){if(repaired&&!result)return;beforeListen();stop();const token=epoch.current;setBusy(true);
  try{const c=ctx.current??new AudioContext();ctx.current=c;await c.resume();if(token!==epoch.current)return;
   const b=repaired?result!.bytes:bytes,a=repaired?0:first,z=repaired?result!.info.frames:end;
   const buffer=c.createBuffer(info.channels,z-a,info.rate);for(let k=0;k<info.channels;k++)copyLocalChannel(b,k,a,z,buffer.getChannelData(k));
   const n=c.createBufferSource(),g=c.createGain();n.buffer=buffer;g.gain.value=.25;n.connect(g);g.connect(c.destination);node.current=n;gain.current=g;n.onended=()=>{n.disconnect();g.disconnect();if(node.current===n){node.current=null;gain.current=null;setPlaying(false);}};n.start();n.stop(c.currentTime+Math.min(10,buffer.duration));setPlaying(true);
  }catch{if(token===epoch.current){stop();setNote('Audição indisponível.');}}finally{if(token===epoch.current)setBusy(false);}
 }
 function download(){if(!result||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([result.bytes],{type:'audio/wav'}));const a=document.createElement('a');a.href=url;a.download=localWavDerivativeName(name).replace('-processado.wav','-reparado.wav');document.body.appendChild(a);try{a.click();}finally{a.remove();}const held=url;window.setTimeout(()=>URL.revokeObjectURL(held),10000);setNote('Download solicitado ao navegador.');}catch{if(url)URL.revokeObjectURL(url);setNote('Download indisponível.');}}
 return <fieldset><legend>De-clipper e De-clicker WAV</legend><p>Estima impulsos isolados e picos achatados curtos. Não recupera a gravação original perdida. Trechos ambíguos permanecem sem reconstrução; transientes legítimos podem ser confundidos com estalos.</p>
 <label><input type="checkbox" checked={declick} onChange={e=>{reset();setDeclick(e.target.checked);}}/>Tratar impulsos isolados</label>
 <label><input type="checkbox" checked={declip} onChange={e=>{reset();setDeclip(e.target.checked);}}/>Estimar picos saturados curtos</label>
 <label>Limiar de impulso {threshold}<input aria-label="Limiar de impulso WAV" type="range" min={4000} max={24000} step={1000} value={threshold} onChange={e=>{reset();setThreshold(Number(e.target.value));}}/></label>
 <label>Comprimento máximo de platô {run} amostras<input aria-label="Comprimento máximo de platô WAV" type="range" min={2} max={16} step={1} value={run} onChange={e=>{reset();setRun(Number(e.target.value));}}/></label>
 {!valid&&<p>Selecione entre 5 e 262144 quadros.</p>}
 <button type="button" className="btn secondary" disabled={!valid||busy} onClick={()=>void render()}>Analisar e reparar trecho WAV</button>
 {busy&&<p role="status">Processando trecho…</p>}
 {result&&<><p data-testid="local-repair-summary">{result.info.frames} quadros · {result.channels.reduce((n,c)=>n+c.clicks,0)} impulso(s) tratado(s) · {result.channels.reduce((n,c)=>n+c.repairedRuns,0)} platô(s) reconstruído(s)</p>
 <table aria-label="Diagnóstico de reparo WAV"><thead><tr><th>Canal</th><th>Amostras no limite</th><th>Platôs reconstruídos / detectados</th><th>Impulsos tratados</th></tr></thead><tbody>{result.channels.map((c,i)=><tr key={i}><td>{i+1}</td><td>{c.railSamples} → {c.outputRailSamples}</td><td>{c.repairedRuns}/{c.railRuns}</td><td>{c.clicks}</td></tr>)}</tbody></table><p>Ganho global de proteção: {(20*Math.log10(result.protectionGain)).toFixed(2)} dB. Reduzir amostras no limite não comprova recuperação.</p></>}
 <button type="button" className="btn secondary" disabled={!valid||busy} onClick={()=>void listen(false)}>Ouvir trecho antes do reparo</button><button type="button" className="btn secondary" disabled={!result||busy} onClick={()=>void listen(true)}>Ouvir trecho reparado</button><button type="button" className="btn secondary" disabled={!busy&&!playing} onClick={stop}>Cancelar ou parar reparo</button>
 <button type="button" className="btn secondary" disabled={!result||desktop||busy} onClick={download}>Baixar trecho reparado</button>{note&&<p role="status">{note}</p>}
 <p>Cópia PCM16 do trecho, sem metadados auxiliares. Original intacto; exportação desktop bloqueada.</p></fieldset>;
}
