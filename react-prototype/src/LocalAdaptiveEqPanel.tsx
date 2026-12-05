import {useEffect,useRef,useState} from 'react';
import {suggestLocalAdaptiveEq,renderLocalAdaptiveEq,MAX_ADAPTIVE_EQ_FRAMES,type AdaptiveEqReport,type AdaptiveEqResult} from './local-adaptive-eq.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
import {localWavDerivativeName} from './local-wav-render.mjs';
import {linearDspResponse} from './sound-dsp-core.mjs';
import type {LocalWavInfo} from './local-pcm-wav.mjs';
export default function LocalAdaptiveEqPanel({name,bytes,info,first,end,desktop,beforeListen,stopRef}:{name:string;bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;desktop:boolean;beforeListen:()=>void;stopRef:{current:()=>void}}){
 const [threshold,setThreshold]=useState(12),[report,setReport]=useState<AdaptiveEqReport|null>(null),[selected,setSelected]=useState<number[]>([]),[result,setResult]=useState<AdaptiveEqResult|null>(null),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false);
 const epoch=useRef(0),ctx=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),gain=useRef<GainNode|null>(null);
 const valid=end-first>=2048&&end-first<=MAX_ADAPTIVE_EQ_FRAMES;
 const bands=report?.bands.filter((_,i)=>selected.includes(i))??[];
 const response=report?linearDspResponse(bands.map(b=>({type:'peaking',hz:b.hz,q:b.q,db:b.db})),info.rate):[];
 function stop(){epoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();gain.current=null;setBusy(false);setPlaying(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};epoch.current++;const n=node.current;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();if(ctx.current)void ctx.current.close().catch(()=>{});};},[stopRef]);
 function reset(){stop();setReport(null);setSelected([]);setResult(null);setNote('');}
 function analyze(){beforeListen();reset();try{setReport(suggestLocalAdaptiveEq(bytes,first,end,threshold));}catch{setNote('Análise recusada.');}}
 function render(){beforeListen();stop();setResult(null);setNote('');try{setResult(renderLocalAdaptiveEq(bytes,first,end,bands));}catch{setNote('Equalização recusada.');}}
 async function listen(processed:boolean){if(processed&&!result)return;beforeListen();stop();const token=epoch.current;setBusy(true);
  try{const c=ctx.current??new AudioContext();ctx.current=c;await c.resume();if(token!==epoch.current)return;
   const b=processed?result!.bytes:bytes,a=processed?0:first,z=processed?result!.info.frames:end;
   const buffer=c.createBuffer(info.channels,z-a,info.rate);for(let k=0;k<info.channels;k++)copyLocalChannel(b,k,a,z,buffer.getChannelData(k));
   const n=c.createBufferSource(),g=c.createGain();n.buffer=buffer;g.gain.value=.25;n.connect(g);g.connect(c.destination);node.current=n;gain.current=g;n.onended=()=>{n.disconnect();g.disconnect();if(node.current===n){node.current=null;gain.current=null;setPlaying(false);}};n.start();n.stop(c.currentTime+Math.min(10,buffer.duration));setPlaying(true);
  }catch{if(token===epoch.current){stop();setNote('Audição indisponível.');}}finally{if(token===epoch.current)setBusy(false);}
 }
 function download(){if(!result||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([result.bytes],{type:'audio/wav'}));const a=document.createElement('a');a.href=url;a.download=localWavDerivativeName(name).replace('-processado.wav','-eq.wav');document.body.appendChild(a);try{a.click();}finally{a.remove();}const held=url;window.setTimeout(()=>URL.revokeObjectURL(held),10000);setNote('Download solicitado ao navegador.');}catch{if(url)URL.revokeObjectURL(url);setNote('Download indisponível.');}}
 return <fieldset><legend>Equalizador adaptativo WAV</legend><p>Até três sugestões de cortes para picos estreitos nas janelas amostradas. Uma frequência dominante pode ser parte desejada do motor ou turbina. Nenhuma sugestão é ativada automaticamente.</p>
 <label>Proeminência mínima {threshold} dB<input aria-label="Proeminência mínima EQ adaptativo" type="range" min={6} max={30} step={1} value={threshold} onChange={e=>{reset();setThreshold(Number(e.target.value));}}/></label>
 {!valid&&<p>Selecione de 2048 a 262144 quadros.</p>}
 <button type="button" className="btn secondary" disabled={!valid||busy} onClick={analyze}>Analisar frequências para EQ</button>
 {report&&<><p data-testid="local-adaptive-eq-summary">{report.bands.length} sugestão(ões) · {report.windowCount} janela(s) por canal · resolução {report.binSpacingHz.toFixed(1)} Hz</p>
 <table aria-label="Sugestões de equalização adaptativa"><thead><tr><th>Aplicar</th><th>Frequência</th><th>Evidência</th><th>Filtro</th></tr></thead><tbody>{report.bands.map((b,i)=><tr key={i}><td><input type="checkbox" aria-label={'Aplicar sugestão EQ '+(i+1)} checked={selected.includes(i)} onChange={e=>{stop();setResult(null);setNote('');setSelected(old=>e.target.checked?[...old,i]:old.filter(x=>x!==i));}}/></td><td>{b.hz.toFixed(1)} Hz</td><td>Canal {b.channel+1} · {b.windows}/{report.windowCount} janelas · {b.prominenceDb.toFixed(1)} dB</td><td>{b.db} dB · Q {b.q.toFixed(2)}</td></tr>)}</tbody></table>
 <svg role="img" aria-label="Resposta do EQ adaptativo" viewBox="0 0 640 140" width="100%" style={{background:'#101827',borderRadius:8}}><line x1="0" x2="640" y1="15" y2="15" stroke="#64748b"/><polyline points={response.map((v,i)=>(i*5)+','+(15-Math.max(-24,Math.min(0,v.db))*5)).join(' ')} fill="none" stroke="#38bdf8" strokeWidth="2"/></svg><p>Resposta estimada em escala logarítmica. Filtros selecionados aplicados igualmente aos canais; teto de pico -1 dBFS.</p>
 <button type="button" className="btn secondary" disabled={!bands.length||busy} onClick={render}>Gerar trecho equalizado</button></>}
 {result&&<p data-testid="local-adaptive-eq-result">{result.info.frames} quadros · {result.bandCount} filtro(s) · proteção {(20*Math.log10(result.peakProtectionGain)).toFixed(2)} dB</p>}
 <button type="button" className="btn secondary" disabled={!valid||busy} onClick={()=>void listen(false)}>Ouvir trecho antes do EQ</button><button type="button" className="btn secondary" disabled={!result||busy} onClick={()=>void listen(true)}>Ouvir trecho equalizado</button><button type="button" className="btn secondary" disabled={!busy&&!playing} onClick={stop}>Parar audição EQ</button>
 <button type="button" className="btn secondary" disabled={!result||desktop||busy} onClick={download}>Baixar trecho equalizado</button>{note&&<p role="status">{note}</p>}
 <p>Original intacto. A análise não comprova defeitos acústicos; revise por audição. A cópia não preserva metadados auxiliares. Exportação desktop bloqueada.</p></fieldset>;
}
