// Drzewa: liściaste i iglaste o nieregularnych koronach, tam gdzie są w OpenStreetMap, w parkach i lasach.
import * as THREE from 'three';
import {groupItems} from './grid.js?v=102';
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
const noise3=(x,y,z)=>{const h=(a,b,c)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v)},i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),w=s(z-k),l=(a,b,t)=>a+(b-a)*t;
  return l(l(l(h(i,j,k),h(i+1,j,k),u),l(h(i,j+1,k),h(i+1,j+1,k),u),v),l(l(h(i,j,k+1),h(i+1,j,k+1),u),l(h(i,j+1,k+1),h(i+1,j+1,k+1),u),v),w)};
// korona: kępy liści o nierównym brzegu; kolor zależy od miejsca, nie od trójkąta, więc nie widać ścianek
function crown(blobs,fine=1){
  const pos=[],col=[],ys=blobs.map(b=>b[1]),lo=Math.min(...ys)-1.4,hi=Math.max(...ys)+1.4;
  blobs.forEach(([x,y,z,r,sy],n)=>{
    const p=new THREE.IcosahedronGeometry(fine?r:r*1.1,fine).attributes.position;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i),k=.74+.52*noise3(a*1.7+n*9,b*1.7,c*1.7),X=x+a*k,Y=y+b*k*sy,Z=z+c*k;
      const out=Math.min(1,Math.hypot(X,Z)/2.4),s=.42+.42*(Y-lo)/(hi-lo)+.16*out+.14*(b/r);
      pos.push(X,Y,Z);col.push(s,s,s);
    }
  });
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));out.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return out;
}
// świerk: piętra gałęzi o postrzępionym brzegu
function spruce(){
  const pos=[],col=[];
  for(let t=0;t<5;t++){
    const y=1.1+t*1.02,r=1.75-t*.31,h=1.75,n=11,rim=i=>{const a=(i%n)/n*Math.PI*2+t*.5,k=r*(i%2?.72:1.05);return [Math.cos(a)*k,y+(i%2?.16:-.1),Math.sin(a)*k]};
    for(let i=0;i<n;i++){const a=rim(i),b=rim(i+1);for(const [q,s] of [[a,.5+t*.06],[[0,y+h,0],1+t*.03],[b,.5+t*.06]]){pos.push(...q);col.push(s,s,s)}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g;
}
/** Drzewo liściaste zimą: gałęzie rozchodzące się z pnia. Wysokość i rozpiętość jak u korony, którą zastępuje. */
function bare(name,fine=1){
  const [H,W,up]={round:[6.4,2.1,.75],tall:[7,1.5,1.1],broad:[6.6,2.9,.55],airy:[7.4,1.4,1],column:[8.4,.85,2.2]}[name],pos=[],col=[];let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  const limb=(a,b,r0,r1,shade)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,x=Math.abs(d[1]/l)>.9?[1,0,0]:[0,1,0],u=[d[1]*x[2]-d[2]*x[1],d[2]*x[0]-d[0]*x[2],d[0]*x[1]-d[1]*x[0]],q=Math.hypot(...u)||1,U=u.map(v=>v/q),V=[(d[1]*U[2]-d[2]*U[1])/l,(d[2]*U[0]-d[0]*U[2])/l,(d[0]*U[1]-d[1]*U[0])/l],P=(c,r,i)=>{const g=i*2.0944;return [0,1,2].map(k=>c[k]+(U[k]*Math.cos(g)+V[k]*Math.sin(g))*r)};
    for(let i=0;i<3;i++)for(const v of [P(a,r0,i),P(b,r1,i),P(a,r0,i+1),P(a,r0,i+1),P(b,r1,i),P(b,r1,i+1)]){pos.push(...v);col.push(.42*shade,.34*shade,.28*shade)}};
  const grow=(a,dir,len,r,lvl)=>{const b=[a[0]+dir[0]*len,a[1]+dir[1]*len,a[2]+dir[2]*len];limb(a,b,r,r*.62,.8+rnd()*.35);if(lvl<=0)return;const n=lvl>1?3:fine?4:2;
    for(let i=0;i<n;i++){const t=.45+.55*(i+1)/n,g=rnd()*6.28,k=.75,D=[dir[0]+Math.cos(g)*k,dir[1]+.28*up,dir[2]+Math.sin(g)*k],q=Math.hypot(...D);grow([a[0]+dir[0]*len*t,a[1]+dir[1]*len*t,a[2]+dir[2]*len*t],D.map(v=>v/q),len*(.52+rnd()*.2),r*.48,lvl-1)}};
  const top=H*.62;limb([0,3.2,0],[.08,top,.05],.1,.05,.9);const N=fine?9:7;
  for(let i=0;i<N;i++){const y=2.3+(top-2.3)*(i+.5)/N,g=i*2.4+rnd()*.5,e=W*(1-.35*i/N),D=[Math.cos(g)*e,up*e*(.7+.5*i/N),Math.sin(g)*e],q=Math.hypot(...D);grow([0,y,0],D.map(v=>v/q),Math.min(q*.62,(H-y)*.62),.055,fine?2:1)}
  grow([.08,top,.05],[0,1,0],(H-top)*.55,.05,fine?2:1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g;
}
const LEAVES=['#3c5c2e','#4a6b33','#35502c','#566f3a','#41603a','#5c6b38'],NEEDLES=['#223d2b','#2c4a32'],BIRCH=['#61793d','#6b8245','#587038'];
// kształty koron: [nazwa, geometria, wysokość wzorca]
const geos=new Map(),shapeGeo=(n,d=1)=>{const k=n+d;if(!geos.has(k))geos.set(k,SHAPES[n](d));return geos.get(k).clone()}; // kształt liczony raz, miasto dostaje kopię, którą może zwolnić
const SHAPES={
  round:d=>crown([[0,4.2,0,1.7,.95],[1.15,3.8,.35,1.15,.9],[-1.05,3.9,-.45,1.2,.9],[.15,5.35,-.15,1.2,.9],[.25,3.7,-1.15,1.05,.85],[-.35,3.75,1.1,1.1,.85]],d),
  tall:d=>crown([[0,3.6,0,1.25,1.05],[.55,4.7,.2,1.1,1],[-.5,4.9,-.25,1.05,1],[0,6.1,.05,.95,1.1],[.35,3.1,-.6,.85,.8]],d),
  broad:d=>crown([[0,4.5,0,1.9,1],[1.5,4.0,.3,1.45,1],[-1.45,4.1,.35,1.5,1],[.2,3.9,1.5,1.4,1],[-.1,4.0,-1.5,1.45,1],[.75,5.6,.45,1.35,.95],[-.7,5.7,-.5,1.3,.95]],d),
  airy:d=>crown([[0,3.9,0,.95,1.2],[.5,4.9,.2,.8,1.15],[-.45,4.6,-.3,.8,1.15],[.1,5.9,-.1,.75,1.25],[0,6.9,0,.5,1.3],[-.3,3.2,.5,.6,1]],d),
  column:d=>crown([[0,2.6,0,.85,1.5],[.1,4.2,.1,.95,1.5],[-.1,5.9,0,.85,1.5],[0,7.5,0,.6,1.6]],d),
  pine:d=>crown([[0,5.6,0,1.35,.6],[.95,5.1,.3,.95,.55],[-.9,5.2,-.35,.95,.55],[.1,6.4,0,.95,.6],[-.3,4.6,.8,.6,.5]],d),
  cone:spruce
};
const HIGH={round:6.4,tall:7,broad:6.6,airy:7.5,column:8.4,pine:7,cone:7};
const GENUS={Betula:'airy',Populus:'column',Quercus:'broad',Tilia:'broad',Acer:'round',Aesculus:'broad',Fagus:'broad',Fraxinus:'tall',Pinus:'pine',Larix:'cone',Picea:'cone',Abies:'cone'};
/** Co dane mówią o drzewie: gatunek i wysokość. */
export function treeHint(t){const g=(t.genus||t.species||t.taxon||'').split(' ')[0],h=parseFloat(t.height);return {shape:GENUS[g],tall:h>1.5&&h<45?h:0}}
/** Odmiana korony dla drzewa bez opisu; zależy tylko od miejsca. variety=false: trzy kształty zamiast siedmiu. */
export function shapeOf(t,variety){
  const k=t.k||[t.x,t.z],a=hash(k[0]+7,k[1]);
  if(!variety)return t.needle||/cone|pine/.test(t.shape)?'cone':a<.35?'tall':'round';
  if(t.shape)return t.shape;if(t.needle)return a<.3?'pine':'cone';
  return a<.27?'tall':a<.55?'round':a<.78?'broad':a<.95?'airy':'column';
}
/** list: [{x,z,needle,shape,tall}] → grupa instancji */
export function makeTrees(list,variety=true){
  const group=new THREE.Group(),crowns=[],cells=[],leafy=[],white=new THREE.Color('#fff');let cold=false;
  /** Zima: drzewa liściaste tracą liście, iglaste zostają. */
  const winter=on=>{if(on===cold)return;cold=on;const G=new Map(),geo=(n,d)=>{const k=n+d;if(!G.has(k))G.set(k,bare(n,d));return G.get(k)};
    for(const {name,c} of leafy)for(const [mesh,d] of [[c.hi,1],[c.lo,0]]){mesh.userData.full??=[mesh.geometry,mesh.instanceColor];mesh.geometry=on?geo(name,d):mesh.userData.full[0];mesh.instanceColor=on?null:mesh.userData.full[1]}
    for(const m of crowns)m.needsUpdate=true};
  // blisko pełna korona, dalej prostsza bryła: z daleka nie widać różnicy, a karta liczy cztery razy mniej
  const lod=(x,z,near)=>{for(const c of cells){const d=Math.hypot(c.x-x,c.z-z)-c.r,hi=d<near+(c.hi.visible?12:0);c.hi.visible=hi;c.lo.visible=!hi}};
  if(!list.length)return {group,crowns,lod,winter};
  const trunk=new THREE.CylinderGeometry(.1,.2,3.4,7);trunk.translate(0,1.7,0);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),lean=new THREE.Euler();for(const t of list)t.look=shapeOf(t,variety);
  const place=(geo,mat,all,palette,far=geo)=>{let first=null;for(const items of groupItems(all,130)){
    const hi=put(geo,mat,items,palette),lo=new THREE.InstancedMesh(far,mat,items.length),b=hi.boundingSphere;lo.instanceMatrix=hi.instanceMatrix;lo.instanceColor=hi.instanceColor;lo.boundingSphere=b;lo.visible=false;group.add(lo);
    cells.push({hi,lo,x:b.center.x,z:b.center.z,r:b.radius});first||=hi}return first};
  const put=(geo,mat,items,palette)=>{
    const mesh=new THREE.InstancedMesh(geo,mat,items.length);
    items.forEach((t,i)=>{
      const k=t.k||[t.x,t.z],a=hash(k[0],k[1]),b=hash(k[1],k[0]),s=t.tall?Math.min(2.6,Math.max(.35,t.tall/HIGH[t.look])):.72+b*.55,w=Math.min(s,1.9)*(.88+hash(k[0]+3,k[1]+5)*.26);
      lean.set((b-.5)*.09,a*6.28,(a-.5)*.09);
      mesh.setMatrixAt(i,m.compose(new THREE.Vector3(t.x,0,t.z),q.setFromEuler(lean),new THREE.Vector3(w,s*(t.tall?1:.9+a*.25),w)));
      if(palette)mesh.setColorAt(i,new THREE.Color(palette[a*palette.length|0]));
    });
    mesh.computeBoundingSphere();group.add(mesh);return mesh;
  };
  const basic=o=>new THREE.MeshBasicMaterial({fog:false,toneMapped:false,...o});
  const bark=basic({color:'#5c4636'});place(trunk,bark,list,null,new THREE.CylinderGeometry(.1,.2,3.4,4,1,true).translate(0,1.7,0));
  for(const name of Object.keys(SHAPES)){
    const items=list.filter(t=>t.look===name);if(!items.length)continue;
    const palette=/cone|pine/.test(name)?NEEDLES:name==='airy'?BIRCH:LEAVES,from=cells.length,mesh=place(shapeGeo(name),basic({vertexColors:true}),items,palette,shapeGeo(name,0));
    mesh.material.userData.leaves=palette!==NEEDLES;crowns.push(mesh.material);if(palette!==NEEDLES)for(const c of cells.slice(from))leafy.push({name,c});
  }
  return {group,crowns,bark,lod,winter};
}
