// Prawdziwy kolor dachu z ortofotomapy GUGiK: jedno zdjęcie okolicy, z którego odczytujemy piksele w obrysie budynku.
const R=6378137,D=Math.PI/180;
const merc=([lon,lat])=>[lon*D*R,Math.log(Math.tan(Math.PI/4+lat*D/2))*R];
const inside=(x,y,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
/** Typowy kolor w obrysie (piksele obrazu), bez cieni, odblasków i koron drzew. null, gdy nie da się odczytać. */
export function colourIn(data,w,h,ring){
  const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),cx=(x0+x1)/2,cy=(y0+y1)/2;
  const step=Math.max(1,Math.sqrt((x1-x0)*(y1-y0)/220)),got=[];let all=0;
  for(let y=Math.ceil(y0);y<=y1;y+=step)for(let x=Math.ceil(x0);x<=x1;x+=step){
    const X=Math.round(x),Y=Math.round(y);if(X<0||Y<0||X>=w||Y>=h||!inside(X,Y,ring)||!inside(cx+(X-cx)*1.2,cy+(Y-cy)*1.2,ring))continue; // bez brzegu: zdjęcie bywa przesunięte o metr
    const i=(Y*w+X)*4,r=data[i],g=data[i+1],b=data[i+2];all++;
    if(g>r*1.06&&g>b*1.1)continue; // drzewo nad dachem
    got.push([r,g,b,r*.3+g*.59+b*.11]);
  }
  if(got.length<4||got.length<all*.3)return null;
  got.sort((a,b)=>a[3]-b[3]);const mid=got.slice(Math.floor(got.length*.4),Math.max(Math.floor(got.length*.4)+1,Math.ceil(got.length*.85)));
  const c=[0,1,2].map(k=>mid.reduce((s,p)=>s+p[k],0)/mid.length),lum=c[0]*.3+c[1]*.59+c[2]*.11,k=Math.max(48,Math.min(222,lum*1.08))/(lum||1);
  return '#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v*k))).toString(16).padStart(2,'0')).join('');
}
/** Czy kolor dachu na zdjęciu to czerwona dachówka. Takiego dachu nie ma na płaskim stropie, więc budynek dostaje spadzisty. */
export function isTile(hex){
  const m=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex||'');if(!m)return false;const [r,g,b]=m.slice(1).map(v=>parseInt(v,16));
  return r>95&&r>g*1.32&&r>b*1.42&&g>=b*.86;
}
/** Zdjęcie lotnicze jest prześwietlone słońcem: dachówka wychodzi różowa. Przywracamy jej głębszy kolor. */
export function tileColour(hex){
  const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),l=c[0]*.3+c[1]*.59+c[2]*.11,k=Math.min(1,104/l),s=(Math.max(...c)-Math.min(...c))/(Math.max(...c)||1),q=Math.min(1.28,.62/(s||1)); // farba z opisu mapy bywa jaskrawa
  return '#'+c.map(v=>Math.round(Math.max(0,Math.min(255,(l+(v-l)*q)*k))).toString(16).padStart(2,'0')).join('');
}
/** Prostokąt okolicy w EPSG:3857: r metrów w terenie na każdą stronę. */
export function frame(origin,r){const [x,y]=merc(origin),m=r/Math.cos(origin[1]*D);return [x-m,y-m,x+m,y+m]}
export const toPixels=(ring,[x0,y0,x1,y1],size)=>ring.map(p=>{const [x,y]=merc(p);return [(x-x0)/(x1-x0)*size,(y1-y)/(y1-y0)*size]});
export const roofKey=b=>b.id||b.ring[0].join();
export async function roofColours(origin,buildings,{url,r=640,size=1024,picture=loadPicture}){
  const box=frame(origin,r),{data,width,height}=await picture(url.replace('{bbox-epsg-3857}',box.map(v=>v.toFixed(2)).join(',')).replace(/WIDTH=\d+/,'WIDTH='+size).replace(/HEIGHT=\d+/,'HEIGHT='+size)),out={};
  for(const b of buildings){const c=colourIn(data,width,height,toPixels(b.ring,box,width));if(c)out[roofKey(b)]=c}
  return out;
}
async function loadPicture(url){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
  try{
    const res=await fetch(url,{signal:c.signal}),blob=await res.blob();if(!res.ok||!/^image/.test(blob.type))throw Error('ortofotomapa '+res.status+' '+blob.type);
    const img=await createImageBitmap(blob),cv=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(img.width,img.height):Object.assign(document.createElement('canvas'),{width:img.width,height:img.height}),x=cv.getContext('2d',{willReadFrequently:true});
    x.drawImage(img,0,0);return x.getImageData(0,0,img.width,img.height);
  }finally{clearTimeout(t)}
}
