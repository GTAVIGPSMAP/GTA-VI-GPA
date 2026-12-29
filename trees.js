// Drzewa: liściaste i iglaste o nieregularnych koronach, tam gdzie są w OpenStreetMap, w parkach i lasach.
import * as THREE from 'three';
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
const noise3=(x,y,z)=>{const h=(a,b,c)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v)},i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),w=s(z-k),l=(a,b,t)=>a+(b-a)*t;
  return l(l(l(h(i,j,k),h(i+1,j,k),u),l(h(i,j+1,k),h(i+1,j+1,k),u),v),l(l(h(i,j,k+1),h(i+1,j,k+1),u),l(h(i,j+1,k+1),h(i+1,j+1,k+1),u),v),w)};
// korona: kępy liści o nierównym brzegu; kolor zależy od miejsca, nie od trójkąta, więc nie widać ścianek
function crown(blobs){
  const pos=[],col=[],ys=blobs.map(b=>b[1]),lo=Math.min(...ys)-1.4,hi=Math.max(...ys)+1.4;
  blobs.forEach(([x,y,z,r,sy],n)=>{
    const p=new THREE.IcosahedronGeometry(r,1).attributes.position;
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
const LEAVES=['#3c5c2e','#4a6b33','#35502c','#566f3a','#41603a','#5c6b38'],NEEDLES=['#223d2b','#2c4a32'];
/** list: [{x,z,needle}] → grupa instancji */
export function makeTrees(list){
  const group=new THREE.Group(),crowns=[];
  if(!list.length)return {group,crowns};
  const round=crown([[0,4.2,0,1.7,.95],[1.15,3.8,.35,1.15,.9],[-1.05,3.9,-.45,1.2,.9],[.15,5.35,-.15,1.2,.9],[.25,3.7,-1.15,1.05,.85],[-.35,3.75,1.1,1.1,.85]]);
  const tall=crown([[0,3.6,0,1.25,1.05],[.55,4.7,.2,1.1,1],[-.5,4.9,-.25,1.05,1],[0,6.1,.05,.95,1.1],[.35,3.1,-.6,.85,.8]]);
  const cone=spruce(),trunk=new THREE.CylinderGeometry(.1,.2,3.4,7);trunk.translate(0,1.7,0);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  const place=(geo,mat,items,palette)=>{
    if(!items.length)return null;
    const mesh=new THREE.InstancedMesh(geo,mat,items.length);
    items.forEach((t,i)=>{
      const k=t.k||[t.x,t.z],a=hash(k[0],k[1]),s=.72+hash(k[1],k[0])*.55;
      mesh.setMatrixAt(i,m.compose(new THREE.Vector3(t.x,0,t.z),q.setFromAxisAngle(up,a*6.28),new THREE.Vector3(s,s*(.9+a*.25),s)));
      if(palette)mesh.setColorAt(i,new THREE.Color(palette[a*palette.length|0]));
    });
    mesh.frustumCulled=false;group.add(mesh);return mesh;
  };
  const slim=t=>{const k=t.k||[t.x,t.z];return hash(k[0]+7,k[1])<.35};
  const basic=o=>new THREE.MeshBasicMaterial({fog:false,toneMapped:false,...o});
  const bark=basic({color:'#5c4636'});place(trunk,bark,list);
  for(const [geo,items,palette] of [[round,list.filter(t=>!t.needle&&!slim(t)),LEAVES],[tall,list.filter(t=>!t.needle&&slim(t)),LEAVES],[cone,list.filter(t=>t.needle),NEEDLES]]){
    const mesh=place(geo,basic({vertexColors:true}),items,palette);if(mesh){mesh.material.userData.leaves=palette===LEAVES;crowns.push(mesh.material)}
  }
  return {group,crowns,bark};
}
