// Elewacje: jedna tablica tekstur (atlas w warstwach) i jeden materiał dla wszystkich budynków.
// Każda ściana ma trzy sekcje: parter, piętra, zwieńczenie. Kanały: R jasność, G ściana, B szyba, reszta = stolarka i detale.
import * as THREE from 'three';
const W=512,H=128,BAYS=4,PX=W/BAYS;
export const STYLES={
  cegla:{walls:['#9c4434','#8c3b30','#a85240','#7f3a30'],trims:['#b5392f','#e6d6bf'],bay:2.7,floor:3,ground:3.1,top:.45,lit:.3,roofs:['#a84635','#5a3836','#8f3f38']},
  familok:{walls:['#a5604a','#9a8f86','#c4ab8a','#b39178','#cfc8bd'],trims:['#efe8da','#5a3a30'],bay:2.9,floor:3,ground:3.1,top:.45,lit:.3,roofs:['#8e4a3c','#7d4238','#5f4a46']},
  domek:{walls:['#e8e1d3','#f0ede7','#d9c7a3','#c9c4bc','#dccbb5','#bfc4c2','#e3d6bd','#a9a29a'],trims:['#f7f5f0','#6b4a35','#3f4348'],bay:3.4,floor:2.8,ground:2.8,top:.3,lit:.34,roofs:['#8c4535','#6e3b30','#4a4744','#5a3f36','#97503c','#3d3c40']},
  blok:{walls:['#d8b991','#b7bec6','#d9d2c3','#cfae9e','#c3c9b8','#e0d6c4'],trims:['#f3f0ea','#9c5d48','#5f7486','#7f8f6e'],bay:3.2,floor:2.8,ground:2.9,top:.9,lit:.36,roofs:['#6a6765','#55534f']},
  kamienica:{walls:['#c4a07a','#b08780','#a89a88','#9ca3a6','#cbb89a','#b7a27f'],trims:['#eadfca','#d8cdbb'],bay:2.8,floor:3.4,ground:3.9,top:1,lit:.32,roofs:['#74433a','#4f4a4a']},
  hala:{walls:['#cfc8c4','#b9bfc9','#d6c2ae','#aeb6b9'],trims:['#7d8790','#4f6d8a'],bay:5,floor:4,ground:4.2,top:.8,lit:.12,roofs:['#6b6478']},
  szpital:{walls:['#f1efeb'],trims:['#9fb8c9'],bay:3,floor:3.2,ground:3.4,top:.9,lit:.6,roofs:['#a9a4b0']},
};
const NAMES=Object.keys(STYLES),SHOP=NAMES.length*3;
export const layerOf=(style,part)=>NAMES.indexOf(style)*3+part; // 0 parter, 1 piętro, 2 zwieńczenie
export const SHOP_LAYER=SHOP;
/** Podział wysokości na parter, całe piętra i zwieńczenie. */
export function sections(height,style,levels=0){
  const S=STYLES[style],top=Math.min(S.top,height*.12),body=height-top;
  if(body<S.ground*1.45)return {ground:body,floors:0,top};
  let floors=levels>1?Math.round(levels)-1:Math.max(1,Math.round((body-S.ground)/S.floor));
  const f=(body-S.ground)/floors;
  if(f<2.2||f>5.2)floors=Math.max(1,Math.round((body-S.ground)/S.floor)); // liczba pięter nie pasuje do wysokości
  return {ground:S.ground,floors,top};
}
function draw(){
  const layers=SHOP+1,data=new Uint8Array(W*H*4*layers);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d',{willReadFrequently:true});
  const WALL=(l=1)=>`rgb(${l*200|0},255,0)`,TRIM=(l=1)=>`rgb(${l*200|0},0,0)`,GLASS=(l=1)=>`rgb(${l*200|0},0,255)`;
  const R=(c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(a,b,w,h)};
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  function skin(name,part){
    R(WALL(),0,0,W,H);
    for(let i=0;i<260;i++)R(WALL(.93+rnd()*.12),rnd()*W|0,rnd()*H|0,2+rnd()*10|0,1+rnd()*3|0); // nierówny tynk
    if(name==='cegla'||name==='familok'&&part===0)for(let r=0;r<H;r+=8){R(WALL(1.16),0,r,W,1);for(let i=(r/8%2)*8;i<W;i+=16){R(WALL(1.14),i,r,1,8);if(rnd()<.4)R(WALL(.82+rnd()*.3),i+1,r+1,15,7)}}
    if(name==='hala')for(let i=0;i<W;i+=8)R(WALL(.88),i,0,2,H);
    if(name==='kamienica'&&part===0)for(let r=0;r<H;r+=21){R(WALL(.78),0,r,W,2);R(WALL(1.1),0,r+2,W,1)} // boniowanie
  }
  // okno we wnęce: opaska, cień nadproża, skrzydła, parapet
  function window_(l,t,w,h,o={}){
    if(o.band)R(TRIM(1.05),l-7,t-7,w+14,h+12);
    R(WALL(.5),l-2,t-3,w+4,h+4);R(TRIM(),l,t,w,h);
    const n=o.panes||2,g=4,pw=(w-g*(n+1))/n;
    for(let i=0;i<n;i++){const a=l+g+i*(pw+g);R(GLASS(.62),a,t+g,pw,h-2*g);R(GLASS(1.05),a,t+g,pw,(h-2*g)*.34);R(GLASS(.4),a,t+g,pw,4)}
    if(o.cross)R(TRIM(),l,t+h*.34,w,4);
    R(TRIM(1.12),l-5,t+h,w+10,4);R(WALL(.62),l-4,t+h+4,w+8,4);
  }
  function door(l,t,w){R(TRIM(1.05),l-5,t-5,w+10,H-t+5);R(TRIM(.5),l,t,w,H-t);R(GLASS(.8),l+6,t+5,w-12,18);R(TRIM(.36),l+w/2-1,t+26,2,H-t)}
  const put=(name,part,layer)=>{
    skin(name,part);
    if(part===2){ // gzyms albo attyka
      R(TRIM(name==='blok'||name==='hala'?.8:1.1),0,0,W,name==='domek'?18:30);R(WALL(.55),0,name==='domek'?18:30,W,10);
      if(name==='kamienica')for(let i=0;i<W;i+=16)R(TRIM(.86),i,40,9,16);
      if(name==='cegla')for(let i=0;i<W;i+=16)R(WALL(.72),i,42,8,22);
    }else for(let i=0;i<BAYS;i++){
      const l=i*PX;
      if(name==='hala'){part?window_(l+18,26,92,30,{panes:4}):i===1?(R(TRIM(.7),l+14,24,100,104),[...Array(9)].forEach((_,k)=>R(TRIM(.55),l+14,24+k*12,100,2))):window_(l+18,30,92,34,{panes:4});continue}
      if(part===0&&i===2&&/kamienica|blok|szpital/.test(name)){door(l+36,22,56);if(name==='blok')R(TRIM(.7),l+20,10,88,9);continue}
      if(name==='blok'){
        if(part===1&&i%2===1){ // loggia
          R(WALL(.45),l+8,14,112,114);window_(l+14,24,54,58);R(TRIM(.6),l+76,24,34,104);R(GLASS(.6),l+81,30,24,60);R(TRIM(1.02),l+6,86,116,34);R(TRIM(.75),l+6,86,116,4);
        }else window_(l+28,28,72,60,{panes:2});
      }
      else if(name==='kamienica')window_(l+38,part?22:26,52,part?80:70,{band:part===1,cross:true});
      else if(name==='szpital')window_(l+16,30,96,56,{panes:3});
      else if(name==='domek')window_(l+34,34,i%2?60:44,54,{panes:i%2?2:1});
      else window_(l+38,28,50,68,{band:name==='cegla'||name==='familok',cross:true});
    }
    if(part===0){R(WALL(.5),0,H-16,W,16);R(WALL(.72),0,H-18,W,2)} // cokół
    if(part===1&&name==='kamienica'){R(TRIM(1.05),0,H-7,W,5);R(WALL(.6),0,H-2,W,2)}
    if(part===1&&name==='blok')R(WALL(.84),0,H-2,W,2);
    copy(layer);
  };
  function copy(layer){ // dół obrazka na początek warstwy (v rośnie do góry)
    const src=x.getImageData(0,0,W,H).data;
    for(let r=0;r<H;r++)data.set(src.subarray((H-1-r)*W*4,(H-r)*W*4),(layer*H+r)*W*4);
  }
  NAMES.forEach((n,i)=>{for(let p=0;p<3;p++)put(n,p,i*3+p)});
  // witryna sklepowa: duże szyby, pas nad witryną, drzwi co drugie przęsło
  skin('kamienica',1);R(TRIM(.8),0,0,W,26);R(TRIM(.5),0,26,W,4);
  for(let i=0;i<BAYS;i++){const l=i*PX;R(TRIM(.45),l+4,32,120,86);R(GLASS(.75),l+9,37,110,76);R(GLASS(1.1),l+9,37,110,18);if(i%2)R(TRIM(.45),l+62,37,4,81);else R(GLASS(.5),l+16,84,96,29)}
  R(WALL(.5),0,H-10,W,10);copy(SHOP);
  const t=new THREE.DataArrayTexture(data,W,H,layers);
  t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  return t;
}
let shared=null;
export function facadeMaterial(){
  shared||=draw(); // jedna tekstura na całe działanie aplikacji
  return new THREE.ShaderMaterial({side:THREE.DoubleSide,
    uniforms:{atlas:{value:shared},tint:{value:new THREE.Color('#ffffff')},sky:{value:new THREE.Color('#a9c4dd')},night:{value:0}},
    vertexShader:`attribute vec3 wall;attribute vec3 trim;attribute vec4 info; // info: warstwa, ziarno, udział świateł, cień ściany
      varying vec2 vUv;varying vec3 vWall;varying vec3 vTrim;varying vec4 vInfo;varying float vY;
      void main(){vUv=uv;vWall=wall;vTrim=trim;vInfo=info;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2DArray atlas;uniform vec3 tint;uniform vec3 sky;uniform float night;
      varying vec2 vUv;varying vec3 vWall;varying vec3 vTrim;varying vec4 vInfo;varying float vY;
      float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      void main(){
        vec4 t=texture(atlas,vec3(vUv,floor(vInfo.x+.5)));
        float light=t.r*1.275;light*=light;
        float wall=t.g,glass=t.b,trim=clamp(1.0-wall-glass,0.0,1.0);
        // każde okno każdego budynku losuje osobno, czy się świeci i jaką ma barwę
        vec2 cell=floor(vec2(vUv.x*4.0,vUv.y));
        float r=hash(vec3(cell,floor(vInfo.y+.5))),on=step(r,vInfo.z*night),hue=fract(r*57.0);
        float ao=.72+.28*smoothstep(0.0,2.2,vY);
        vec3 pane=mix(vec3(.022,.04,.06),sky*.5,light*.42);
        vec3 c=(vWall*wall+vTrim*trim)*light*vInfo.w*ao*tint+pane*glass*tint;
        vec3 lamp=mix(vec3(1.0,.62,.28),hue>.8?vec3(.62,.8,1.0):vec3(1.0,.8,.5),hue);
        c+=lamp*glass*on*(.35+.4*light);
        gl_FragColor=vec4(c,1.0);
        #include <colorspace_fragment>
      }`});
}
/** Zbiera ściany w jedną siatkę. */
export function facadeMesh(){
  const pos=[],uv=[],wall=[],trim=[],info=[];
  return {
    quad(a,b,y0,y1,u0,u1,v1,layer,W_,T,seed,lit,shade){
      for(const [p,y,s,t] of [[a,y0,u0,0],[b,y0,u1,0],[b,y1,u1,v1],[a,y0,u0,0],[b,y1,u1,v1],[a,y1,u0,v1]]){pos.push(p[0],y,p[1]);uv.push(s,t);wall.push(W_.r,W_.g,W_.b);trim.push(T.r,T.g,T.b);info.push(layer,seed,lit,shade)}
    },
    get count(){return pos.length/9},
    mesh(){
      const g=new THREE.BufferGeometry(),A=(n,d,s)=>g.setAttribute(n,new THREE.Float32BufferAttribute(d,s));
      A('position',pos,3);A('uv',uv,2);A('wall',wall,3);A('trim',trim,3);A('info',info,4);
      const m=new THREE.Mesh(g,facadeMaterial());m.frustumCulled=false;return m;
    }
  };
}
