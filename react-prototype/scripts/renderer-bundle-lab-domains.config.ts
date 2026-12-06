// Third isolated experiment: assign the full dependency closure rather than
// filename prefixes alone. The emitted chunk-cycle guard remains unchanged.
import { defineConfig, mergeConfig } from 'vite';
import baseline from '../vite.config';
import { partitionStaticModules } from './renderer-bundle-lab-partition.mjs';
let partition:Map<string,string>|undefined;
export default defineConfig(mergeConfig(baseline,{
 build:{rollupOptions:{output:{onlyExplicitManualChunks:true,manualChunks(id,api){
  if(!partition){
   const ids=[...api.getModuleIds()];
   const nodes=new Map(ids.map(key=>{
    const info=api.getModuleInfo(key);
    return [key,{imports:info?.importedIds??[],entry:info?.isEntry===true}];
   }));
   const normalized=(key:string)=>key.replace(/\\/g,'/');
   const roots=[
    [1,ids.filter(key=>/\/node_modules\/(react|react-dom|scheduler)\//.test(normalized(key)))],
    [2,ids.filter(key=>normalized(key)==='\0virtual:negresco-fixture-library')],
    [4,ids.filter(key=>/\/src\/LocalSoundWorkspace\.tsx$/.test(normalized(key)))],
    [8,ids.filter(key=>/\/src\/(Synthetic[^/]*|FixtureCrossPackageLab)\.tsx$/.test(normalized(key)))]
   ];
   if(roots.some(group=>!(group[1] as string[]).length))throw Error('DOMAIN_ROOT_MISSING');
   partition=partitionStaticModules(nodes,roots);
  }
  return partition?.get(id);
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
