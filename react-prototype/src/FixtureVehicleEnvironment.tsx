import {useMemo,useState} from 'react';
import {renderFixtureVehicleEnvironment,type VehicleEvent} from './sound-vehicle-environment.mjs';
const rate=8192,frames=8192;
const events:VehicleEvent[]=[{type:'gear',frame:1536,intensity:.8},{type:'air',frame:3072,intensity:1},{type:'door',frame:5632,intensity:.7}];
const labels={gear:'Troca de marcha',air:'Ar comprimido',door:'Porta'};
export default function FixtureVehicleEnvironment(){
 const [open,setOpen]=useState(false),[perspective,setPerspective]=useState<'interior'|'exterior'>('exterior'),[distance,setDistance]=useState(1),[bearing,setBearing]=useState(0),[enabled,setEnabled]=useState({gear:true,air:true,door:true});
 const result=useMemo(()=>open?renderFixtureVehicleEnvironment({scope:'synthetic-fixture',rate,frames,points:[{frame:0,rpm:1100,load:.4},{frame:frames-1,rpm:1700,load:.8}],events:events.filter(e=>enabled[e.type]),perspective,distance,bearing}):null,[open,perspective,distance,bearing,enabled]);
 return <section aria-label="Ambiente sonoro de veículo fictício" data-operations-enabled="false">
  <h3>Vehicle Sound Environment · Eventos e perspectiva</h3>
  <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Simular ambiente e eventos do veículo</summary>
   <p>Eventos de teste sintetizados, não gravações. A troca de marcha é apenas um evento sonoro, sem simulação física de câmbio ou alteração da trajetória RPM.</p>
   <label>Perspectiva sonora <select value={perspective} onChange={e=>setPerspective(e.target.value as typeof perspective)}><option value="exterior">Exterior</option><option value="interior">Interior</option></select></label>
   <label>Distância {distance} m<input type="range" aria-label="Distância do ouvinte" min={1} max={50} value={distance} disabled={perspective==='interior'} onChange={e=>setDistance(Number(e.target.value))}/></label>
   <label>Panorama {bearing.toFixed(1)}<input type="range" aria-label="Posição do ouvinte" min={-1} max={1} step={.1} value={bearing} disabled={perspective==='interior'} onChange={e=>setBearing(Number(e.target.value))}/></label>
   {events.map(e=><label key={e.type}><input type="checkbox" checked={enabled[e.type]} onChange={v=>setEnabled(old=>({...old,[e.type]:v.target.checked}))}/> {labels[e.type]}</label>)}
   {result&&<>
    <p role="status">{result.events.length} eventos na sessão</p>
    <svg role="img" aria-label="Timeline de eventos do veículo" viewBox="0 0 320 90" width="100%" style={{maxWidth:640}}>
     {result.events.map(e=><g key={e.type}><rect x={e.frame/frames*320} y={events.findIndex(v=>v.type===e.type)*30+3} width={e.frames/frames*320} height="24" rx="3" fill="#2563eb"/><text x={e.frame/frames*320+3} y={events.findIndex(v=>v.type===e.type)*30+18} fontSize="8" fill="white">{labels[e.type]}</text></g>)}
    </svg>
    <p data-testid="vehicle-perspective">{perspective==='interior'?'Interior · filtro 700 Hz · ganho −6 dB':'Exterior · ganho de distância '+result.distanceGain.toFixed(3)+'×'}</p>
    <p data-testid="vehicle-rms">RMS master: {result.outputMetrics.rms.toFixed(5)}</p>
    <svg role="img" aria-label="Envelope estéreo do ambiente" viewBox="0 0 320 100" width="100%" style={{maxWidth:640}}>
     {[0,1].flatMap(c=>Array.from({length:128},(_,i)=>{let lo=0,hi=0;for(let j=0;j<64;j++){const v=result.samples[(i*64+j)*2+c];lo=Math.min(lo,v);hi=Math.max(hi,v);}return <line key={c+':'+i} x1={i*2.5} x2={i*2.5} y1={25+c*50-hi/32768*23} y2={25+c*50-lo/32768*23} stroke={c?'#0d9488':'#2563eb'}/>;}))}
    </svg>
    <p>Atenuação por 1/distância no exterior, pan de potência constante, filtro de cabine ilustrativo. Sem HRTF, Doppler, reverberação ou validação acústica real.</p>
   </>}
   <button type="button" className="btn secondary" onClick={()=>{setPerspective('exterior');setDistance(1);setBearing(0);setEnabled({gear:true,air:true,door:true});}}>Restaurar ambiente fictício</button>
   <button type="button" className="btn secondary" disabled>Exportar ambiente (bloqueado)</button>
  </details>
 </section>;
}
