import {useRef,useState,useEffect} from 'react';
import {parseOpenOmsiDiscovery,MAX_DISCOVERY_REPORT_BYTES,type DiscoveryReport} from './openomsi-discovery.mjs';
const labels={observed:'Observado',missing:'Ausente',refused:'Recusado'};
export default function LocalOpenOmsiDiscovery(){
 const [report,setReport]=useState<DiscoveryReport|null>(null),[note,setNote]=useState('');const epoch=useRef(0);
 useEffect(()=>()=>{epoch.current++;},[]);
 async function load(f:File|undefined){const token=++epoch.current;setReport(null);setNote('');if(!f)return;try{if(f.size>MAX_DISCOVERY_REPORT_BYTES)throw Error();const r=parseOpenOmsiDiscovery(await f.text());if(token===epoch.current)setReport(r);}catch{if(token===epoch.current)setNote('Relatório de descoberta recusado.');}}
 return <fieldset><legend>openOMSI · descoberta local</legend><p>Importe a observação JSON produzida pela sonda local de leitura. O relatório não é autenticado, não comprova instalação e não autoriza operações. Não executa o simulador.</p>
 <label>Importar relatório openOMSI <input aria-label="Importar relatório openOMSI" type="file" accept=".json,application/json" onChange={e=>{void load(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label>
 {report&&<><p data-testid="local-openomsi-discovery-summary">{report.binary.format==='unrecognized'?'Cabeçalho não reconhecido':report.binary.format+' · '+report.binary.architecture} · {report.binary.hostMatch?'Correspondência declarada ao host':'Sem correspondência declarada ao host'}</p><p>Nome: {report.binary.name} · {report.binary.headerBytes} bytes de cabeçalho · execução por bits: {report.binary.executeBit===null?'Não aplicável':report.binary.executeBit?'Observada':'Não observada'}</p>
 <table aria-label="Marcadores de conteúdo OMSI 2"><thead><tr><th>Marcador</th><th>Observação importada</th></tr></thead><tbody><tr><td>Omsi.exe</td><td>{labels[report.content.omsiExe]}</td></tr><tr><td>maps</td><td>{labels[report.content.maps]}</td></tr><tr><td>Vehicles</td><td>{labels[report.content.vehicles]}</td></tr></tbody></table><p>Versão, instalação, telemetria e execução não verificadas.</p></>}
 <button type="button" className="btn secondary" onClick={()=>{epoch.current++;setReport(null);setNote('');}}>Limpar descoberta openOMSI</button>{note&&<p role="alert">{note}</p>}
 <p>Sonda: scripts/openomsi-local-discovery.mjs · requer Node.js. Não há conexão ao jogo, IPC novo, leitura automática de pastas ou modificação de arquivos.</p></fieldset>;
}
