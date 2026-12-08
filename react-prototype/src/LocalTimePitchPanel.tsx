import {useEffect,useRef,useState} from 'react';
import {transformLocalTimePitch,MAX_TIME_PITCH_FRAMES,type LocalTimePitch} from './local-time-pitch.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
import {localWavDerivativeName} from './local-wav-render.mjs';
import type {LocalWavInfo} from './local-pcm-wav.mjs';
export default function LocalTimePitchPanel({name,bytes,info,first,end,desktop,beforeListen,stopRef}:{name:string;bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;desktop:boolean;beforeListen:()=>void;stopRef:{current:()=>void}}){
 const [duration,setDuration]=useState(1),[pitch,setPitch]=useState(0),[result,setResult]=useState<LocalTimePitch|null>(null),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false),[note,setNote]=useState('');
 const epoch=useRef(0),ctx=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),gain=useRef<GainNode|null>(null);
 const valid=end-first>=2048&&end-first<=MAX_TIME_PITCH_FRAMES;
 function stop(){epoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();gain.current=null;setBusy(false);setPlaying(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};epoch.current++;const n=node.current;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();if(ctx.current)void ctx.current.close().catch(()=>{});};},[stopRef]);
 function reset(){stop();setResult(null);setNote('');}
 async function render(){beforeListen();reset();const token=epoch.current;setBusy(true);try{const r=await transformLocalTimePitch(bytes,first,end,{durationRatio:duration,semitones:pitch},()=>epoch.current===token);if(epoch.current===token)setResult(r);}catch{if(epoch.current===token)setNote('Transformação recusada.');}finally{if(epoch.current===token)setBusy(false);}}
 async function listen(processed:boolean){if(processed&&!result)return;beforeListen();stop();const token=epoch.current;setBusy(true);try{
 const c=ctx.current??new AudioContext();ctx.current=c;await c.resume();if(token!==epoch.current)return;
 const b=processed?result!.bytes:bytes,a=processed?0:first,z=processed?result!.info.frames:end,count=Math.min(z-a,info.rate*10);
 const buffer=c.createBuffer(info.channels,count,info.rate);for(let k=0;k<info.channels;k++)copyLocalChannel(b,k,a,a+count,buffer.getChannelData(k));
 const n=c.createBufferSource(),g=c.createGain();n.buffer=buffer;g.gain.value=.25;n.connect(g);g.connect(c.destination);node.current=n;gain.current=g;n.onended=()=>{n.disconnect();g.disconnect();if(node.current===n){node.current=null;gain.current=null;setPlaying(false);}};n.start();setPlaying(true);
 }catch{if(token===epoch.current){stop();setNote('Audição indisponível.');}}finally{if(token===epoch.current)setBusy(false);}}
 function download(){if(!result||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([result.bytes],{type:'audio/wav'}));const a=document.createElement('a');a.href=url;a.download=localWavDerivativeName(name).replace('-processado.wav','-tempo-pitch.wav');document.body.appendChild(a);try{a.click();}finally{a.remove();}const held=url;window.setTimeout(()=>URL.revokeObjectURL(held),10000);setNote('Download solicitado ao navegador.');}catch{if(url)URL.revokeObjectURL(url);setNote('Download indisponível.');}}
 return <fieldset><legend>Time Stretch e Pitch Shift WAV</legend><p>WSOLA com alinhamento estéreo vinculado e reamostragem sinc não periódica. Duração e pitch solicitados são independentes; a qualidade depende do material.</p>
 <label>Duração {duration.toFixed(2)}×<input aria-label="Duração independente WAV" type="range" min={.5} max={2} step={.05} value={duration} onChange={e=>{reset();setDuration(Number(e.target.value));}}/></label>
 <label>Pitch {pitch} semitons<input aria-label="Pitch independente WAV" type="range" min={-12} max={12} step={1} value={pitch} onChange={e=>{reset();setPitch(Number(e.target.value));}}/></label>
 {!valid&&<p>Selecione de 2048 a 65536 quadros.</p>}
 <button type="button" className="btn secondary" disabled={!valid||busy} onClick={()=>void render()}>Transformar tempo e pitch WAV</button>{busy&&<p role="status">Processando áudio local…</p>}
 {result&&<p data-testid="local-time-pitch-result">{result.sourceFrames} → {result.info.frames} quadros · {result.durationRatio.toFixed(2)}× duração · {result.semitones} semitons solicitados · {result.segments} segmentos</p>}
 <button type="button" className="btn secondary" disabled={!valid||busy} onClick={()=>void listen(false)}>Ouvir trecho original tempo/pitch</button><button type="button" className="btn secondary" disabled={!result||busy} onClick={()=>void listen(true)}>Ouvir transformação tempo/pitch</button><button type="button" className="btn secondary" disabled={!busy&&!playing} onClick={stop}>Cancelar ou parar tempo/pitch</button>
 <button type="button" className="btn secondary" disabled={!result||desktop||busy} onClick={download}>Baixar transformação tempo/pitch</button>{note&&<p role="status">{note}</p>}
 <p>Não preserva marcadores ou metadados auxiliares; não garante fase de loop, formantes ou ausência de artefatos. Original intacto; exportação desktop bloqueada.</p></fieldset>;
}
