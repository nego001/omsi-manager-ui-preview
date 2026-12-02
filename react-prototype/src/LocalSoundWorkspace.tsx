import {useEffect,useMemo,useRef,useState} from 'react';
import {inspectLocalPcmWav,readLocalPcmSegment,MAX_LOCAL_WAV_BYTES,MAX_LOCAL_DSP_FRAMES,type LocalWavInfo} from './local-pcm-wav.mjs';
import {processDspBlocks,linearDspResponse,type DspStage} from './sound-dsp-core.mjs';
import {localWavDerivativeName,type LocalWavRender} from './local-wav-render.mjs';
import {localWaveform,copyLocalChannel} from './local-waveform.mjs';
import type {LocalEditOperation} from './local-wav-edit.mjs';
import {createLocalEditHistory,currentLocalEdit,appendLocalEdit,moveLocalEditHistory,type LocalEditHistory} from './local-edit-history.mjs';
import {renderLocalWavRack} from './local-wav-rack.mjs';
import LocalVehicleAudioMap from './LocalVehicleAudioMap';
import LocalOpenOmsiDiscovery from './LocalOpenOmsiDiscovery';
import LocalAudioBatchPanel from './LocalAudioBatchPanel';
import LocalTimePitchPanel from './LocalTimePitchPanel';
import LocalNormalizationPanel from './LocalNormalizationPanel';
import LocalAdaptiveEqPanel from './LocalAdaptiveEqPanel';
import LocalAudioRepairPanel from './LocalAudioRepairPanel';
import LocalAudioRestorationPanel from './LocalAudioRestorationPanel';
import LocalAudioLoopPanel from './LocalAudioLoopPanel';
import LocalSpectrumPanel from './LocalSpectrumPanel';
import LocalMultitrack from './LocalMultitrack';
import LocalOmsiProject from './LocalOmsiProject';
import LocalAudioComparison from './LocalAudioComparison';
import LocalSoundAssistant from './LocalSoundAssistant';
import LocalAudioEngineering from './LocalAudioEngineering';
import LocalMemoryGovernance from './LocalMemoryGovernance';
import {createWholeCopyHistory,appendWholeCopy,moveWholeCopy} from './local-whole-copy-history.mjs';
import type {EngineeringPreview} from './local-audio-engineering.mjs';
import SoundDisclosure from './SoundDisclosure';
import {soundDisclosureOpen,setSoundDisclosure,type SoundDisclosure as DisclosureGroup} from './local-sound-disclosure.mjs';
import './sound-adaptive.css';
import type {ComparisonReport} from './local-comparison-workspace.mjs';
import {SoundTaskLauncher,SoundTaskGuide} from './LocalSoundGuides';
import {startSoundTask,currentSoundTaskStep,moveSoundTask,type SoundTaskId,type SoundTaskState} from './local-sound-guides.mjs';
import {loadSoundProfile,saveSoundProfile,createSoundNavigation,changeSoundProfile,changeSoundRoute,activeSoundRoute,soundRoutes,type SoundProfile,type SoundRoute} from './local-sound-experience.mjs';
type Source={name:string;bytes:ArrayBuffer;info:LocalWavInfo};
export default function LocalSoundWorkspace({active=true,dedicated=false}:{active?:boolean;dedicated?:boolean}){
 const [navigation,setNavigation]=useState(()=>createSoundNavigation(loadSoundProfile(()=>window.localStorage)));
 const [preferenceNote,setPreferenceNote]=useState('');
 const [guide,setGuide]=useState<SoundTaskState|null>(null);
 const [disclosures,setDisclosures]=useState<Record<string,boolean>>({});
 const taskHeading=useRef<HTMLHeadingElement|null>(null),focusTask=useRef(false);
 const [assistantComparison,setAssistantComparison]=useState<ComparisonReport|null>(null);
 const mode=activeSoundRoute(navigation),profile=navigation.profile;
 const disclosure=(group:DisclosureGroup)=>({open:soundDisclosureOpen(group,profile,dedicated,disclosures),onChange:(open:boolean)=>{if(!open)stop();setDisclosures(old=>setSoundDisclosure(old,group,profile,dedicated,open));}});
 useEffect(()=>{if(focusTask.current&&dedicated&&active){focusTask.current=false;taskHeading.current?.focus();}},[mode,profile,guide,dedicated,active]);
 const comparisonDetails=useRef<HTMLDetailsElement|null>(null),toolsDetails=useRef<HTMLDetailsElement|null>(null);
 useEffect(()=>{if(dedicated&&mode!=='all'&&mode!=='home'){if(mode==='comparison'&&comparisonDetails.current)comparisonDetails.current.open=true;else if(toolsDetails.current)toolsDetails.current.open=true;}},[dedicated,mode,profile]);
 const [source,setSource]=useState<Source|null>(null),[gain,setGain]=useState(0),[start,setStart]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false),[playing,setPlaying]=useState('');
 const [hp,setHp]=useState(false),[lp,setLp]=useState(false),[eq,setEq]=useState(false),[comp,setComp]=useState(false);
 const [hpHz,setHpHz]=useState(80),[lpHz,setLpHz]=useState(3000),[eqHz,setEqHz]=useState(1000),[eqDb,setEqDb]=useState(0),[q,setQ]=useState(1),[threshold,setThreshold]=useState(-18),[ratio,setRatio]=useState(4),[attack,setAttack]=useState(5),[release,setRelease]=useState(80),[ceiling,setCeiling]=useState(-1);
 const maxHz=Math.min(20000,Math.floor((source?.info.rate??48000)*.45));
 const chain=useMemo(()=>{const c:DspStage[]=[{type:'gain',db:gain}];if(hp)c.push({type:'highpass',hz:Math.min(hpHz,maxHz),q:.707});if(eq)c.push({type:'peaking',hz:Math.min(eqHz,maxHz),q,db:eqDb});if(lp)c.push({type:'lowpass',hz:Math.min(lpHz,maxHz),q:.707});if(comp)c.push({type:'compressor',thresholdDb:threshold,ratio,attackMs:attack,releaseMs:release});return c;},[gain,hp,hpHz,eq,eqHz,q,eqDb,lp,lpHz,comp,threshold,ratio,attack,release,maxHz]);
 const response=useMemo(()=>source?linearDspResponse(chain,source.info.rate):[],[chain,source]);
 const [end,setEnd]=useState(1),[zoom,setZoom]=useState(1),[cursor,setCursor]=useState(0),[paused,setPaused]=useState(false);
 const timing=useRef<{at:number;first:number;end:number;rate:number}|null>(null);
 const resumeMode=useRef<'original'|'segment'|'whole'|'edit'>('original');
 const waveform=useMemo(()=>{if(!source)return null;const span=Math.max(1,Math.ceil(source.info.frames/zoom)),first=Math.min(start,source.info.frames-span);return localWaveform(source.bytes,first,first+span);},[source,start,zoom]);
 const [operation,setOperation]=useState<LocalEditOperation>('trim'),[history,setHistory]=useState<LocalEditHistory|null>(null),[editNote,setEditNote]=useState('');
 const edit=history?currentLocalEdit(history):null;
 const [editFirst,setEditFirst]=useState(0),[editEnd,setEditEnd]=useState(1);
 const editWave=useMemo(()=>edit?localWaveform(edit.bytes,0,edit.info.frames,256):null,[edit]);
 const [result,setResult]=useState<ReturnType<typeof processDspBlocks>|null>(null);
 const [copyHistory,setCopyHistory]=useState(()=>createWholeCopyHistory()),[exportNote,setExportNote]=useState('');
 const whole=copyHistory.entries[copyHistory.index].render;
 function setWhole(render:LocalWavRender|null){setCopyHistory(createWholeCopyHistory(render));}
 const desktop=Boolean(window.omsiPreview)||/Electron\//i.test(navigator.userAgent);
 const epoch=useRef(0),audio=useRef<AudioContext|null>(null),node=useRef<AudioBufferSourceNode|null>(null),playEpoch=useRef(0),monitor=useRef<GainNode|null>(null);
 const mixStop=useRef<()=>void>(()=>{}),omsiStop=useRef<()=>void>(()=>{}),loopStop=useRef<()=>void>(()=>{}),restorationStop=useRef<()=>void>(()=>{}),repairStop=useRef<()=>void>(()=>{}),adaptiveEqStop=useRef<()=>void>(()=>{}),normalizationStop=useRef<()=>void>(()=>{}),timePitchStop=useRef<()=>void>(()=>{}),batchStop=useRef<()=>void>(()=>{});
 function stop(){mixStop.current();omsiStop.current();loopStop.current();restorationStop.current();repairStop.current();adaptiveEqStop.current();normalizationStop.current();timePitchStop.current();batchStop.current();timing.current=null;setPaused(false);playEpoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}monitor.current?.disconnect();monitor.current=null;setPlaying('');}
 useEffect(()=>()=>{epoch.current++;playEpoch.current++;const n=node.current;node.current=null;if(n){n.onended=null;try{n.stop();}catch{}n.disconnect();}monitor.current?.disconnect();monitor.current=null;if(audio.current){void audio.current.close().catch(()=>{});audio.current=null;}},[]);
 useEffect(()=>{if(!active)stop();},[active]);
 function changeMode(next:SoundRoute){if(next===mode&&!guide)return;focusTask.current=true;stop();setGuide(null);setNavigation(old=>changeSoundRoute(old,next));}
 function openTask(id:SoundTaskId){const next=startSoundTask(id),step=currentSoundTaskStep(next);if(profile!=='simple'||!next||!step)return;focusTask.current=true;stop();setGuide(next);setNavigation(old=>changeSoundRoute(old,step.route));}
 function moveGuide(direction:-1|1){if(!guide||profile!=='simple')return;const next=moveSoundTask(guide,direction),step=currentSoundTaskStep(next);if(next===guide||!step)return;focusTask.current=true;if(step.route!==mode)stop();setGuide(next);setNavigation(old=>changeSoundRoute(old,step.route));}
 function selectProfile(next:SoundProfile){if(next===profile)return;stop();setNavigation(old=>changeSoundProfile(old,next));setPreferenceNote(saveSoundProfile(()=>window.localStorage,next)?'Preferência de interface salva neste dispositivo.':'Preferência disponível nesta sessão; armazenamento local indisponível.');}
 const editorVisible=!dedicated||mode==='all'||mode==='editor',mixVisible=!dedicated||mode==='all'||mode==='mix',omsiVisible=!dedicated||mode==='all'||mode==='omsi',batchVisible=!dedicated||mode==='all'||mode==='batch';
 async function select(file:File|undefined){
  const token=++epoch.current;stop();setSource(null);setResult(null);setWhole(null);setHistory(null);setEditFirst(0);setEditEnd(1);setEditNote('');setOperation('trim');setExportNote('');setError('');setStart(0);setEnd(1);setZoom(1);setCursor(0);setGain(0);setHp(false);setLp(false);setEq(false);setComp(false);setHpHz(80);setLpHz(3000);setEqHz(1000);setEqDb(0);setQ(1);setThreshold(-18);setRatio(4);setAttack(5);setRelease(80);setCeiling(-1);setBusy(false);
  if(!file)return;
  if(file.size>MAX_LOCAL_WAV_BYTES||!file.name.toLowerCase().endsWith('.wav')){setError('Selecione WAV PCM16 de até 32 MiB.');return;}
  setBusy(true);
  try{const bytes=await file.arrayBuffer(),info=inspectLocalPcmWav(bytes);if(token===epoch.current){setSource({name:file.name,bytes,info});setHistory(createLocalEditHistory(bytes));setEnd(Math.min(info.frames,MAX_LOCAL_DSP_FRAMES));}}
  catch{if(token===epoch.current)setError('WAV inválido ou formato ainda não suportado.');}
  finally{if(token===epoch.current)setBusy(false);}
 }
 function segment(){if(!source)throw Error('no source');return readLocalPcmSegment(source.bytes,start,Math.min(MAX_LOCAL_DSP_FRAMES,end-start));}
 function process(){stop();setResult(null);setError('');try{setResult(processDspBlocks({...segment(),chain,ceilingDb:ceiling,blockFrames:1024}));}catch{setError('Não foi possível processar o trecho.');}}
 useEffect(()=>{
  if(!playing)return;
  let id=0;const tick=()=>{const t=timing.current,ctx=audio.current;if(!t||!ctx)return;setCursor(Math.min(t.end,t.first+Math.floor(Math.max(0,ctx.currentTime-t.at)*t.rate)));id=requestAnimationFrame(tick);};
  id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id);
 },[playing]);
 function pause(){
  const t=timing.current,ctx=audio.current;if(!t||!ctx)return;
  const p=Math.min(t.end,t.first+Math.floor(Math.max(0,ctx.currentTime-t.at)*t.rate));
  stop();setCursor(p);setPaused(p<t.end);
 }
 async function listen(mode:'original'|'segment'|'whole'|'edit',from=mode==='edit'?0:start){
  stop();setError('');const token=playEpoch.current;
  try{
   if(!source)return;
   const last=mode==='edit'?(edit?.info.frames??0):mode==='segment'?Math.min(end,start+MAX_LOCAL_DSP_FRAMES):end;
   if(from<(mode==='edit'?0:start)||from>=last)return;
   const samples=mode==='segment'?result?.outputSamples:null;
   const bytes=mode==='edit'?edit?.bytes:mode==='whole'?whole?.bytes:source.bytes;
   if(mode==='segment'&&!samples||!bytes)return;
   const ctx=audio.current??new AudioContext();audio.current=ctx;
   await ctx.resume();if(token!==playEpoch.current)return;
   const {channels,rate}=source.info,buffer=ctx.createBuffer(channels,last-from,rate);
   for(let c=0;c<channels;c++){const channel=buffer.getChannelData(c);if(samples){for(let i=0;i<channel.length;i++)channel[i]=samples[(from-start+i)*channels+c]/32768;}else copyLocalChannel(bytes,c,from,last,channel);}
   const n=ctx.createBufferSource(),level=ctx.createGain();level.gain.value=.25;n.buffer=buffer;n.connect(level);level.connect(ctx.destination);node.current=n;monitor.current=level;
   resumeMode.current=mode;setCursor(from);
   n.onended=()=>{n.disconnect();level.disconnect();if(node.current===n){node.current=null;monitor.current=null;timing.current=null;setCursor(last);setPlaying('');setPaused(false);}};
   timing.current={at:ctx.currentTime,first:from,end:last,rate};
   n.start();setPlaying(mode==='original'?'Original':mode==='segment'?'Processado':mode==='edit'?'Edição independente':'Cópia integral');
  }catch{if(token===playEpoch.current){stop();setError('Reprodução local indisponível.');}}
 }
 async function listenEngineering(load:()=>Promise<EngineeringPreview>){
  stop();setError('');const token=playEpoch.current;
  try{
   const ctx=audio.current??new AudioContext();audio.current=ctx;
   await ctx.resume();if(token!==playEpoch.current)return;
   const clip=await load();if(token!==playEpoch.current)return;
   const buffer=ctx.createBuffer(clip.channels.length,clip.frames,clip.rate);
   for(let c=0;c<clip.channels.length;c++)buffer.getChannelData(c).set(clip.channels[c]);
   const n=ctx.createBufferSource(),level=ctx.createGain();level.gain.value=clip.monitorGain;n.buffer=buffer;n.connect(level);level.connect(ctx.destination);node.current=n;monitor.current=level;
   n.onended=()=>{n.disconnect();level.disconnect();if(node.current===n){node.current=null;monitor.current=null;setPlaying('');}};
   n.start();setPlaying(clip.side==='original'?'Proposta A/B — original':'Proposta A/B — candidata');
  }catch{if(token===playEpoch.current){stop();setError('Audição A/B indisponível ou proposta desatualizada.');}}
 }
 function invalidateRack(){stop();setResult(null);setWhole(null);setExportNote('');}
 function renderWhole(){stop();setWhole(null);setExportNote('');setError('');try{if(!source)return;setWhole(renderLocalWavRack(source.bytes,chain,ceiling));}catch{setError('Não foi possível processar o WAV completo.');}}
 function downloadWhole(){if(!whole||!source||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([whole.bytes],{type:'audio/wav'}));const link=document.createElement('a');link.href=url;link.download=localWavDerivativeName(source.name);document.body.appendChild(link);try{link.click();}finally{link.remove();}const release=url;window.setTimeout(()=>URL.revokeObjectURL(release),10000);setExportNote('Download solicitado ao navegador. Verifique o destino antes de utilizar o arquivo.');}catch{if(url)URL.revokeObjectURL(url);setError('Não foi possível solicitar o download.');}}
 function installHistory(next:LocalEditHistory){setHistory(next);const active=currentLocalEdit(next);setEditFirst(0);setEditEnd(active?.info.frames??1);resumeMode.current='original';setCursor(start);setEditNote('');}
 function createEdit(){stop();setError('');try{if(!history)return;installHistory(appendLocalEdit(history,operation,edit?editFirst:start,edit?editEnd:end));}catch{setError('Edição recusada: seleção inválida, áudio vazio ou limite do histórico (16 operações / 64 MiB). Histórico preservado.');}}
 function moveHistory(direction:-1|1){stop();setError('');try{if(history)installHistory(moveLocalEditHistory(history,direction));}catch{setError('Não foi possível alterar o histórico.');}}
 function discardHistory(){stop();if(source)installHistory(createLocalEditHistory(source.bytes));setError('');}
 function downloadEdit(){if(!edit||!source||desktop)return;let url:string|undefined;try{url=URL.createObjectURL(new Blob([edit.bytes],{type:'audio/wav'}));const link=document.createElement('a');link.href=url;link.download=localWavDerivativeName(source.name).replace('-processado.wav','-editado.wav');document.body.appendChild(link);try{link.click();}finally{link.remove();}const release=url;window.setTimeout(()=>URL.revokeObjectURL(release),10000);setEditNote('Download da edição solicitado ao navegador.');}catch{if(url)URL.revokeObjectURL(url);setError('Não foi possível solicitar o download da edição.');}}
 function clear(){void select(undefined);}
 return <section aria-label="Sound Studio — arquivos locais" className="premium-panel sound-adaptive" data-game-access="false" data-sound-profile={dedicated?profile:"library"}>
  <h2>Negresco Sound Studio Pro · Áudio local</h2>
  <p>Abra um WAV escolhido por você. Processamento e reprodução no dispositivo; sem acesso à pasta do jogo, sem envio e sem gravação do original.</p>
  {dedicated&&<><div className="sound-workspace-summary" aria-label="Resumo da sessão sonora"><div><small>Arquivo ativo</small><strong>{source?.name??'Nenhum WAV aberto'}</strong></div><div><small>Histórico</small><strong>{history?.index??0} operações</strong></div><div><small>Cópia integral</small><strong>{whole?'Preparada':'Não gerada'}</strong></div><div><small>Ambiente</small><strong>{desktop?'Desktop · exportação bloqueada':'Navegador · exportação disponível'}</strong></div></div><fieldset className="sound-profile-selector" aria-label="Modo de experiência Sound Studio"><legend>Como você prefere trabalhar?</legend><div className="sound-profile-grid">{([{id:'simple',name:'Simplificado',description:'Comece com as tarefas essenciais.'},{id:'professional',name:'Profissional',description:'Editor, mixagem e efeitos completos.'},{id:'engineering',name:'Engenharia',description:'Configuração, diagnóstico e análise técnica.'}] as const).map(item=><label key={item.id} className="sound-profile-option" data-selected={profile===item.id}><input type="radio" name="negresco-sound-profile" value={item.id} checked={profile===item.id} onChange={()=>selectProfile(item.id)}/><span><strong>{item.name}</strong><br/><small>{item.description}</small></span></label>)}</div><p>Os modos usam os mesmos arquivos e ferramentas. Não alteram permissões nem salvam o projeto em disco.</p>{preferenceNote&&<p role="status">{preferenceNote}</p>}</fieldset><nav className="sound-workspace-nav" aria-label="Ferramentas Sound Studio">{soundRoutes(profile).map(item=><button key={item.id} type="button" className="btn secondary" aria-pressed={mode===item.id} onClick={()=>changeMode(item.id)}>{item.label}</button>)}</nav><p>A sessão permanece em memória durante a navegação. Ao sair da área sonora, a reprodução é interrompida. Fechar ou recarregar o aplicativo descarta a sessão.</p></>}
  {dedicated&&<h2 ref={taskHeading} tabIndex={-1} className="sound-route-heading">{mode==='home'?'Escolha uma tarefa':soundRoutes(profile).find(r=>r.id===mode)?.label??'Ferramentas'}</h2>}
  {dedicated&&<LocalSoundAssistant context={{route:mode,guide:profile==='simple'?guide:null,desktop,wavLoaded:Boolean(source),comparison:mode==='comparison'?assistantComparison:null}}/>}
  {dedicated&&active&&<LocalMemoryGovernance/>}
  {dedicated&&active&&editorVisible&&source&&<LocalAudioEngineering key={epoch.current} bytes={source.bytes} onApprove={(render,goal,decision)=>{stop();setCopyHistory(old=>appendWholeCopy(old,render,goal,decision));setExportNote('');setError('');}} onAudition={load=>void listenEngineering(load)} onStop={stop} history={copyHistory} onMove={direction=>{stop();setCopyHistory(old=>moveWholeCopy(old,direction));setExportNote('');setError('');}}/>}
  {dedicated&&profile==='simple'&&mode==='home'&&<SoundTaskLauncher onStart={openTask}/>}
  {dedicated&&profile==='simple'&&mode!=='home'&&guide&&<SoundTaskGuide state={guide} onMove={moveGuide} onBack={()=>changeMode('home')}/>}
  <div hidden={dedicated&&mode!=='all'&&mode!=='comparison'} style={dedicated&&mode!=='all'&&mode!=='comparison'?{display:'none'}:undefined}><details ref={comparisonDetails}><summary>Diagnóstico e comparação sonora</summary><LocalAudioComparison onReportChange={setAssistantComparison}/></details></div>
  <details ref={toolsDetails} hidden={dedicated&&(mode==='comparison'||mode==='home')} style={dedicated&&(mode==='comparison'||mode==='home')?{display:'none'}:undefined}><summary>Trabalhar com áudio real</summary>
   <div hidden={!editorVisible} style={!editorVisible?{display:'none'}:undefined}>
   <label>Selecionar arquivo WAV <input aria-label="Selecionar arquivo WAV" type="file" accept=".wav,audio/wav,audio/x-wav" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void select(file);}}/></label>
   {busy&&<p role="status">Lendo arquivo selecionado…</p>}
   {error&&<p role="alert">{error}</p>}
   {source&&<>
    <p data-testid="local-wav-info">{source.name} · {source.info.rate} Hz · {source.info.channels} canal(is) · {source.info.frames} quadros</p>
    <p>Duração: {source.info.durationSeconds.toFixed(3)} s. Prévia de até {MAX_LOCAL_DSP_FRAMES} quadros.</p>
    {waveform&&<svg role="img" aria-label="Forma de onda do WAV local" viewBox={`0 0 640 ${waveform.channels.length*90}`} width="100%" style={{background:'#101827',borderRadius:8}}>
     <rect x={Math.max(0,(start-waveform.first)/(waveform.end-waveform.first)*640)} width={Math.max(0,(Math.min(end,waveform.end)-Math.max(start,waveform.first))/(waveform.end-waveform.first)*640)} height={waveform.channels.length*90} fill="#2563eb" opacity=".22"/>
     {waveform.channels.map((bins,c)=><g key={c}><line x1="0" x2="640" y1={45+c*90} y2={45+c*90} stroke="#64748b"/>
      {bins.map((b,i)=><line key={i} x1={(i+.5)*640/bins.length} x2={(i+.5)*640/bins.length} y1={45+c*90-b.max/32768*40} y2={45+c*90-b.min/32768*40} stroke="#38bdf8" strokeWidth={Math.max(1,640/bins.length*.8)}/>)}</g>)}
     {resumeMode.current!=='edit'&&cursor>=waveform.first&&cursor<=waveform.end&&<line x1={(cursor-waveform.first)/(waveform.end-waveform.first)*640} x2={(cursor-waveform.first)/(waveform.end-waveform.first)*640} y1="0" y2={waveform.channels.length*90} stroke="#fbbf24" strokeWidth="2"/>}
    </svg>}
    <label>Zoom da forma de onda <select aria-label="Zoom do WAV local" value={zoom} onChange={e=>setZoom(Number(e.target.value))}>{[1,2,4,8,16].map(z=><option key={z} value={z}>{z}×</option>)}</select></label>
    <p data-testid="local-selection">{start}–{end} quadros · {((end-start)/source.info.rate).toFixed(3)} s</p>
    <p>Cursor: {(cursor/source.info.rate).toFixed(3)} s</p>
    <label>Início do trecho: {(start/source.info.rate).toFixed(3)} s<input type="range" aria-label="Início do trecho WAV" min={0} max={Math.max(0,source.info.frames-1)} step={1} value={start} onChange={e=>{stop();const next=Number(e.target.value);setStart(next);setEnd(old=>Math.max(old,next+1));setCursor(next);setResult(null);}}/></label>
    <label>Fim do trecho: {(end/source.info.rate).toFixed(3)} s<input type="range" aria-label="Fim do trecho WAV" min={start+1} max={source.info.frames} step={1} value={end} onChange={e=>{stop();setEnd(Number(e.target.value));setCursor(start);setResult(null);}}/></label>
    <button type="button" className="btn secondary" onClick={()=>{stop();setStart(0);setEnd(source.info.frames);setCursor(0);setResult(null);}}>Selecionar WAV inteiro</button>
    <p>Processamento de prévia limitado aos primeiros {MAX_LOCAL_DSP_FRAMES} quadros da seleção; audição original pode usar a seleção inteira.</p>
    <label>Ganho local {gain} dB<input type="range" aria-label="Ganho do WAV local" min={-24} max={12} step={1} value={gain} onChange={e=>{stop();setGain(Number(e.target.value));setResult(null);setWhole(null);setExportNote('');}}/></label>
    <SoundDisclosure title="Efeitos avançados" description="Equalização, filtros e compressor." {...disclosure('rack')}><fieldset><legend>Rack de efeitos profissional</legend>
     <p>Ordem fixa: ganho → passa-altas → EQ paramétrico → passa-baixas → compressor → teto de pico global.</p>
     <label><input type="checkbox" checked={hp} onChange={e=>{invalidateRack();setHp(e.target.checked);}}/>Ativar passa-altas</label>
     <label>Passa-altas {Math.min(hpHz,maxHz)} Hz<input type="range" aria-label="Frequência passa-altas local" min={20} max={maxHz} value={Math.min(hpHz,maxHz)} onChange={e=>{invalidateRack();setHpHz(Number(e.target.value));}} disabled={!hp}/></label>
     <label><input type="checkbox" checked={eq} onChange={e=>{invalidateRack();setEq(e.target.checked);}}/>Ativar EQ paramétrico</label>
     <label>Frequência EQ {Math.min(eqHz,maxHz)} Hz<input type="range" aria-label="Frequência EQ local" min={20} max={maxHz} value={Math.min(eqHz,maxHz)} onChange={e=>{invalidateRack();setEqHz(Number(e.target.value));}} disabled={!eq}/></label>
     <label>Ganho EQ {eqDb} dB<input type="range" aria-label="Ganho EQ local" min={-18} max={18} value={eqDb} onChange={e=>{invalidateRack();setEqDb(Number(e.target.value));}} disabled={!eq}/></label>
     <label>Q {q}<input type="range" aria-label="Q EQ local" min={.2} max={8} step={.1} value={q} onChange={e=>{invalidateRack();setQ(Number(e.target.value));}} disabled={!eq}/></label>
     <label><input type="checkbox" checked={lp} onChange={e=>{invalidateRack();setLp(e.target.checked);}}/>Ativar passa-baixas</label>
     <label>Passa-baixas {Math.min(lpHz,maxHz)} Hz<input type="range" aria-label="Frequência passa-baixas local" min={20} max={maxHz} value={Math.min(lpHz,maxHz)} onChange={e=>{invalidateRack();setLpHz(Number(e.target.value));}} disabled={!lp}/></label>
     <label><input type="checkbox" checked={comp} onChange={e=>{invalidateRack();setComp(e.target.checked);}}/>Ativar compressor</label>
     <label>Threshold {threshold} dB<input type="range" aria-label="Threshold compressor local" min={-60} max={0} value={threshold} onChange={e=>{invalidateRack();setThreshold(Number(e.target.value));}} disabled={!comp}/></label>
     <label>Ratio {ratio}:1<input type="range" aria-label="Ratio compressor local" min={1} max={20} value={ratio} onChange={e=>{invalidateRack();setRatio(Number(e.target.value));}} disabled={!comp}/></label>
     <label>Attack {attack} ms<input type="range" aria-label="Attack compressor local" min={.1} max={200} step={.1} value={attack} onChange={e=>{invalidateRack();setAttack(Number(e.target.value));}} disabled={!comp}/></label>
     <label>Release {release} ms<input type="range" aria-label="Release compressor local" min={5} max={2000} value={release} onChange={e=>{invalidateRack();setRelease(Number(e.target.value));}} disabled={!comp}/></label>
     <label>Teto de pico {ceiling} dBFS<input type="range" aria-label="Teto de pico local" min={-24} max={0} value={ceiling} onChange={e=>{invalidateRack();setCeiling(Number(e.target.value));}}/></label>
     <svg role="img" aria-label="Resposta linear dos efeitos locais" viewBox="0 0 640 160" width="100%" style={{background:'#101827',borderRadius:8}}>
      <line x1="0" x2="640" y1="80" y2="80" stroke="#64748b"/><polyline points={response.map((p,i)=>`${i*5},${80-Math.max(-24,Math.min(24,p.db))*3}`).join(' ')} fill="none" stroke="#38bdf8" strokeWidth="2"/>
     </svg><p>Resposta linear em escala logarítmica, limitada visualmente a ±24 dB; não inclui compressor nem proteção de pico.</p>
    </fieldset></SoundDisclosure>
    <button type="button" className="btn secondary" onClick={process}>Processar trecho WAV</button>
    {result&&<p data-testid="local-wav-result">Pico processado: {result.outputMetrics.peak.toFixed(4)} · RMS: {result.outputMetrics.rms.toFixed(4)}</p>}
    <button type="button" className="btn secondary" onClick={()=>void listen('original')}>Ouvir original</button>
    <button type="button" className="btn secondary" disabled={!result} onClick={()=>void listen('segment')}>Ouvir processado</button>
    <button type="button" className="btn secondary" disabled={!whole} onClick={()=>void listen('whole')}>Ouvir cópia integral</button>
    <button type="button" className="btn secondary" disabled={!playing} onClick={pause}>Pausar reprodução</button>
    <button type="button" className="btn secondary" disabled={!paused} onClick={()=>void listen(resumeMode.current,cursor)}>Continuar reprodução</button>
    <button type="button" className="btn secondary" disabled={!playing&&!paused} onClick={()=>{stop();setCursor(start);}}>Parar reprodução</button>
    {playing&&<p role="status">Reproduzindo: {playing} · volume de audição 25%</p>}
    <SoundDisclosure title="Preparar cópia processada" description="Aplique os efeitos ao arquivo inteiro e revise a cópia." {...disclosure('whole')}><fieldset><legend>Processamento completo e cópia WAV</legend>
     <p>Aplica o rack inteiro a todos os quadros, com teto global configurado. A cópia mantém PCM16, canais e frequência; metadados adicionais e marcadores não são preservados.</p>
     <button type="button" className="btn secondary" onClick={renderWhole}>Processar WAV completo</button>
     {whole&&<p data-testid="local-whole-result">{whole.frames} quadros · {whole.bytes.byteLength} bytes · Pico {whole.peak.toFixed(4)}</p>}
     <button type="button" className="btn secondary" disabled={!whole||desktop} onClick={downloadWhole}>Baixar cópia WAV</button>
     {desktop&&<p>Download desativado no aplicativo desktop pela política de segurança. A cópia pode ser preparada, mas não salva nesta versão.</p>}
     {exportNote&&<p role="status">{exportNote}</p>}
    </fieldset></SoundDisclosure>
    <SoundDisclosure title="Loops e emendas" description="Investigue repetições e transições do áudio." {...disclosure('loop')}><LocalAudioLoopPanel key={epoch.current+':'+start+':'+end} name={source.name} bytes={source.bytes} info={source.info} first={start} end={end} desktop={desktop} beforeListen={stop} stopRef={loopStop}/></SoundDisclosure>
    <SoundDisclosure title="Melhorar qualidade do áudio" description="Restauração, reparo, equalização, normalização e tempo/pitch." {...disclosure('repair')}><LocalAudioRestorationPanel key={epoch.current} name={source.name} bytes={source.bytes} info={source.info} first={start} end={end} desktop={desktop} beforeListen={stop} stopRef={restorationStop}/>
    <LocalAudioRepairPanel key={epoch.current+':'+start+':'+end} name={source.name} bytes={source.bytes} info={source.info} first={start} end={end} desktop={desktop} beforeListen={stop} stopRef={repairStop}/>
    <LocalAdaptiveEqPanel key={epoch.current+':'+start+':'+end} name={source.name} bytes={source.bytes} info={source.info} first={start} end={end} desktop={desktop} beforeListen={stop} stopRef={adaptiveEqStop}/>
    <LocalNormalizationPanel key={epoch.current+':'+start+':'+end} name={source.name} bytes={source.bytes} info={source.info} first={start} end={end} desktop={desktop} beforeListen={stop} stopRef={normalizationStop}/>
    <LocalTimePitchPanel key={epoch.current+':'+start+':'+end} name={source.name} bytes={source.bytes} info={source.info} first={start} end={end} desktop={desktop} beforeListen={stop} stopRef={timePitchStop}/></SoundDisclosure>
    <SoundDisclosure title="Análise de frequências" description="Examine o espectro do trecho selecionado." {...disclosure('spectrum')}><LocalSpectrumPanel key={source.name+":"+epoch.current} bytes={source.bytes} processed={whole?.bytes??null} info={source.info} start={start} end={end} cursor={cursor} playing={playing}/></SoundDisclosure>
    <fieldset><legend>Edição de áudio não destrutiva</legend>
     <p>A primeira operação usa a seleção do original. As seguintes usam a seleção da cópia ativa. Histórico em memória: até 16 operações e 64 MiB de cópias; o original permanece intacto.</p>
     <label>Operação de edição <select aria-label="Operação de edição WAV" value={operation} onChange={e=>setOperation(e.target.value as LocalEditOperation)}>
      <option value="trim">Manter somente a seleção</option><option value="delete">Remover seleção</option><option value="silence">Silenciar seleção</option><option value="reverse">Reverter no tempo</option><option value="fade-in">Fade-in linear</option><option value="fade-out">Fade-out linear</option><option value="invert">Inverter polaridade</option>
     </select></label>
     {edit&&<><label>Início da seleção da edição<input type="range" aria-label="Início da edição WAV" min={0} max={edit.info.frames-1} step={1} value={editFirst} onChange={e=>{stop();const n=Number(e.target.value);setEditFirst(n);setEditEnd(old=>Math.max(old,n+1));}}/></label>
      <label>Fim da seleção da edição<input type="range" aria-label="Fim da edição WAV" min={editFirst+1} max={edit.info.frames} step={1} value={editEnd} onChange={e=>{stop();setEditEnd(Number(e.target.value));}}/></label><p>Seleção da edição: {editFirst}–{editEnd} quadros.</p></>}
     <button type="button" className="btn secondary" onClick={createEdit}>Gerar edição WAV</button>
     {history&&<><p data-testid="local-edit-history">{history.index}/{history.entries.length} operações · {(history.retainedBytes/1048576).toFixed(2)} MiB de histórico</p>
     <button type="button" className="btn secondary" disabled={history.index===0} onClick={()=>moveHistory(-1)}>Desfazer edição</button>
     <button type="button" className="btn secondary" disabled={history.index===history.entries.length} onClick={()=>moveHistory(1)}>Refazer edição</button>
     <ol>{history.entries.map((item,i)=><li key={i} aria-current={history.index===i+1?'step':undefined}>{item.operation} · {item.first}–{item.end} · {item.info.frames} quadros{i>=history.index?' (refazer)':''}</li>)}</ol></>}
     {edit&&<p data-testid="local-edit-result">{edit.info.frames} quadros · {edit.info.durationSeconds.toFixed(3)} s · {edit.operation} · origem {edit.first}–{edit.end}</p>}
     {editWave&&<svg role="img" aria-label="Forma de onda da edição WAV" viewBox={`0 0 640 ${editWave.channels.length*90}`} width="100%" style={{background:'#101827',borderRadius:8}}>
      {editWave.channels.map((bins,c)=><g key={c}><line x1="0" x2="640" y1={45+c*90} y2={45+c*90} stroke="#64748b"/>{bins.map((b,i)=><line key={i} x1={(i+.5)*640/bins.length} x2={(i+.5)*640/bins.length} y1={45+c*90-b.max/32768*40} y2={45+c*90-b.min/32768*40} stroke="#34d399" strokeWidth={Math.max(1,640/bins.length*.8)}/>)}</g>)}
     </svg>}
     <button type="button" className="btn secondary" disabled={!edit} onClick={()=>void listen('edit')}>Ouvir edição WAV</button>
     <button type="button" className="btn secondary" disabled={!edit||desktop} onClick={downloadEdit}>Baixar edição WAV</button>
     <button type="button" className="btn secondary" disabled={!history?.entries.length} onClick={discardHistory}>Descartar edição</button>
     {editNote&&<p role="status">{editNote}</p>}
     <p>Metadados auxiliares não são preservados. O arquivo original continua intacto.</p>
    </fieldset>
    <button type="button" className="btn secondary" onClick={clear}>Fechar arquivo WAV</button>
   </>}
   </div>
   <div hidden={!mixVisible} style={!mixVisible?{display:'none'}:undefined}><LocalMultitrack desktop={desktop} beforeListen={stop} stopRef={mixStop}/></div>
   <div hidden={!batchVisible} style={!batchVisible?{display:'none'}:undefined}><LocalAudioBatchPanel desktop={desktop} beforeProcess={stop} stopRef={batchStop}/></div>
   <div hidden={!omsiVisible} style={!omsiVisible?{display:'none'}:undefined}><SoundDisclosure title="Ferramentas de engenharia do veículo" description="Descoberta de runtime e mapa de dependências; não inicia o simulador." {...disclosure('runtime')}><LocalOpenOmsiDiscovery/><LocalVehicleAudioMap/></SoundDisclosure><LocalOmsiProject beforeListen={stop} stopRef={omsiStop}/></div>
   <button type="button" className="btn secondary" disabled>Salvar no jogo (bloqueado)</button>
   <p>PCM16 RIFF/WAVE mono ou estéreo, 8–96 kHz, até 32 MiB. Sem MP3, plugins ou gravação direta no jogo. Download da cópia disponível apenas no navegador.</p>
  </details>
 </section>;
}
