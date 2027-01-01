// Wyciąga z paczki „Modele 3D budynków LoD2” GUGiK (CityGML w ZIP) same połacie dachów. Działa w przeglądarce, plik nigdzie nie jest wysyłany.
import {zipList,zipStream,createSplitter,pack} from './drzewa.js';
export {pack};
/** Liczby z pierwszego pierścienia wielokąta → [[a,b,z]...] bez powtórzonego punktu na końcu. */
function ring(s){
  const e=s.search(/<\/(?:\w+:)?exterior>/),t=e>0?s.slice(0,e):s,v=[];let m;const re=/<(?:\w+:)?(?:posList|pos|coordinates)\b[^>]*>([^<]+)</g;
  while((m=re.exec(t)))for(const q of m[1].trim().split(/[\s,]+/))v.push(+q);
  const p=[];for(let i=0;i+2<v.length;i+=3)p.push([v[i],v[i+1],v[i+2]]);
  if(p.length>1&&p[0].every((q,i)=>Math.abs(q-p.at(-1)[i])<.005))p.pop();return p.length>2&&p.flat().every(Number.isFinite)?p:null;
}
const polygons=s=>(s.match(/<(?:\w+:)?(?:Polygon|Triangle)\b[\s\S]*?<\/(?:\w+:)?(?:Polygon|Triangle)>/g)||[]).map(ring).filter(Boolean);
/** Nachylenie płaszczyzny: 1 = pozioma, 0 = pionowa. */
export function level(p){let x=0,y=0,z=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1])}return Math.abs(z)/(Math.hypot(x,y,z)||1)}
/** Jeden obiekt CityGML → {ground, roofs} albo null. */
export function readBuilding(s){
  if(!/<(?:\w+:)?Building\b/.test(s))return null;
  const all=polygons(s);if(!all.length)return null;let ground=1e9;for(const p of all)for(const q of p)ground=Math.min(ground,q[2]);
  let roofs=(s.match(/<(?:\w+:)?RoofSurface\b[\s\S]*?<\/(?:\w+:)?RoofSurface>/g)||[]).flatMap(polygons);
  if(!roofs.length)roofs=all.filter(p=>level(p)>.15&&Math.max(...p.map(q=>q[2]))>ground+1.5); // bez opisu powierzchni: wszystko, co nie jest ścianą ani podłogą
  return roofs.length?{ground,roofs}:null;
}
/** „DAC1”, długość JSON, JSON, budynki: a, b, podstawa (int32, cm), liczba połaci; połać: liczba punktów, punkty (int16, cm od a, b, podstawy). */
export function encodeRoofs(info,list){
  const j=new TextEncoder().encode(JSON.stringify({...info,n:list.length}));let size=8+j.length;for(const b of list)size+=14+b.roofs.reduce((s,p)=>s+2+p.length*6,0);
  const buf=new ArrayBuffer(size),v=new DataView(buf),u=new Uint8Array(buf);u.set([68,65,67,49]);v.setUint32(4,j.length,true);u.set(j,8);let o=8+j.length;const c=q=>Math.max(-32767,Math.min(32767,Math.round(q*100)));
  for(const b of list){const [A,B]=b.roofs[0][0];v.setInt32(o,Math.round(A*100),true);v.setInt32(o+4,Math.round(B*100),true);v.setInt32(o+8,Math.round(b.ground*100),true);v.setUint16(o+12,b.roofs.length,true);o+=14;
    for(const p of b.roofs){v.setUint16(o,p.length,true);o+=2;for(const q of p){v.setInt16(o,c(q[0]-Math.round(A*100)/100),true);v.setInt16(o+2,c(q[1]-Math.round(B*100)/100),true);v.setInt16(o+4,c(q[2]-b.ground),true);o+=6}}}
  return buf;
}
export async function extractRoofs(file,onProgress=()=>{}){
  let src=file,list=await zipList(file);
  if(!list.some(e=>/\.(gml|xml)$/i.test(e.name))){const z=list.filter(e=>/\.zip$/i.test(e.name));if(z.length){const parts=[];for(const e of z){const b=await new Response(await zipStream(file,e)).blob();parts.push(...(await zipList(b)).map(x=>({...x,src:b})))}list=parts}}
  const names=list.slice(0,12).map(e=>e.name);list=list.filter(e=>/\.(gml|xml)$/i.test(e.name));if(!list.length)throw Error('W paczce nie ma plików .gml. Są: '+names.join(', '));
  const total=list.reduce((s,e)=>s+e.packed,0)||1,out=[];let done=0,objects=0,sample='';
  for(const e of list){
    const S=createSplitter(s=>{objects++;const b=readBuilding(s);if(b)out.push(b);if(objects===2)sample+='\n…\n'+s.slice(0,7000)}),r=(await zipStream(e.src||src,e)).getReader(),T=new TextDecoder();let read=0,at=0;
    for(let q;!(q=await r.read()).done;){const t=T.decode(q.value,{stream:true});if(sample.length<2500)sample+=t.slice(0,2500);S.push(t);read+=q.value.length;if(read-at>4e6){at=read;onProgress(Math.min(.99,(done+e.packed*Math.min(1,read/(e.size||read)))/total),out.length);await new Promise(f=>setTimeout(f,0))}}
    done+=e.packed;onProgress(Math.min(1,done/total),out.length);
  }
  return {list:out,objects,files:list.length,names,sample:sample.slice(0,12000)};
}
/** Usuwa punkty powtórzone i leżące na prostej (do 4 cm w 3D). Punkty w metrach. */
export function simple(P){
  let p=P.filter((q,i)=>{const o=P[(i+P.length-1)%P.length];return Math.max(Math.abs(q[0]-o[0]),Math.abs(q[1]-o[1]),Math.abs(q[2]-o[2]))>.03}),ch=true;
  while(ch&&p.length>3){ch=false;for(let i=0;i<p.length;i++){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],u=[0,1,2].map(k=>c[k]-a[k]),v=[0,1,2].map(k=>b[k]-a[k]),l=u[0]**2+u[1]**2+u[2]**2,t=l?(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/l:0;
    if(!l||t>0&&t<1&&Math.hypot(v[0]-u[0]*t,v[1]-u[1]*t,v[2]-u[2]*t)<.04){p.splice(i,1);ch=true;break}}}
  return p;
}
/** Ciasny zapis całego powiatu: „DAC2”, długość JSON, JSON, potem liczby zmiennej długości (różnice, decymetry): a, b, liczba połaci; połać: liczba punktów i punkty. */
export function encodeTight(info,list){
  let u=new Uint8Array(1<<20),o=0,n=0;const w=v=>{v=v<0?-2*v-1:2*v;if(o+6>u.length){const q=new Uint8Array(u.length*2);q.set(u);u=q}while(v>127){u[o++]=v%128+128;v=Math.floor(v/128)}u[o++]=v};let A=0,B=0;
  for(const b of list){const R=b.roofs.map(simple).filter(p=>p.length>2);if(!R.length)continue;const a=Math.round(R[0][0][0]*10),c=Math.round(R[0][0][1]*10);w(a-A);w(c-B);A=a;B=c;w(R.length);n++;let q=[0,0,0];
    for(const p of R){w(p.length);for(const t of p){const r=[Math.round(t[0]*10)-a,Math.round(t[1]*10)-c,Math.round((t[2]-b.ground)*10)];for(let k=0;k<3;k++)w(r[k]-q[k]);q=r}}}
  const j=new TextEncoder().encode(JSON.stringify({...info,n})),out=new Uint8Array(8+j.length+o);out.set([68,65,67,50]);new DataView(out.buffer).setUint32(4,j.length,true);out.set(j,8);out.set(u.subarray(0,o),8+j.length);return out.buffer;
}
