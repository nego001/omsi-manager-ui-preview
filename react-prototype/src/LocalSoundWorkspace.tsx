import {useEffect,useRef,useState} from 'react';
import {inspectLocalPcmWav,readLocalPcmSegment,MAX_LOCAL_WAV_BYTES,MAX_LOCAL_DSP_FRAMES,type LocalWavInfo} from './local-pcm-wav.mjs';
import {processDspBlocks} from './sound-dsp-core.mjs';
import {renderLocalWavGain,localWavDerivativeName,type LocalWavRender} from './local-wav-render.mjs';
type Source={name:string;bytes:ArrayBuffer;info:LocalWavInfo};
export default function LocalSoundWorkspace(){
 const [source,setSource]=useState<Source|null>(null),[gain,setGain]=useState(0),[start,setStart]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false),[playing,setPlaying]=useState('');
 const [result,setResult]=useState<ReturnType<typeof processDspBlocks>|null>(null);
 const [whole,setWhole]=useState<LocalWavRender|null>(null),[exportNote,setExportNote]=useState('');
 const desktop=Boolean(window.omsiPreview)||/Electron\//i.test(navigator.userAgent);
 const epoch=useRef(0),audio=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),playEpoch=useRef(0),monitor=useRef<GainNode|null>(null);
 function stop(){playEpoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}monitor.current?.disconnect();monitor.current=null;setPlaying('');}
 useEffect(()=>()=>{epoch.current++;playEpoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}monitor.current?.disconnect();monitor.current=null;if(audio.current){void audio.current.close().catch(()=>{});audio.current=null;}},[]);
 async function select(file:File|undefined){
  const token=++epoch.current;stop();setSource(null);setResult(null);setWhole(null);setExportNote('');setError('');setStart(0);setGain(0);setBusy(false);
  if(!file)return;
  if(file.size>MAX_LOCAL_WAV_BYTES||!file.name.toLowerCase().endsWith('.wav')){setError('Selecione WAV PCM16 de até 32 MiB.');return;}
  setBusy(true);
  try{const bytes=await file.arrayBuffer(),info=inspectLocalPcmWav(bytes);if(token===epoch.current)setSource({name:file.name,bytes,info});}
  catch{if(token===epoch.current)setError('WAV inválido ou formato ainda não suportado.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 function segment(){if(!source)throw Error('no source');return readLocalPcmSegment(source.bytes,start,Math.min(MAX_LOCAL_DSP_FRAMES,source.info.frames-start));}
 function process(){stop();setResult(null);setError('');try{setResult(processDspBlocks({...segment(),chain:[{type:'gain',db:gain}],ceilingDb:-1,blockFrames:1024}));}catch{setError('Não foi possível processar o trecho.');}}
 async function listen(derived:boolean){
  stop();setError('');const token=playEpoch.current;
  try{
   const s=segment(),samples=derived?result?.outputSamples:s.samples;if(!samples)return;
   const ctx=audio.current??new AudioContext();audio.current=ctx;
   await ctx.resume();if(token!==playEpoch.current)return;
   const buffer=ctx.createBuffer(s.channels,samples.length/s.channels,s.rate);
   for(let c=0;c<s.channels;c++){const channel=buffer.getChannelData(c);for(let i=0;i<channel.length;i++)channel[i]=samples[i*s.channels+c]/32768;}
   const n=ctx.createBufferSource(),level=ctx.createGain();level.gain.value=.25;n.buffer=buffer;n.connect(level);level.connect(ctx.destination);node.current=n;monitor.current=level;
   n.onended=()=>{n.disconnect();level.disconnect();if(node.current===n){node.current=null;monitor.current=null;setPlaying('');}};
   n.start();setPlaying(derived?'Processado':'Original');
  }catch{if(token===playEpoch.current)setError('Reprodução local indisponível.');}
 }
 function renderWhole(){stop();setWhole(null);setExportNote('');setError('');try{if(!source)return;setWhole(renderLocalWavGain(source.bytes,gain));}catch{setError('Não foi possível processar o WAV completo.');}}
 function downloadWhole(){if(!whole||!source||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([whole.bytes],{type:'audio/wav'}));const link=document.createElement('a');link.href=url;link.download=localWavDerivativeName(source.name);document.body.appendChild(link);try{link.click();}finally{link.remove();}const release=url;window.setTimeout(()=>URL.revokeObjectURL(release),10000);setExportNote('Download solicitado ao navegador. Verifique o destino antes de utilizar o arquivo.');}catch{if(url)URL.revokeObjectURL(url);setError('Não foi possível solicitar o download.');}}
 function clear(){void select(undefined);}
 return <section aria-label="Sound Studio — arquivos locais" className="premium-panel" data-game-access="false">
  <h2>Negresco Sound Studio Pro · Áudio local</h2>
  <p>Abra um WAV escolhido por você. Processamento e reprodução no dispositivo; sem acesso à pasta do jogo, sem envio e sem gravação do original.</p>
  <details><summary>Trabalhar com áudio real</summary>
   <label>Selecionar arquivo WAV <input type="file" accept=".wav,audio/wav,audio/x-wav" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void select(file);}}/></label>
   {busy&&<p role="status">Lendo arquivo selecionado…</p>}
   {error&&<p role="alert">{error}</p>}
   {source&&<>
    <p data-testid="local-wav-info">{source.name} · {source.info.rate} Hz · {source.info.channels} canal(is) · {source.info.frames} quadros</p>
    <p>Duração: {source.info.durationSeconds.toFixed(3)} s. Prévia de até {MAX_LOCAL_DSP_FRAMES} quadros.</p>
    <label>Início do trecho: {(start/source.info.rate).toFixed(3)} s<input type="range" aria-label="Início do trecho WAV" min={0} max={Math.max(0,source.info.frames-1)} step={1} value={start} onChange={e=>{stop();setStart(Number(e.target.value));setResult(null);}}/></label>
    <label>Ganho local {gain} dB<input type="range" aria-label="Ganho do WAV local" min={-24} max={12} step={1} value={gain} onChange={e=>{stop();setGain(Number(e.target.value));setResult(null);setWhole(null);setExportNote('');}}/></label>
    <button type="button" className="btn secondary" onClick={process}>Processar trecho WAV</button>
    {result&&<p data-testid="local-wav-result">Pico processado: {result.outputMetrics.peak.toFixed(4)} · RMS: {result.outputMetrics.rms.toFixed(4)}</p>}
    <button type="button" className="btn secondary" onClick={()=>void listen(false)}>Ouvir original</button>
    <button type="button" className="btn secondary" disabled={!result} onClick={()=>void listen(true)}>Ouvir processado</button>
    <button type="button" className="btn secondary" disabled={!playing} onClick={stop}>Parar reprodução</button>
    {playing&&<p role="status">Reproduzindo: {playing} · volume de audição 25%</p>}
    <fieldset><legend>Processamento completo e cópia WAV</legend>
     <p>Aplica o ganho a todos os quadros com teto global de −1 dBFS. A cópia mantém PCM16, canais e frequência; metadados adicionais e marcadores não são preservados.</p>
     <button type="button" className="btn secondary" onClick={renderWhole}>Processar WAV completo</button>
     {whole&&<p data-testid="local-whole-result">{whole.frames} quadros · {whole.bytes.byteLength} bytes · Pico {whole.peak.toFixed(4)}</p>}
     <button type="button" className="btn secondary" disabled={!whole||desktop} onClick={downloadWhole}>Baixar cópia WAV</button>
     {desktop&&<p>Download desativado no aplicativo desktop pela política de segurança. A cópia pode ser preparada, mas não salva nesta versão.</p>}
     {exportNote&&<p role="status">{exportNote}</p>}
    </fieldset>
    <button type="button" className="btn secondary" onClick={clear}>Fechar arquivo WAV</button>
   </>}
   <button type="button" className="btn secondary" disabled>Salvar no jogo (bloqueado)</button>
   <p>PCM16 RIFF/WAVE mono ou estéreo, 8–96 kHz, até 32 MiB. Sem MP3, plugins ou gravação direta no jogo. Download da cópia disponível apenas no navegador.</p>
  </details>
 </section>;
}
