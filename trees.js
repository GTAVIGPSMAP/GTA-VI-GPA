// Drzewa: liściaste i iglaste o nieregularnych koronach, tam gdzie są w OpenStreetMap, w parkach i lasach.
import * as THREE from 'three';
import {groupItems} from './grid.js?v=67';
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
  const group=new THREE.Group(),crowns=[],cells=[];
  // blisko pełna korona, dalej prostsza bryła: z daleka nie widać różnicy, a karta liczy cztery razy mniej
  const lod=(x,z,near)=>{for(const c of cells){const d=Math.hypot(c.x-x,c.z-z)-c.r,hi=d<near+(c.hi.visible?12:0);c.hi.visible=hi;c.lo.visible=!hi}};
  if(!list.length)return {group,crowns,lod};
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
    const palette=/cone|pine/.test(name)?NEEDLES:name==='airy'?BIRCH:LEAVES,mesh=place(shapeGeo(name),basic({vertexColors:true}),items,palette,shapeGeo(name,0));
    mesh.material.userData.leaves=palette!==NEEDLES;crowns.push(mesh.material);
  }
  return {group,crowns,bark,lod};
}
