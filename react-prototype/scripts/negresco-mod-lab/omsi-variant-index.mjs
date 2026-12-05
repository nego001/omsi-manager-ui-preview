// F4.06A.7: internal indexes over already derived, bounded fixture evidence.
// Preserve original row order and duplicate row occurrences, just like Array.filter.
const refuse=()=>{throw Error('NEGRESCO_OMSI_VARIANT_INDEX_REFUSED');};
const order=(a,b)=>a<b?-1:a>b?1:0;
export function indexVariantRows(roots,rows){
 if(!Array.isArray(roots)||roots.length>32||!Array.isArray(rows)||rows.length>24576)refuse();
 const index=new Map();
 for(const root of roots){if(typeof root!=='string'||index.has(root))refuse();index.set(root,[]);}
 for(const row of rows){
  if(!row||!Array.isArray(row.affectedVariants)||row.affectedVariants.length>32)refuse();
  for(const root of new Set(row.affectedVariants)){
   if(!index.has(root))refuse();
   index.get(root).push(row);
  }
 }
 for(const list of index.values())Object.freeze(list);
 // Do not expose mutable Map itself.
 return Object.freeze({get(path){if(!index.has(path))refuse();return index.get(path);}});
}
export function indexMatchedRoles(edges){
 if(!Array.isArray(edges)||edges.length>4096)refuse();
 const index=new Map();
 for(const e of edges){
  if(e.status!=='matched')continue;
  if(typeof e.target!=='string'||typeof e.role!=='string')refuse();
  if(!index.has(e.target))index.set(e.target,new Set());
  index.get(e.target).add(e.role);
 }
 for(const [k,v] of index)index.set(k,Object.freeze([...v].sort(order)));
 const empty=Object.freeze([]);
 return Object.freeze({get(path){return index.get(path)??empty;}});
}
