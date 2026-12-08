// Internal FFT kernel. Callers validate bounded power-of-two arrays.
export function referenceFft(re,im){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){
  let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
  if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}
 }
 for(let len=2;len<=n;len*=2){
  const half=len/2,angle=-2*Math.PI/len;
  for(let j=0;j<half;j++){
   const c=Math.cos(angle*j),s=Math.sin(angle*j);
   for(let i=j;i<n;i+=len){
    const k=i+half,tr=c*re[k]-s*im[k],ti=c*im[k]+s*re[k];
    re[k]=re[i]-tr;im[k]=im[i]-ti;re[i]+=tr;im[i]+=ti;
   }
  }
 }
}
export function referenceInverseFft(re,im){
 for(let i=0;i<im.length;i++)im[i]=-im[i];
 referenceFft(re,im);
 for(let i=0;i<im.length;i++){re[i]/=re.length;im[i]=-im[i]/im.length;}
}
