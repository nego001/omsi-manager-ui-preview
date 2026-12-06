// Second isolated experiment. Static chunks only, preserving production CSP.
import { defineConfig, mergeConfig } from 'vite';
import baseline from '../vite.config';
export default defineConfig(mergeConfig(baseline,{
 build:{rollupOptions:{output:{onlyExplicitManualChunks:true,manualChunks(id){
  const p=id.replace(/\\/g,'/');
  if(/\/node_modules\/(react|react-dom|scheduler)\//.test(p))return 'react-runtime';
  if(p==='\0virtual:negresco-fixture-library')return 'fixture-data';
  const file=p.match(/\/src\/([^/]+)$/)?.[1];
  if(!file||!/\.(tsx?|mjs)$/.test(file))return;
  if(/^(Synthetic|synthetic-|distributed-reader-)/.test(file))return 'diagnostic-models';
  if(/^(Local(?:Sound|Audio|Omsi|VehicleAudio|OpenOmsi|TimePitch|Normalization|AdaptiveEq|Spectrum|Multitrack|ControlledAudition|MemoryGovernance|ProjectMemory)|SoundDisclosure|local-(?:audio|sound|wav|pcm|waveform|edit|whole-copy|comparison|capture|monitor|vehicle-audio|omsi|openomsi|time|pitch|normal|adaptive|spectrum|multitrack|project-memory|memory)|sound-|openomsi-)/.test(file))return 'sound-studio';
 }}}},
 plugins:[{
  name:'negresco-static-chunk-graph-lab',
  apply:'build',
  generateBundle(_options,bundle){
   const chunks=Object.values(bundle).filter(item=>item.type==='chunk');
   const graph=new Map(chunks.map(c=>[c.fileName,c.imports.filter(i=>i in bundle)]));
   const visiting=new Set<string>(),visited=new Set<string>();
   let cycle=false;
   function visit(id:string){
    if(visiting.has(id)){cycle=true;return;}
    if(visited.has(id))return;
    visiting.add(id);for(const target of graph.get(id)??[])visit(target);
    visiting.delete(id);visited.add(id);
   }
   for(const id of graph.keys())visit(id);
   const dynamic=chunks.reduce((n,c)=>n+c.dynamicImports.length,0);
   console.log('NEGRESCO_STATIC_CHUNK_GRAPH',JSON.stringify({chunks:chunks.length,
    staticEdges:[...graph.values()].reduce((n,v)=>n+v.length,0),cycleDetected:cycle,dynamicEdges:dynamic,
    groups:chunks.map(c=>({name:c.name,modules:Object.keys(c.modules).length,entry:c.isEntry}))}));
   if(cycle||dynamic)throw Error('STATIC_CHUNK_GRAPH_NOT_QUALIFIED');
  }
 }]
}));
