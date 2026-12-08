import {useEffect,useRef,useState} from 'react';
import {restoreLocalNoise,MAX_RESTORE_FRAMES,MAX_NOISE_PROFILE_FRAMES,type NoiseRestoration} from './local-audio-restoration.mjs';
import {copyLocalChannel} from './local-waveform.mjs';
import {localWavDerivativeName} from './local-wav-render.mjs';
import type {LocalWavInfo} from './local-pcm-wav.mjs';
const db=(x:number)=>x===0?'−∞':(20*Math.log10(x)).toFixed(1);
export default function LocalAudioRestorationPanel({name,bytes,info,first,end,desktop,beforeListen,stopRef}:{name:string;bytes:ArrayBuffer;info:LocalWavInfo;first:number;end:number;desktop:boolean;beforeListen:()=>void;stopRef:{current:()=>void}}){
 const [profile,setProfile]=useState<{first:number;end:number}|null>(null),[strength,setStrength]=useState(1),[result,setResult]=useState<NoiseRestoration|null>(null),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false),[note,setNote]=useState('');
 const epoch=useRef(0),context=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),gain=useRef<GainNode|null>(null);
 function stop(){epoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();gain.current=null;setPlaying(false);setBusy(false);}
 useEffect(()=>{stopRef.current=stop;return()=>{stopRef.current=()=>{};epoch.current++;const n=node.current;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}gain.current?.disconnect();if(context.current)void context.current.close().catch(()=>{});};},[stopRef]);
 useEffect(()=>{stop();setResult(null);setNote('');},[first,end]);
 const ready=Boolean(profile&&(profile.end<=first||end<=profile.first)&&end-first>=1024&&end-first<=MAX_RESTORE_FRAMES);
 const current=result&&result.first===first&&result.end===end&&result.strength===strength&&profile?.first===result.profileFirst&&profile?.end===result.profileEnd?result:null;
 function capture(){stop();setResult(null);setNote('');setProfile({first,end});}
 async function render(){if(!ready||!profile)return;beforeListen();stop();setResult(null);setNote('');const token=epoch.current;setBusy(true);
  try{const r=await restoreLocalNoise(bytes,profile.first,profile.end,first,end,strength,()=>epoch.current===token);if(epoch.current===token)setResult(r);}
  catch{if(epoch.current===token)setNote('Restauração recusada: verifique seleção e perfil.');}
  finally{if(epoch.current===token)setBusy(false);}
 }
 async function listen(restored:boolean){if(restored&&!current)return;beforeListen();stop();const token=epoch.current;setBusy(true);
  try{const ctx=context.current??new AudioContext();context.current=ctx;await ctx.resume();if(token!==epoch.current)return;
   const b=restored?current!.bytes:bytes,a=restored?0:first,z=restored?current!.info.frames:end;
   const buffer=ctx.createBuffer(info.channels,z-a,info.rate);for(let c=0;c<info.channels;c++)copyLocalChannel(b,c,a,z,buffer.getChannelData(c));
   const n=ctx.createBufferSource(),g=ctx.createGain();n.buffer=buffer;g.gain.value=.25;n.connect(g);g.connect(ctx.destination);node.current=n;gain.current=g;
   n.onended=()=>{n.disconnect();g.disconnect();if(node.current===n){node.current=null;gain.current=null;setPlaying(false);}};n.start();n.stop(ctx.currentTime+Math.min(10,buffer.duration));setPlaying(true);
  }catch{if(token===epoch.current){stop();setNote('Audição indisponível.');}}finally{if(token===epoch.current)setBusy(false);}
 }
 function download(){if(!current||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([current.bytes],{type:'audio/wav'}));const a=document.createElement('a');a.href=url;a.download=localWavDerivativeName(name).replace('-processado.wav','-restaurado.wav');document.body.appendChild(a);try{a.click();}finally{a.remove();}const held=url;window.setTimeout(()=>URL.revokeObjectURL(held),10000);setNote('Download solicitado ao navegador.');}catch{if(url)URL.revokeObjectURL(url);setNote('Download indisponível.');}}
 return <fieldset><legend>Restauração espectral WAV</legend>
 <p>Selecione primeiro um trecho que contenha somente o ruído indesejado e capture o perfil. Depois selecione outro trecho para tratar. FFT 1024, sobreposição 50%, processamento independente por canal.</p>
 <button type="button" className="btn secondary" disabled={busy||end-first<1024||end-first>MAX_NOISE_PROFILE_FRAMES} onClick={capture}>Capturar perfil de ruído</button>
 {profile&&<p data-testid="local-noise-profile">{profile.first}–{profile.end} quadros · {((profile.end-profile.first)/info.rate).toFixed(3)} s</p>}
 <label>Intensidade da redução {strength.toFixed(1)}<input aria-label="Intensidade da redução de ruído" type="range" min={0} max={2} step={.1} value={strength} onChange={e=>{stop();setResult(null);setNote('');setStrength(Number(e.target.value));}}/></label>
 {!ready&&<p>Perfil: 1024–32768 quadros. Trecho separado para tratamento: 1024–262144 quadros.</p>}
 <button type="button" className="btn secondary" disabled={!ready||busy} onClick={()=>void render()}>Restaurar trecho WAV</button>
 <button type="button" className="btn secondary" disabled={!busy&&!playing} onClick={stop}>Cancelar ou parar restauração</button>
 {busy&&<p role="status">Processando áudio local…</p>}{current&&<p data-testid="local-restoration-result">{current.info.frames} quadros · RMS {db(current.inputRms)} → {db(current.outputRms)} dBFS · perfil {db(current.profileRms)} dBFS · {current.profileWindows} janelas por canal</p>}
 <button type="button" className="btn secondary" disabled={!ready||busy} onClick={()=>void listen(false)}>Ouvir trecho antes da restauração</button>
 <button type="button" className="btn secondary" disabled={!current||busy} onClick={()=>void listen(true)}>Ouvir trecho restaurado</button>
 <button type="button" className="btn secondary" disabled={!current||desktop||busy} onClick={download}>Baixar trecho restaurado</button>
 {note&&<p role="status">{note}</p>}<p>Redução de RMS não comprova melhoria de qualidade; um perfil com motor ou turbina pode remover som desejado. A cópia contém somente o trecho tratado, sem metadados auxiliares. Original intacto; exportação desktop bloqueada.</p>
 </fieldset>;
}
