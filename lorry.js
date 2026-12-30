// Ciężarówka gracza: autorska bryła bez wzorowania na marce. Ten sam interfejs co car.js: {group, update, setDetail, setPaint}.
// Przód to -z, metry. body 'set' = ciągnik z naczepą (przegub), 'box' = podwozie ze skrzynią; wymiary z ustawień kierowcy.
import * as THREE from 'three';
import {at,merge,glowTexture,makeBeam} from './car.js?v=56';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),box=(w,h,d,x,y,z,rx=0,ry=0,rz=0)=>at(new THREE.BoxGeometry(w,h,d),x,y,z,rx,ry,rz);
/** Bryła o zadanym profilu bocznym [[z,y]...], szerokości w i sfazowanych krawędziach. */
function profile(points,w,bevel){
  const s=new THREE.Shape();points.forEach(([z,y],i)=>i?s.lineTo(z,y):s.moveTo(z,y));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:w-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:4,curveSegments:1});
  g.translate(0,0,-(w-2*bevel)/2);g.rotateY(-Math.PI/2);return g; // (z,y,głębokość) → (x,y,z)
}
function shadowTexture(){
  const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d'),d=x.createImageData(64,256);
  for(let j=0;j<256;j++)for(let i=0;i<64;i++){const u=Math.min(i,63-i)/14,v=Math.min(j,255-j)/18,k=Math.min(1,u)*Math.min(1,v);d.data[(j*64+i)*4+3]=205*k*k*(3-2*k)}
  x.putImageData(d,0,0);return new THREE.CanvasTexture(c);
}
export function makeLorry({paint='#4d6076',truck}={}){
  const W=clamp(truck.width,1.8,2.6),H=clamp(truck.height,2.3,4.2),L=clamp(truck.length,5.5,18.75),set=truck.body==='set'&&L>11,small=H<3;
  const group=new THREE.Group(),cab=new THREE.Group(),rear=new THREE.Group();group.add(cab,rear);
  const front=-3.2,back=L+front,hitch=set?1.5:0,R=small?.36:.51,cabTop=set?Math.min(H-.12,3.75):small?H*.82:Math.min(H-.5,3),floor=small?.62:1.12,chest=set?.35:-.95; // chest: gdzie zaczyna się skrzynia
  const M={
    paint:new THREE.MeshPhysicalMaterial({color:paint,metalness:.25,roughness:.38,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:.8}),
    glass:new THREE.MeshPhysicalMaterial({color:'#0a0e12',metalness:.1,roughness:.05,clearcoat:1,envMapIntensity:1.2}),
    side:new THREE.MeshStandardMaterial({color:'#c9ccce',metalness:.1,roughness:.55}),frame:new THREE.MeshStandardMaterial({color:'#8d9297',metalness:.75,roughness:.4}),
    black:new THREE.MeshStandardMaterial({color:'#141518',metalness:.1,roughness:.7}),rubber:new THREE.MeshStandardMaterial({color:'#121314',roughness:.93}),
    rim:new THREE.MeshStandardMaterial({color:'#a9aeb3',metalness:.9,roughness:.32}),
    tape:new THREE.MeshStandardMaterial({color:'#a3222b',emissive:'#a3222b',emissiveIntensity:.05,roughness:.5}),
    board:new THREE.MeshStandardMaterial({color:'#e8b81e',emissive:'#e8b81e',emissiveIntensity:.05,roughness:.5})
  };
  const lamp=c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0,roughness:.25});
  const Q={tail:lamp('#5a070e'),stop:lamp('#5a070c'),left:lamp('#6b3a08'),right:lamp('#6b3a08'),reverse:lamp('#9ea2a6'),head:lamp('#c9d3dc'),mark:lamp('#8a5208')};
  const parts=new Map(),put=(g,m,...list)=>{const k=parts.get(g)||new Map();parts.set(g,k);k.set(m,[...(k.get(m)||[]),...list])},two=f=>[f(1),f(-1)];
  /* kabina nad silnikiem: płaski przód, pochylona szyba, spojler na dachu */
  const y0=small?.42:.62,yb=y0+(cabTop-y0)*.42,yw=y0+(cabTop-y0)*(set?.74:.86),zr=set?front+2.25:chest-.12,cw=Math.min(W,2.5)-.04;
  put(cab,M.paint,profile([[front+.1,y0],[front,y0+.25],[front+.02,yb],[front+.3,yw],[front+.62,cabTop-.16],[front+1.05,cabTop],[zr,cabTop],[zr,y0]],cw,.09));
  const face=(ya,yb2,za,zb,w,m)=>put(cab,m,at(new THREE.BoxGeometry(w,Math.hypot(yb2-ya,zb-za),.03),0,(ya+yb2)/2,(za+zb)/2-.022,Math.atan2(zb-za,yb2-ya)));
  face(yb+.05,yw-.04,front+.03,front+.285,cw-.24,M.glass);                    // szyba
  face(y0+.5,yb-.12,front+.004,front+.014,cw-.5,M.black);                     // atrapa
  for(let i=0;i<4;i++)put(cab,M.frame,box(cw-.6,.022,.03,0,y0+.62+i*(yb-y0-.7)/4,front-.03));
  put(cab,M.black,box(cw-.04,.3,.2,0,y0+.1,front+.08),...two(k=>box(.03,.02,1,k*(cw/2+.004),yb-.05,front+1.05)));
  put(cab,M.glass,...two(k=>box(.02,(yw-yb)*.86,.95,k*(cw/2+.002),(yw+yb)/2+.03,front+1.02)));  // szyby drzwi
  put(cab,M.black,...two(k=>box(.012,cabTop*.55,.014,k*(cw/2+.004),y0+cabTop*.27,front+.46)),...two(k=>box(.012,cabTop*.55,.014,k*(cw/2+.004),y0+cabTop*.27,front+1.56)));
  put(cab,M.black,...two(k=>box(.24,.62*(small?.5:1),.12,k*(cw/2+.2),yw-.32,front+.2)),...two(k=>box(.26,.04,.05,k*(cw/2+.1),yw-.05,front+.24)));      // lusterka
  if(!small)put(cab,M.black,...two(k=>box(.1,.05,.42,k*(cw/2-.04),.5,front+.95)),...two(k=>box(.1,.05,.42,k*(cw/2-.04),.8,front+.95)));  // stopnie
  put(cab,Q.head,...two(k=>box(.42,.17,.05,k*(cw/2-.3),y0+.28,front-.022)));
  put(cab,Q.left,box(.1,.17,.06,-(cw/2-.05),y0+.28,front+.02));put(cab,Q.right,box(.1,.17,.06,cw/2-.05,y0+.28,front+.02));
  if(!small)put(cab,Q.mark,...[-.8,-.4,.4,.8].map(x=>box(.12,.04,.05,x*cw/2,cabTop-.05,front+.72)));
  /* rama i osprzęt */
  const frameEnd=set?3.1:back-.15;put(cab,M.black,...two(k=>box(.12,.26,frameEnd-front-.6,k*.42,small?.52:.86,(frameEnd+front+.6)/2)));
  if(set){
    put(cab,M.frame,...two(k=>at(new THREE.CapsuleGeometry(.3,.75,6,16),k*(W/2-.36),.72,.15,Math.PI/2)));                                        // zbiorniki
    put(cab,M.black,box(1,.1,.9,0,1.05,hitch),...two(k=>box(.56,.05,1.3,k*(W/2-.32),1.08,1.9)));                                                // siodło, błotniki
    put(cab,M.paint,...two(k=>box(.05,cabTop-1.2,.5,k*(cw/2-.03),(cabTop+1.2)/2,zr+.22)));                                                       // boczne owiewki
  }
  /* skrzynia albo naczepa; początek układu w sworzniu */
  const zf=chest-hitch,ze=back-hitch,len=ze-zf,mid=(zf+ze)/2;rear.position.z=hitch;
  put(rear,M.side,box(W-.05,H-floor,len,0,(H+floor)/2,mid));
  put(rear,M.frame,...two(k=>box(.05,.09,len+.01,k*(W/2-.02),floor+.03,mid)),...two(k=>box(.06,.07,len+.01,k*(W/2-.025),H-.03,mid)),...two(k=>box(.09,H-floor,.09,k*(W/2-.035),(H+floor)/2,ze-.03)),box(W,.09,.09,0,H-.035,ze-.03),box(W,.12,.09,0,floor+.02,ze-.03));
  put(rear,M.side,...two(k=>box(W/2-.13,H-floor-.24,.03,k*(W/4-.03),(H+floor)/2,ze+.02)));                                                    // drzwi
  put(rear,M.black,box(.016,H-floor-.24,.034,0,(H+floor)/2,ze+.024));
  for(const x of [-.36,-.14,.14,.36]){put(rear,M.frame,at(new THREE.CylinderGeometry(.018,.018,H-floor-.2,8),x*W/1.25,(H+floor)/2,ze+.055));put(rear,M.frame,box(.03,.05,.05,x*W/1.25,floor+.75,ze+.06))}
  for(const x of [-.25,.25])put(rear,M.frame,box(.3,.03,.03,x*W/1.25,floor+.78,ze+.085));                                                      // klamki
  for(const y of [.2,.5,.8])put(rear,M.frame,...two(k=>box(.1,.05,.03,k*(W/2-.12),floor+(H-floor)*y,ze+.045)));                                 // zawiasy
  const T=.05;put(rear,M.tape,...two(k=>box(T,H-floor-.3,.012,k*(W/2-.2),(H+floor)/2,ze+.041)),box(W-.35,T,.012,0,H-.19,ze+.041),box(W-.35,T,.012,0,floor+.17,ze+.041)); // konturowa taśma odblaskowa
  for(let i=1;i<Math.round(len/1.35);i++)put(rear,M.frame,...two(k=>box(.012,H-floor-.2,.03,k*(W/2-.022),(H+floor)/2,zf+i*len/Math.round(len/1.35))));  // słupki burty
  if(!small){
    put(rear,M.board,...two(k=>box(.56,.2,.02,k*(W/2-.62),floor-.2,ze-.02)));put(rear,M.tape,...two(k=>box(.5,.05,.024,k*(W/2-.62),floor-.2,ze-.02)));
    put(rear,M.frame,box(W-.3,.12,.1,0,.55,ze-.12));put(rear,M.black,...two(k=>box(.08,.5,.08,k*.6,.8,ze-.16)),...two(k=>box(.5,.42,.015,k*(W/2-.4),.42,ze-.5)));      // belka najazdowa, chlapacze
    const s0=set?hitch+1.6:1,s1=ze-(set?4.9:3);if(s1>s0)put(rear,M.frame,...[.62,.86].flatMap(y=>two(k=>box(.03,.1,s1-s0,k*(W/2-.05),y,(s0+s1)/2))));     // osłony boczne
  }
  // lampy tylne
  const ly=small?floor-.02:floor-.42,lx=W/2-.36,lz=ze-.02,cell=(m,k,i,w=.13)=>put(rear,m,box(w,.13,.03,k*(lx+.2-i*.145),ly,lz+.03));
  put(rear,M.black,...two(k=>box(.64,.2,.06,k*(lx-.02),ly,lz)));
  cell(Q.left,-1,0);cell(Q.right,1,0);for(const k of [1,-1]){cell(Q.stop,k,1);cell(Q.tail,k,2);cell(Q.reverse,k,3,.1)}
  put(rear,Q.tail,...two(k=>box(.09,.04,.03,k*(W/2-.08),H-.08,ze+.02)));
  if(len>5)for(let z=zf+1.5;z<ze-.5;z+=2.6)put(rear,Q.mark,...two(k=>box(.02,.05,.1,k*(W/2+.005),floor-.02,z)));
  // tablica
  const c=document.createElement('canvas');c.width=256;c.height=56;const x=c.getContext('2d');x.fillStyle='#eef0ee';x.fillRect(0,0,256,56);x.fillStyle='#1b3f91';x.fillRect(0,0,26,56);x.fillStyle='#15171a';x.font='700 42px "DIN Alternate","Arial Narrow",Arial,sans-serif';x.textAlign='center';x.fillText('PL 3D 40',142,44);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const plate=new THREE.Mesh(new THREE.PlaneGeometry(.52,.114),new THREE.MeshStandardMaterial({map:tex,roughness:.55}));plate.position.set(0,small?.5:.72,ze-.05);rear.add(plate);
  for(const [g,k] of parts)for(const [m,list] of k)g.add(new THREE.Mesh(merge(list),m));
  /* koła */
  const wheels=[],tyre=(g,z,steers,dual)=>{for(const k of [1,-1]){
    const s=new THREE.Group(),p=new THREE.Group(),w=dual?.58:.31;s.position.set(k*(W/2-w/2-.02),R,z);s.add(p);
    const rub=[at(new THREE.CylinderGeometry(R,R,dual?.27:w,28),dual?k*.155:0,0,0,0,0,Math.PI/2)];if(dual)rub.push(at(new THREE.CylinderGeometry(R,R,.27,28),-k*.155,0,0,0,0,Math.PI/2));
    p.add(new THREE.Mesh(merge(rub),M.rubber));
    const rim=[at(new THREE.CylinderGeometry(R*.56,R*.5,.02,24),k*(w/2+.004),0,0,0,0,k*-Math.PI/2),at(new THREE.CylinderGeometry(R*.2,R*.24,.09,16),k*(w/2+.03),0,0,0,0,k*-Math.PI/2)];
    for(let i=0;i<10;i++){const a=i*Math.PI/5;rim.push(at(new THREE.CylinderGeometry(.018,.018,.04,6),k*(w/2+.02),Math.sin(a)*R*.38,Math.cos(a)*R*.38,0,0,Math.PI/2))}
    p.add(new THREE.Mesh(merge(rim),M.rim));g.add(s);wheels.push({s,p,steers})}};
  tyre(cab,front+(small?1:1.4),true,false);
  if(set){tyre(cab,1.9,false,true);for(let i=0;i<3;i++)tyre(rear,ze-2-i*1.31,false,false)}
  else{tyre(rear,ze-(small?1.3:2.3),false,!small);if(truck.rating>18)tyre(rear,ze-3.65,false,true)}
  /* poświaty, cień, reflektory */
  const glow=glowTexture(),halo=(color,px,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:glow,color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));m.position.set(px,ly,ze+.08);rear.add(m);return m};
  const Hs={stop:two(k=>halo('#ff2418',k*lx,1.1,.6)),left:[halo('#ff9a20',-lx-.18,.8,.55)],right:[halo('#ff9a20',lx+.18,.8,.55)],tail:two(k=>halo('#c01020',k*lx,.8,.4))};
  const st=shadowTexture(),shade=(g,z0,z1)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(W+1.1,z1-z0+1.1),new THREE.MeshBasicMaterial({map:st,transparent:true,opacity:.85,depthWrite:false,fog:false,toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.set(0,.075,(z0+z1)/2);m.renderOrder=-1;g.add(m);return m};
  const shades=set?[shade(cab,front,2.8),shade(rear,zf,ze)]:[shade(cab,front,back)];
  const beam=makeBeam();beam.rotation.x=-Math.PI/2;beam.position.set(0,.13,front-17);cab.add(beam);
  group.traverse(o=>{o.frustumCulled=false});
  const setDetail=on=>{M.paint.clearcoat=on?1:0;M.glass.clearcoat=on?1:0;for(const m of Object.values(M))m.needsUpdate=true};
  const now={stop:0,left:0,right:0,reverse:0,steer:0};let lag=null;const wheelbase=set?ze-3.3:1;
  /** Jak car.update, a dodatkowo heading (rad, w prawo +): naczepa nadąża za ciągnikiem zależnie od drogi, nie czasu. */
  function update(s){
    const k=1-Math.exp(-s.dt*14),dark=s.light.name==='night'||s.light.name==='tunnel',dusk=dark||s.light.name==='golden';
    now.stop+=(s.stop-now.stop)*k;now.reverse+=((s.reverse?1:0)-now.reverse)*k;for(const d of ['left','right'])now[d]+=((s.signal===d&&s.blink?1:0)-now[d])*(1-Math.exp(-s.dt*26));
    const on=(q,c,v)=>{q.emissive.set(c);q.emissiveIntensity=v};
    on(Q.tail,'#b80d1a',dusk?.6:.05);on(Q.stop,'#ff2014',(dusk?.05:0)+now.stop*2.4);on(Q.left,'#ff6a00',now.left*1.8);on(Q.right,'#ff6a00',now.right*1.8);on(Q.reverse,'#eaf2ff',now.reverse*1.6);on(Q.head,'#f4f8ff',dusk?1.5:.35);on(Q.mark,'#ff8a1a',dusk?.9:.05);
    M.tape.emissiveIntensity=dark?.3:.05;M.board.emissiveIntensity=dark?.28:.05;
    for(const h of Hs.stop)h.material.opacity=now.stop*(dark?.5:.28);for(const h of Hs.tail)h.material.opacity=dark?.12:0;for(const d of ['left','right'])Hs[d][0].material.opacity=now[d]*(dark?.55:.3);
    beam.visible=dusk||(s.light.weather?.fog||0)>.5;for(const m of shades)m.material.opacity=dark?.7:.85;
    now.steer+=(clamp(s.steer,-.5,.5)-now.steer)*(1-Math.exp(-s.dt*5));
    for(const w of wheels){w.p.rotation.x-=(s.reverse?-1:1)*s.speed*s.dt/R;if(w.steers)w.s.rotation.y=-now.steer}
    if(set&&s.heading!==undefined){
      const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));if(lag===null||Math.abs(wrap(s.heading-lag))>1.45)lag=s.heading;
      if(!s.reverse)lag+=Math.sin(wrap(s.heading-lag))*Math.min(1,s.speed*s.dt/wheelbase);rear.rotation.y=wrap(s.heading-lag);
    }
    cab.rotation.z=clamp(s.roll,-.03,.03)*.6;
  }
  return {group,update,setDetail,setPaint:v=>M.paint.color.set(v),length:L,height:H};
}
