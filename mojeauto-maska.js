// Wycina auto ze zdjęcia siecią U²-Net p (Apache 2.0) przez ONNX Runtime Web (MIT). Liczy telefon, zdjęcie nigdzie nie idzie.
const DIR=new URL('./vendor/onnx-1.31.1/',import.meta.url).href,N=320;let ready=null;
const start=()=>ready||=(async()=>{
  const ort=await import(DIR+'ort.wasm.min.mjs');ort.env.wasm.wasmPaths=DIR;ort.env.wasm.numThreads=1;
  return {ort,s:await ort.InferenceSession.create(DIR+'u2netp.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'})};
})().catch(e=>{ready=null;throw e});
/** canvas ze zdjęciem → {m: Float32Array 320×320 od 0 do 1, n: 320}. Zdjęcie jest ściśnięte do kwadratu, więc współrzędne maski to ułamki szerokości i wysokości. */
export async function cutCar(source){
  const {ort,s}=await start(),c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(source,0,0,N,N);const d=x.getImageData(0,0,N,N).data,t=new Float32Array(3*N*N),A=[.485,.456,.406],B=[.229,.224,.225];
  let top=1;for(let i=0;i<d.length;i++)if(i%4<3&&d[i]>top)top=d[i];for(let i=0;i<N*N;i++)for(let k=0;k<3;k++)t[k*N*N+i]=(d[i*4+k]/top-A[k])/B[k];
  const input=new ort.Tensor('float32',t,[1,3,N,N]),out=await s.run({[s.inputNames[0]]:input},[s.outputNames[0]]),m=Float32Array.from(out[s.outputNames[0]].data);let lo=1e9,hi=-1e9;for(const v of m){if(v<lo)lo=v;if(v>hi)hi=v}for(let i=0;i<m.length;i++)m[i]=(m[i]-lo)/(hi-lo||1);return {m,n:N};
}
/** Zwalnia pamięć po zamknięciu kreatora. */
export async function dropCutter(){const r=ready;ready=null;try{(await r)?.s.release?.()}catch(e){}}
