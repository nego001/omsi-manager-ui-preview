// SS09.2: bounded, private stage twiddle cache; same radix-2 order and arithmetic.
// Internal kernel. Callers validate bounded power-of-two arrays.
const MAX_CACHED_STAGE=2048;
const stages=new Map();
function twiddles(len){
 let t=stages.get(len);if(t)return t;
 const half=len/2,angle=-2*Math.PI/len,c=new Float64Array(half),s=new Float64Array(half);
 for(let j=0;j<half;j++){c[j]=Math.cos(angle*j);s[j]=Math.sin(angle*j);}
 t={c,s};if(len<=MAX_CACHED_STAGE)stages.set(len,t);return t;
}
export function fft(re,im){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){
  let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
  if(i<j){const r=re[i],v=im[i];re[i]=re[j];im[i]=im[j];re[j]=r;im[j]=v;}
 }
 for(let len=2;len<=n;len*=2){
  const half=len/2,angle=-2*Math.PI/len;
  const t=len<=MAX_CACHED_STAGE?twiddles(len):null;
  for(let j=0;j<half;j++){
   const c=t?t.c[j]:Math.cos(angle*j),s=t?t.s[j]:Math.sin(angle*j);
   for(let i=j;i<n;i+=len){
    const k=i+half,tr=c*re[k]-s*im[k],ti=c*im[k]+s*re[k];
    re[k]=re[i]-tr;im[k]=im[i]-ti;re[i]+=tr;im[i]+=ti;
   }
  }
 }
}
export function inverseFft(re,im){
 for(let i=0;i<im.length;i++)im[i]=-im[i];
 fft(re,im);
 for(let i=0;i<im.length;i++){re[i]/=re.length;im[i]=-im[i]/im.length;}
}
