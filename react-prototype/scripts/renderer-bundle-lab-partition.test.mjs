import test from 'node:test';
import assert from 'node:assert/strict';
import {partitionStaticModules} from './renderer-bundle-lab-partition.mjs';
const graph=(entries)=>new Map(entries.map(([id,imports,entry=false])=>[id,{imports,entry}]));
test('complete sound closure absorbs an intermediate dependency',()=>{
 const g=graph([['entry',['sound'],true],['sound',['adaptive']],['adaptive',['audio']],['audio',['sound']]]);
 const r=partitionStaticModules(g,[[4,['sound']]]);
 assert.equal(r.has('entry'),false);
 for(const id of ['sound','adaptive','audio'])assert.equal(r.get(id),'sound-studio');
});
test('shared dependency receives union and cannot point back to exclusive domains',()=>{
 const g=graph([['entry',['sound','diagnostic'],true],['sound',['shared']],['diagnostic',['shared']],['shared',['nested']],['nested',[]]]);
 const r=partitionStaticModules(g,[[4,['sound']],[8,['diagnostic']]]);
 assert.equal(r.get('sound'),'sound-studio');assert.equal(r.get('diagnostic'),'diagnostic-models');
 assert.equal(r.get('shared'),'shared-domain-12');assert.equal(r.get('nested'),'shared-domain-12');
});
test('runtime closure remains a sink even when shared',()=>{
 const g=graph([['entry',['sound'],true],['sound',['react']],['react',['helper']],['helper',[]]]);
 const r=partitionStaticModules(g,[[1,['react']],[4,['sound']]]);
 assert.equal(r.get('react'),'react-runtime');assert.equal(r.get('helper'),'react-runtime');
 assert.equal(r.get('sound'),'sound-studio');
});
test('domain importing application entry is rejected',()=>{
 const g=graph([['entry',['sound'],true],['sound',['entry']]]);
 assert.throws(()=>partitionStaticModules(g,[[4,['sound']]]),/DOMAIN_DEPENDS_ON_ENTRY/);
});
test('external imports and core-only modules are not assigned',()=>{
 const g=graph([['entry',['sound','core'],true],['sound',['external']],['core',[]]]);
 const r=partitionStaticModules(g,[[4,['sound']]]);
 assert.deepEqual([...r],[['sound','sound-studio']]);
});
