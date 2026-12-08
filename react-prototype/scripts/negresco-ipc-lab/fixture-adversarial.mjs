// F4.04A.9: bounded reproducible negative-case generators, synthetic input only.
export function seededFixtureRandom(seed){
 if(!Number.isSafeInteger(seed)||seed<1||seed>0xffffffff)throw Error('NEGRESCO_FUZZ_SEED_REFUSED');
 let state=seed>>>0;
 return max=>{
  if(!Number.isSafeInteger(max)||max<1||max>0x100000000)throw Error('NEGRESCO_FUZZ_RANGE_REFUSED');
  state^=state<<13;state^=state>>>17;state^=state<<5;state>>>=0;
  return state%max;
 };
}
export function* truncatedFixtureWires(wire){
 if(typeof wire!=='string'||wire.length>4096)throw Error('NEGRESCO_FUZZ_WIRE_REFUSED');
 for(let i=0;i<wire.length;i++)yield wire.slice(0,i);
}
export function* alteredFixtureTags(frame){
 const f=JSON.parse(frame);
 if(typeof f.tag!=='string'||!(/^[a-f0-9]{64}$/).test(f.tag))throw Error('NEGRESCO_FUZZ_TAG_REFUSED');
 for(let i=0;i<64;i++)for(const c of '0123456789abcdef')if(c!==f.tag[i]){
  yield JSON.stringify({...f,tag:f.tag.slice(0,i)+c+f.tag.slice(i+1)});
 }
}
