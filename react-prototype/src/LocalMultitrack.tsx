import {useEffect,useRef,useState} from 'react';
import {inspectLocalPcmWav,MAX_LOCAL_WAV_BYTES,type LocalWavInfo} from './local-pcm-wav.mjs';
import {mixLocalWavs,MAX_MIX_TRACKS,MAX_MIX_SOURCE_BYTES,type MixTrack,type LocalMix} from './local-multitrack.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
type Track=MixTrack&{name:string;info:LocalWavInfo};
type Props={desktop:boolean;beforeListen:()=>void;stopRef:{current:()=>void}};
export default function LocalMultitrack({desktop,beforeListen,stopRef}:Props){
 const [tracks,setTracks]=useState<Track[]>([]),[mix,setMix]=useState<LocalMix|null>(null),[master,setMaster]=useState(0),[error,setError]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false);
 const serial=useRef(0),epoch=useRef(0),locked=useRef(false),playEpoch=useRef(0),ctxRef=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),level=useRef<GainNode|null>(null);
 function disconnect(){playEpoch.current++;if(node.current){node.current.onended=null;try{node.current.stop();}catch{}node.current.disconnect();node.current=null;}level.current?.disconnect();level.current=null;}
 function stop(){disconnect();setPlaying(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};epoch.current++;disconnect();if(ctxRef.current){void ctxRef.current.close().catch(()=>{});ctxRef.current=null;}};},[stopRef]);
 function invalidate(){stop();setMix(null);setNote('');setError('');}
 async function add(files:File[]){
  if(locked.current||!files.length)return;
  if(tracks.length+files.length>MAX_MIX_TRACKS||files.some(f=>f.size>MAX_LOCAL_WAV_BYTES||!f.name.toLowerCase().endsWith('.wav'))||tracks.reduce((n,t)=>n+t.bytes.byteLength,0)+files.reduce((n,f)=>n+f.size,0)>MAX_MIX_SOURCE_BYTES){setError('Limite: 8 WAVs, 32 MiB por arquivo e 64 MiB no conjunto.');return;}
  locked.current=true;setBusy(true);invalidate();const token=++epoch.current;
  try{
   const incoming:Track[]=[];let rate=tracks[0]?.info.rate;
   for(const f of files){const bytes=await f.arrayBuffer();if(token!==epoch.current)return;const info=inspectLocalPcmWav(bytes);if(rate!==undefined&&rate!==info.rate)throw Error('rate');rate=info.rate;incoming.push({id:'track-'+(++serial.current),name:f.name,bytes,info,offset:0,gainDb:0,pan:0,mute:false,solo:false});}
   if(token===epoch.current)setTracks(old=>[...old,...incoming]);
  }catch{if(token===epoch.current)setError('WAV inválido ou frequência diferente das outras trilhas. Nenhum arquivo do lote foi adicionado.');}
  finally{if(token===epoch.current){locked.current=false;setBusy(false);}}
 }
 function update(id:string,patch:Partial<Pick<Track,'offset'|'gainDb'|'pan'|'mute'|'solo'>>){invalidate();setTracks(old=>old.map(t=>t.id===id?{...t,...patch}:t));}
 function render(){invalidate();try{setMix(mixLocalWavs(tracks,master));}catch{setError('Não foi possível gerar a mixagem. Verifique a duração, os formatos e os deslocamentos.');}}
 async function listen(){
  if(!mix)return;beforeListen();stop();const token=playEpoch.current;
  try{const ctx=ctxRef.current??new AudioContext();ctxRef.current=ctx;await ctx.resume();if(token!==playEpoch.current)return;
   const b=ctx.createBuffer(2,mix.info.frames,mix.info.rate);for(let c=0;c<2;c++)copyLocalChannel(mix.bytes,c,0,mix.info.frames,b.getChannelData(c));
   const n=ctx.createBufferSource(),g=ctx.createGain();n.buffer=b;g.gain.value=.25;n.connect(g);g.connect(ctx.destination);node.current=n;level.current=g;
   n.onended=()=>{if(node.current===n){disconnect();setPlaying(false);}};n.start();setPlaying(true);
  }catch{if(token===playEpoch.current){stop();setError('Reprodução da mixagem indisponível.');}}
 }
 function download(){if(!mix||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([mix.bytes],{type:'audio/wav'}));const a=document.createElement('a');a.href=url;a.download='negresco-mixagem.wav';document.body.appendChild(a);try{a.click();}finally{a.remove();}const u=url;window.setTimeout(()=>URL.revokeObjectURL(u),10000);setNote('Download solicitado ao navegador.');}catch{if(url)URL.revokeObjectURL(url);setError('Falha ao solicitar download.');}}
 return <fieldset><legend>Multitrack · mixagem de WAVs locais</legend>
  <details><summary>Abrir sessão multitrack</summary>
   <p>Até 8 trilhas PCM16 mono/estéreo com a mesma frequência, 64 MiB de fontes e saída estéreo de até 32 MiB. Sem reamostragem nesta versão.</p>
   <label>Adicionar trilhas WAV <input aria-label="Adicionar trilhas WAV" type="file" multiple accept=".wav,audio/wav,audio/x-wav" disabled={busy} onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value='';void add(files);}}/></label>
   {error&&<p role="alert">{error}</p>}
   {busy&&<p role="status">Importando trilhas…</p>}
   <p data-testid="local-mix-count">{tracks.length} trilha(s)</p>
   {tracks.map((t,i)=><fieldset key={t.id} disabled={busy}><legend>Trilha {i+1} · {t.name}</legend>
    <p>{t.info.channels} canal(is) · {t.info.rate} Hz · {t.info.durationSeconds.toFixed(3)} s</p>
    <label>Ganho {t.gainDb} dB<input type="range" aria-label={'Ganho trilha '+(i+1)} min={-60} max={12} value={t.gainDb} onChange={e=>update(t.id,{gainDb:Number(e.target.value)})}/></label>
    <label>Pan/balanço {t.pan.toFixed(2)}<input type="range" aria-label={'Pan trilha '+(i+1)} min={-1} max={1} step={.05} value={t.pan} onChange={e=>update(t.id,{pan:Number(e.target.value)})}/></label>
    <label>Deslocamento (quadros)<input type="number" aria-label={'Deslocamento trilha '+(i+1)} min={0} max={Math.max(0,Math.floor((MAX_LOCAL_WAV_BYTES-44)/4)-t.info.frames)} step={1} value={t.offset} onChange={e=>{const n=Number(e.target.value);if(Number.isSafeInteger(n)&&n>=0&&n+t.info.frames<=Math.floor((MAX_LOCAL_WAV_BYTES-44)/4))update(t.id,{offset:n});}}/></label>
    <label><input type="checkbox" aria-label={'Mute trilha '+(i+1)} checked={t.mute} onChange={e=>update(t.id,{mute:e.target.checked})}/>Mute</label>
    <label><input type="checkbox" aria-label={'Solo trilha '+(i+1)} checked={t.solo} onChange={e=>update(t.id,{solo:e.target.checked})}/>Solo</label>
    <button type="button" className="btn secondary" onClick={()=>{invalidate();setTracks(old=>old.filter(x=>x.id!==t.id));}}>Remover trilha {i+1}</button>
   </fieldset>)}
   <label>Master {master} dB<input type="range" aria-label="Ganho master multitrack" min={-60} max={12} value={master} onChange={e=>{invalidate();setMaster(Number(e.target.value));}} disabled={busy}/></label>
   <button type="button" className="btn secondary" disabled={busy||!tracks.length} onClick={render}>Gerar mixagem WAV</button>
   {mix&&<p data-testid="local-mix-result">{mix.info.frames} quadros · {mix.activeIds.length} ativa(s) · Pico {mix.peak.toFixed(4)} · RMS {mix.rms.toFixed(4)}</p>}
   <button type="button" className="btn secondary" disabled={!mix||busy} onClick={()=>void listen()}>Ouvir mixagem</button>
   <button type="button" className="btn secondary" disabled={!playing} onClick={stop}>Parar mixagem</button>
   <button type="button" className="btn secondary" disabled={!mix||busy||desktop} onClick={download}>Baixar mixagem WAV</button>
   {note&&<p role="status">{note}</p>}
   {desktop&&<p>Download desktop bloqueado pela política atual.</p>}
   <button type="button" className="btn secondary" disabled={busy||!tracks.length} onClick={()=>{invalidate();setTracks([]);setMaster(0);}}>Limpar sessão multitrack</button>
   <p>Mute prevalece sobre solo. Pan mono de potência constante; estéreo usa balanço. Teto global de −1 dBFS (pico de amostra), audição a 25%. Os originais não são alterados.</p>
  </details>
 </fieldset>;
}
