// Zegar na wieży: rzymskie cyfry, prawdziwa godzina i pomarańczowe podświetlenie po zmroku.
import * as THREE from 'three';
export const ROMAN=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
/** Godzina w Polsce, niezależnie od ustawień telefonu. */
export function towerTime(date=new Date()){const p=Object.fromEntries(parts.formatToParts(date).map(x=>[x.type,+x.value]));return {h:p.hour,m:p.minute}}
/** Kąty wskazówek w radianach od godziny dwunastej, zgodnie z ruchem zegara. */
export const hands=({h,m})=>({hour:((h%12)+m/60)/12*Math.PI*2,minute:m/60*Math.PI*2});
export function drawClock(x,size,time,lit){
  const c=size/2,ink=lit?'#2a1204':'#26272a',R=c*.93;x.save();x.clearRect(0,0,size,size);
  if(lit){const g=x.createRadialGradient(c,c,size*.04,c,c,size*.7);g.addColorStop(0,'#ffd48a');g.addColorStop(.55,'#ffab3d');g.addColorStop(1,'#f07d12');x.fillStyle=g}else x.fillStyle='#e6e4dc';
  x.beginPath();x.arc(c,c,size*.485,0,7);x.fill();x.strokeStyle=ink;x.lineWidth=size*.024;x.beginPath();x.arc(c,c,size*.484,0,7);x.stroke(); // okrągła tarcza, rogi przezroczyste
  x.translate(c,c);x.fillStyle=ink;x.textAlign='center';x.textBaseline='middle';
  for(let i=0;i<60;i++){const a=i*Math.PI/30,r=R*.97,l=i%5?.035:.075;x.lineWidth=size*(i%5?.006:.014);x.beginPath();x.moveTo(Math.sin(a)*r,-Math.cos(a)*r);x.lineTo(Math.sin(a)*(r-size*l),-Math.cos(a)*(r-size*l));x.stroke()}
  x.font=`700 ${Math.round(size*.115)}px Georgia,"Times New Roman",serif`;
  ROMAN.forEach((t,i)=>{const a=i*Math.PI/6,r=R*.71;x.fillText(t,Math.sin(a)*r,-Math.cos(a)*r)}); // cyfry prosto, żeby dało się je czytać z ulicy
  const {hour,minute}=hands(time);x.lineCap='round';
  for(const [a,len,w] of [[hour,.44,.052],[minute,.74,.034]]){x.lineWidth=size*w;x.beginPath();x.moveTo(-Math.sin(a)*R*.12,Math.cos(a)*R*.12);x.lineTo(Math.sin(a)*R*len,-Math.cos(a)*R*len);x.stroke()}
  x.beginPath();x.arc(0,0,size*.036,0,7);x.fill();x.restore();
}
let glow=null;
function glowTexture(){
  if(glow)return glow;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);
  g.addColorStop(0,'rgba(255,170,70,.85)');g.addColorStop(.35,'rgba(255,140,40,.38)');g.addColorStop(1,'rgba(255,110,10,0)');x.fillStyle=g;x.fillRect(0,0,64,64);glow=new THREE.CanvasTexture(c);glow.colorSpace=THREE.SRGBColorSpace;return glow;
}
/** faces: [{p:[x,y,z], n:[nx,nz]}], size: bok tarczy w metrach. */
export function createClock(faces,size=2){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const x=canvas.getContext('2d'),map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const quads=(half,off)=>{const pos=[],uv=[],idx=[];faces.forEach(({p,n},i)=>{const r=[n[1],-n[0]];for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(p[0]+r[0]*a*half+n[0]*off,p[1]+b*half,p[2]+r[1]*a*half+n[1]*off);uv.push((a+1)/2,(b+1)/2)}const k=i*4;idx.push(k,k+1,k+2,k,k+2,k+3)});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);return g};
  const face=new THREE.Mesh(quads(size/2,.12),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,toneMapped:false,side:THREE.DoubleSide}));
  const halo=new THREE.Mesh(quads(size*1.45,.07),new THREE.MeshBasicMaterial({map:glowTexture(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false,side:THREE.DoubleSide}));
  const group=new THREE.Group();group.add(face,halo);halo.renderOrder=1;face.renderOrder=2;face.frustumCulled=halo.frustumCulled=false;halo.visible=false;let shown='',lit=false,tint='#ffffff';
  const draw=()=>{const t=towerTime(),k=t.h+':'+t.m+lit;if(k===shown)return false;shown=k;drawClock(x,256,t,lit);map.needsUpdate=true;return true};draw();
  return {group,tick:draw,due:()=>{const t=towerTime();return t.h+':'+t.m+lit!==shown},
    /** o zmierzchu i w nocy świeci własnym światłem, w dzień przyjmuje barwę otoczenia */
    setLight(on,day='#ffffff'){lit=on;tint=on?'#ffffff':day;face.material.color.set(tint);halo.visible=on;draw()},
    dispose(){map.dispose()}};
}
