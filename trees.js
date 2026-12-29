// Drzewa: liściaste i iglaste o nieregularnych koronach, tam gdzie są w OpenStreetMap, w parkach i lasach.
import * as THREE from 'three';
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
// korona z kilku poszarpanych brył, jaśniejsza od góry
function crown(blobs){
  const pos=[],col=[];
  blobs.forEach(([x,y,z,r,sy],n)=>{
    const g=new THREE.IcosahedronGeometry(r,1).toNonIndexed(),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const vx=p.getX(i),vy=p.getY(i),vz=p.getZ(i),k=.78+.44*hash(Math.round(vx*97)+n,Math.round((vy*89+vz*83)));
      const Y=y+vy*k*sy;pos.push(x+vx*k,Y,z+vz*k);
      const s=Math.max(.45,Math.min(1.15,.6+(Y-y)/(r*2)+.25+hash(i,n)*.18));col.push(s,s,s);
    }
  });
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));out.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return out;
}
const LEAVES=['#3c5c2e','#4a6b33','#35502c','#566f3a','#41603a','#5c6b38'],NEEDLES=['#223d2b','#2c4a32'];
/** list: [{x,z,needle}] → grupa instancji */
export function makeTrees(list){
  const group=new THREE.Group(),crowns=[];
  if(!list.length)return {group,crowns};
  const leafy=crown([[0,4.3,0,1.9,1],[1.1,3.7,.4,1.2,.9],[-1,3.9,-.5,1.3,.9],[.1,5.5,-.2,1.2,.9]]);
  const cone=new THREE.ConeGeometry(1.7,5.2,9).toNonIndexed();cone.translate(0,4.1,0);
  cone.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:cone.attributes.position.count},(_,i)=>{const s=.7+(cone.attributes.position.getY(i)-1.5)/12;return [s,s,s]}).flat(),3));
  const trunk=new THREE.CylinderGeometry(.13,.22,3,6);trunk.translate(0,1.5,0);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  const place=(geo,mat,items,palette)=>{
    if(!items.length)return null;
    const mesh=new THREE.InstancedMesh(geo,mat,items.length);
    items.forEach((t,i)=>{
      const a=hash(t.x,t.z),s=.65+hash(t.z,t.x)*.8;
      mesh.setMatrixAt(i,m.compose(new THREE.Vector3(t.x,0,t.z),q.setFromAxisAngle(up,a*6.28),new THREE.Vector3(s,s*(.9+a*.25),s)));
      if(palette)mesh.setColorAt(i,new THREE.Color(palette[a*palette.length|0]));
    });
    mesh.frustumCulled=false;group.add(mesh);return mesh;
  };
  const basic=o=>new THREE.MeshBasicMaterial({fog:false,toneMapped:false,...o});
  const bark=basic({color:'#5c4636'});place(trunk,bark,list);
  for(const [geo,items,palette] of [[leafy,list.filter(t=>!t.needle),LEAVES],[cone,list.filter(t=>t.needle),NEEDLES]]){
    const mesh=place(geo,basic({vertexColors:true}),items,palette);if(mesh)crowns.push(mesh.material);
  }
  return {group,crowns,bark};
}
