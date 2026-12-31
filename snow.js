// Padający śnieg: tylko gdy zima jest włączona, a pogoda naprawdę podaje śnieg. Jedna siatka punktów, bez tekstur.
import * as THREE from 'three';
const N=520,B=34; // płatki w sześcianie 34 m wokół auta, zawijane, więc zostają w świecie, gdy jedziemy
export function makeSnow(){
  const p=new Float32Array(N*3),g=new THREE.BufferGeometry();for(let i=0;i<p.length;i++)p[i]=Math.random()*B;g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const u={off:{value:new THREE.Vector3()},px:{value:20},tint:{value:new THREE.Color('#fff')},time:{value:0}};
  const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`uniform vec3 off;uniform float px,time;varying float vA;void main(){vec3 q=position+vec3(sin(time*.8+position.y)*.5,-time*1.5*(.7+.6*fract(position.x*7.3)),cos(time*.6+position.x)*.5)-off;q=mod(q,${B}.0)-vec3(${B/2}.0,1.0,${B/2}.0);
      vec4 c=projectionMatrix*modelViewMatrix*vec4(q,1.0);gl_Position=c;float s=px*(.5+.6*fract(position.z*5.1))/max(c.w,1.0);gl_PointSize=clamp(s,1.0,9.0);vA=.75*smoothstep(3.0,6.0,c.w)*(1.0-smoothstep(20.0,36.0,c.w));}`,
    fragmentShader:`uniform vec3 tint;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.0;gl_FragColor=vec4(tint,vA*(1.0-smoothstep(.35,1.0,r)));
      #include <colorspace_fragment>
    }`});
  const mesh=new THREE.Points(g,m);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=5;
  /** x, z: położenie auta w metrach; heading [rad]: siatka stoi względem świata, choć auto skręca. */
  return {mesh,update({on,x,z,dt,px,night}){mesh.visible=on;if(!on)return;u.time.value=(u.time.value+dt)%6000;u.off.value.set(x%B,0,z%B);u.px.value=px;u.tint.value.set(night?'#8d94a6':'#ffffff')}};
}
