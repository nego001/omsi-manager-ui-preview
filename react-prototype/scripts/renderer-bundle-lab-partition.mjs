// Static dependency closure partition, pure and independent of Rollup.
// If A imports B, B inherits every domain bit assigned to A. Edges
// between distinct masks therefore point only toward strict supersets.
// Runtime closure is collapsed as a sink (all its dependencies are runtime).
export function partitionStaticModules(nodes,rootGroups){
 const masks=new Map([...nodes.keys()].map(id=>[id,0]));
 for(const [bit,roots] of rootGroups){
  const seen=new Set(),pending=[...roots];
  while(pending.length){
   const id=pending.pop();
   if(seen.has(id)||!nodes.has(id))continue;
   seen.add(id);
   masks.set(id,masks.get(id)|bit);
   pending.push(...nodes.get(id).imports);
  }
 }
 const result=new Map();
 for(const [id,mask] of masks){
  if(nodes.get(id).entry){
   if(mask!==0)throw Error('DOMAIN_DEPENDS_ON_ENTRY');
   continue;
  }
  if(mask&1)result.set(id,'react-runtime');
  else if(mask===2)result.set(id,'fixture-data');
  else if(mask===4)result.set(id,'sound-studio');
  else if(mask===8)result.set(id,'diagnostic-models');
  else if(mask!==0)result.set(id,'shared-domain-'+mask);
 }
 return result;
}
