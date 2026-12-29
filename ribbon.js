// Wstęga trasy: półprzezroczysta, z obrysem, poświatą i strzałkami płynącymi w kierunku jazdy.
import * as THREE from 'three';
export function makeRibbon(){
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{time:{value:0},color:{value:new THREE.Color('#ff3d9e')},edge:{value:new THREE.Color('#ffd1ea')}},
    vertexShader:`attribute float across;attribute float along;varying float vA;varying float vS;
      void main(){vA=across;vS=along;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform float time;uniform vec3 color;uniform vec3 edge;varying float vA;varying float vS;
      void main(){
        float a=abs(vA);
        float core=1.0-smoothstep(.52,.56,a);
        float line=smoothstep(.50,.54,a)*(1.0-smoothstep(.60,.64,a));
        float glow=(1.0-smoothstep(.62,1.0,a))*(1.0-core)*.28;
        float s=fract((vS+a*1.6-time*5.0)/8.0);
        float chevron=core*smoothstep(.0,.04,s)*(1.0-smoothstep(.13,.17,s))*(1.0-smoothstep(.34,.46,a));
        vec3 c=mix(mix(color,edge,line),vec3(1.0),chevron*.85);
        float rim=smoothstep(.60,.64,a)*(1.0-smoothstep(.70,.74,a));
        c=mix(c,vec3(.12,.02,.08),rim);
        float alpha=max(core*.62+line*.95+glow+chevron*.35,rim*.7);
        alpha*=smoothstep(0.0,6.0,vS)*(1.0-smoothstep(380.0,500.0,vS));
        gl_FragColor=vec4(c,alpha);
      }`});
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);mesh.frustumCulled=false;
  /** pts: [[x,z]] w metrach od kotwicy; lane: odsunięcie na prawo */
  function set(pts,lane=0,width=3){
    const pos=[],across=[],along=[],idx=[];let run=0;
    for(let i=0;i<pts.length;i++){
      const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,r=[-(b[1]-a[1])/l,(b[0]-a[0])/l];
      if(i)run+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
      for(const k of [-1,1]){pos.push(pts[i][0]+r[0]*(lane+k*width/2),.22,pts[i][1]+r[1]*(lane+k*width/2));across.push(k);along.push(run)}
      if(i){const n=i*2;idx.push(n-2,n-1,n,n-1,n+1,n)}
    }
    mesh.geometry.dispose();
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('across',new THREE.Float32BufferAttribute(across,1));g.setAttribute('along',new THREE.Float32BufferAttribute(along,1));
    g.setIndex(idx);mesh.geometry=g;
  }
  return {mesh,set,tick:t=>material.uniforms.time.value=t};
}
