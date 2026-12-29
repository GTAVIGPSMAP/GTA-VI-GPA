// Mały czytnik PMTiles v3: z wielkiego pliku na serwerze pobiera tylko potrzebne bajty.
const lib=new TextDecoder();
/** Numer kafla na krzywej Hilberta. */
export function tileId(z,x,y){
  let id=(4**z-1)/3;
  for(let s=2**(z-1);s>=1;s/=2){
    const rx=(x&s)?1:0,ry=(y&s)?1:0;
    id+=s*s*((3*rx)^ry);
    if(!ry){if(rx){x=s-1-(x&(s-1));y=s-1-(y&(s-1))}else{x&=s-1;y&=s-1}[x,y]=[y,x]}else{x&=s-1;y&=s-1}
  }
  return id;
}
export function parseHeader(buf){
  const v=new DataView(buf),n=o=>Number(v.getBigUint64(o,true));
  if(lib.decode(buf.slice(0,7))!=='PMTiles'||v.getUint8(7)!==3)throw Error('to nie jest PMTiles v3');
  return {rootAt:n(8),rootLen:n(16),leafAt:n(40),dataAt:n(56),pack:v.getUint8(97),tilePack:v.getUint8(98),type:v.getUint8(99),minZoom:v.getUint8(100),maxZoom:v.getUint8(101)};
}
export async function unpack(buf,how){
  if(how===1||how===0)return buf;
  if(how!==2)throw Error('nieobsługiwana kompresja '+how);
  if(typeof DecompressionStream==='undefined')throw Error('przeglądarka bez rozpakowywania gzip (iOS 16.4+)');
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export function parseDirectory(buf){
  const b=new Uint8Array(buf);let p=0;
  const vi=()=>{let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128}while(c&128);return r};
  const n=vi(),id=[],run=[],len=[],at=[];
  for(let i=0,t=0;i<n;i++)id.push(t+=vi());
  for(let i=0;i<n;i++)run.push(vi());
  for(let i=0;i<n;i++)len.push(vi());
  for(let i=0;i<n;i++){const v=vi();at.push(v===0&&i?at[i-1]+len[i-1]:v-1)}
  return {id,run,len,at};
}
/** Wpis dla kafla: {at,len,leaf} albo null. */
export function findEntry(d,want){
  let lo=0,hi=d.id.length-1;
  while(lo<=hi){const m=(lo+hi)>>1;if(d.id[m]<=want)lo=m+1;else hi=m-1}
  if(hi<0)return null;
  if(d.run[hi]===0)return {at:d.at[hi],len:d.len[hi],leaf:true};
  return want-d.id[hi]<d.run[hi]?{at:d.at[hi],len:d.len[hi],leaf:false}:null;
}
/** Zakres bajtów. Serwer bez obsługi zakresów odsyłałby cały plik, więc przerywamy od razu. */
export async function fetchRange(url,at,len,timeout=8000){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),timeout);
  try{
    const r=await fetch(url,{headers:{Range:`bytes=${at}-${at+len-1}`},signal:c.signal});
    if(r.status!==206){c.abort();throw Error('serwer nie oddał fragmentu (HTTP '+r.status+')')}
    return await r.arrayBuffer();
  }catch(e){throw e.name==='AbortError'?Error('przekroczony czas'):e}
  finally{clearTimeout(t)}
}
