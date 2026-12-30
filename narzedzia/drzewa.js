// Wyciąga z paczki „Modele 3D drzew” GUGiK (CityGML w ZIP, nawet kilka GB) same pnie: położenie, wysokość, promień korony.
// Wszystko dzieje się w przeglądarce, plik nigdzie nie jest wysyłany.
const num=(v,o)=>v.getUint32(o,true),big=(v,o)=>Number(v.getBigUint64(o,true));
const part=async(f,a,b)=>new DataView(await f.slice(a,b).arrayBuffer());
/** Spis plików w ZIP, także ZIP64. */
export async function zipList(file){
  const n=file.size,tail=await part(file,Math.max(0,n-66000),n);let e=-1;for(let i=tail.byteLength-22;i>=0;i--)if(num(tail,i)===0x06054b50){e=i;break}
  if(e<0)throw Error('To nie jest cały plik ZIP. Pobierz go jeszcze raz do końca.');
  let count=tail.getUint16(e+10,true),size=num(tail,e+12),at=num(tail,e+16);
  if(at===0xffffffff||count===0xffff||size===0xffffffff){const l=e-20;if(l<0||num(tail,l)!==0x07064b50)throw Error('Nieznany układ pliku ZIP');const z=await part(file,big(tail,l+8),big(tail,l+8)+56);count=big(z,32);size=big(z,40);at=big(z,48)}
  const d=await part(file,at,at+size),out=[],T=new TextDecoder();
  for(let o=0;o+46<=d.byteLength&&num(d,o)===0x02014b50;){
    const nl=d.getUint16(o+28,true),xl=d.getUint16(o+30,true),cl=d.getUint16(o+32,true),r={name:T.decode(new Uint8Array(d.buffer,o+46,nl)),method:d.getUint16(o+10,true),packed:num(d,o+20),size:num(d,o+24),at:num(d,o+42)};
    for(let x=o+46+nl,end=x+xl;x+4<=end;){const id=d.getUint16(x,true),len=d.getUint16(x+2,true);if(id===1){let p=x+4;for(const k of ['size','packed','at'])if(r[k]===0xffffffff){r[k]=big(d,p);p+=8}}x+=4+len}
    out.push(r);o+=46+nl+xl+cl;
  }
  return out;
}
export async function zipStream(file,e){
  const h=await part(file,e.at,e.at+30),from=e.at+30+h.getUint16(26,true)+h.getUint16(28,true),raw=file.slice(from,from+e.packed).stream();
  if(e.method===0)return raw;if(e.method!==8)throw Error('Nieobsługiwana kompresja ZIP');return raw.pipeThrough(new DecompressionStream('deflate-raw'));
}
/** Jeden obiekt CityGML → {stem,x,y,w,h} albo null. */
export function readMember(s){
  let a=1e12,b=1e12,c=-1e12,d=-1e12,n=0;const re=/<(?:\w+:)?pos(?:List)?\b[^>]*>([^<]+)</g;let m;
  while((m=re.exec(s))){const v=m[1].trim().split(/\s+/);for(let i=0;i+2<v.length;i+=3){const x=+v[i],y=+v[i+1];if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y;n++}if(n&&s.includes('root-ID_Veg'))break} // pień: wystarczy pierwszy wielokąt, jego podstawa
  if(!n)return null;const h=/<(?:\w+:)?height\b[^>]*>\s*([\d.]+)/.exec(s);return {stem:s.includes('root-ID_Veg'),x:(a+c)/2,y:(b+d)/2,w:Math.max(c-a,d-b),h:h?+h[1]:0};
}
export function createSplitter(emit){let rest='';const end=/<\/(?:\w+:)?cityObjectMember>/g;return {push(t){rest+=t;let from=0,m;end.lastIndex=0;while((m=end.exec(rest))){emit(rest.slice(from,m.index));from=end.lastIndex}rest=rest.slice(from)},done(){rest=''}}}
/** Korony dopasowane do pni po położeniu; bez korony promień 0. */
export function pair(list){
  const G=new Map(),key=(x,y)=>Math.floor(x/3)+':'+Math.floor(y/3);for(const o of list)if(!o.stem){const k=key(o.x,o.y);G.has(k)?G.get(k).push(o):G.set(k,[o])}
  return list.filter(o=>o.stem&&o.h>=2&&o.h<60).map(o=>{let best=null,bd=9;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const c of G.get(key(o.x+i*3,o.y+j*3))||[]){const q=(c.x-o.x)**2+(c.y-o.y)**2;if(q<bd){bd=q;best=c}}return {x:o.x,y:o.y,h:o.h,r:best?best.w/2:0}});
}
/** Zapis: nagłówek „DRZ1”, długość JSON, JSON, potem po 12 bajtów na drzewo (x, y, wysokość, promień; w decymetrach). */
export function encodeTrees(info,trees){
  const j=new TextEncoder().encode(JSON.stringify({...info,n:trees.length})),b=new ArrayBuffer(8+j.length+trees.length*12),v=new DataView(b);new Uint8Array(b).set([68,82,90,49]);v.setUint32(4,j.length,true);new Uint8Array(b,8).set(j);let o=8+j.length;
  for(const t of trees){v.setUint32(o,Math.round(t.x*10),true);v.setUint32(o+4,Math.round(t.y*10),true);v.setUint16(o+8,Math.round(t.h*10),true);v.setUint16(o+10,Math.round(t.r*10),true);o+=12}return b;
}
export async function extract(file,onProgress=()=>{},signal){
  const list=(await zipList(file)).filter(e=>/\.gml$/i.test(e.name));if(!list.length)throw Error('W paczce nie ma plików .gml z drzewami');
  const total=list.reduce((s,e)=>s+e.packed,0),trees=[];let done=0,objects=0;
  for(const e of list){
    const got=[],S=createSplitter(s=>{objects++;const o=readMember(s);if(o)got.push(o)}),r=(await zipStream(file,e)).getReader(),T=new TextDecoder();
    for(let q;!(q=await r.read()).done;){if(signal?.aborted){r.cancel();throw Error('Przerwane')}S.push(T.decode(q.value,{stream:true}))}
    trees.push(...pair(got));done+=e.packed;onProgress(done/total,trees.length);await new Promise(f=>setTimeout(f,0));
  }
  if(!trees.length)throw Error(`Nie rozpoznałem drzew (obiektów: ${objects}). Napisz o tym, poprawię odczyt.`);
  return {trees,objects,files:list.length,name:file.name};
}
export const pack=async buf=>new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
