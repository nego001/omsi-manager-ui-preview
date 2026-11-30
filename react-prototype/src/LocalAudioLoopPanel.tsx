import {useEffect,useRef,useState} from 'react';
import {searchLocalLoop,renderLocalLoop,type LoopCandidate,type LoopDerivative} from './local-audio-loop.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
import {localWavDerivativeName} from './local-wav-render.mjs';
import type {LocalWavInfo} from './local-pcm-wav.mjs';
export default function LocalAudioLoopPanel({name,bytes,info,first,end,desktop,beforeListen,stopRef}:{name:string;bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;desktop:boolean;beforeListen:()=>void;stopRef:{current:()=>void}}){
 const [ms,setMs]=useState(20),[candidate,setCandidate]=useState<LoopCandidate|null>(null),[result,setResult]=useState<LoopDerivative|null>(null),[note,setNote]=useState(''),[playing,setPlaying]=useState(false);
 const context=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),gain=useRef<GainNode|null>(null),epoch=useRef(0);
 const fade=Math.min(8192,Math.round(ms*info.rate/1000)),valid=fade>=2&&end-first>=2*fade+2;
 function stop(){epoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();gain.current=null;setPlaying(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};epoch.current++;const n=node.current;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();if(context.current)void context.current.close().catch(()=>{});};},[stopRef]);
 function reset(){stop();setCandidate(null);setResult(null);setNote('');}
 function search(){reset();try{setCandidate(searchLocalLoop(bytes,first,end,fade,Math.round(info.rate*.04)));}catch{setNote('Busca recusada: seleção ou duração de crossfade inválida.');}}
 function render(){stop();setResult(null);setNote('');try{setResult(renderLocalLoop(bytes,candidate?.first??first,candidate?.end??end,fade));}catch{setNote('Não foi possível gerar o loop.');}}
 async function listen(original:boolean){
  beforeListen();stop();const token=epoch.current;
  try{
   if(!original&&!result)return;
   const b=original?bytes:result!.bytes,a=original?first:0,z=original?end:result!.info.frames;
   const ctx=context.current??new AudioContext();context.current=ctx;await ctx.resume();if(token!==epoch.current)return;
   const buffer=ctx.createBuffer(info.channels,z-a,info.rate);for(let c=0;c<info.channels;c++)copyLocalChannel(b,c,a,z,buffer.getChannelData(c));
   const n=ctx.createBufferSource(),g=ctx.createGain();n.buffer=buffer;n.loop=true;g.gain.value=.25;n.connect(g);g.connect(ctx.destination);node.current=n;gain.current=g;n.start();n.stop(ctx.currentTime+10);setPlaying(true);
   n.onended=()=>{n.disconnect();g.disconnect();if(node.current===n){node.current=null;gain.current=null;setPlaying(false);}};
  }catch{if(token===epoch.current){stop();setNote('Audição indisponível.');}}
 }
 function download(){if(!result||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([result.bytes],{type:'audio/wav'}));const a=document.createElement('a');a.href=url;a.download=localWavDerivativeName(name).replace('-processado.wav','-loop.wav');document.body.appendChild(a);try{a.click();}finally{a.remove();}const held=url;window.setTimeout(()=>URL.revokeObjectURL(held),10000);setNote('Download solicitado ao navegador.');}catch{if(url)URL.revokeObjectURL(url);setNote('Download indisponível.');}}
 return <fieldset><legend>Loop avançado WAV</legend><p>Busca dentro da seleção atual. Crossfade circular linear: reduz a duração pelo número de quadros sobrepostos. A pontuação compara diferenças de amostras, não garante ausência de estalos.</p>
 <label>Crossfade (ms) <input aria-label="Crossfade do loop em ms" type="range" min={5} max={80} step={1} value={ms} onChange={e=>{reset();setMs(Number(e.target.value));}}/> {ms} ms · {fade} quadros</label>
 {!valid&&<p>Selecione um trecho maior ou reduza o crossfade.</p>}
 <button type="button" className="btn secondary" disabled={!valid} onClick={search}>Buscar pontos de loop</button>
 {candidate&&<p data-testid="local-loop-candidate">{candidate.first}–{candidate.end} quadros · {candidate.evaluated} candidatos · diferença RMS {candidate.baselineScore.toFixed(4)} → {candidate.score.toFixed(4)}</p>}
 <button type="button" className="btn secondary" disabled={!valid} onClick={render}>Gerar loop WAV</button>
 {result&&<p data-testid="local-loop-result">{result.info.frames} quadros · salto de emenda {(result.originalJump*100).toFixed(2)}% → {(result.outputJump*100).toFixed(2)}%</p>}
 <button type="button" className="btn secondary" disabled={!valid} onClick={()=>void listen(true)}>Ouvir loop original</button>
 <button type="button" className="btn secondary" disabled={!result} onClick={()=>void listen(false)}>Ouvir loop candidato</button>
 <button type="button" className="btn secondary" onClick={stop}>Parar loop</button>{playing&&<p role="status">Repetição por até 10 segundos · volume 25%</p>}
 <button type="button" className="btn secondary" disabled={!result||desktop} onClick={download}>Baixar loop WAV</button>{note&&<p role="status">{note}</p>}
 <p>Original intacto; metadados auxiliares não preservados. Exportação desktop bloqueada.</p></fieldset>;
}
