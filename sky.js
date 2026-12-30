// Niebo i horyzont: gradient, miękkie chmury i trzy warstwy mgły, w których teren znika bez ostrej krawędzi.
// Jeden czworokąt na cały ekran, bez tekstur; pod horyzontem rysuje tylko cienki pas mgły.
import * as THREE from 'three';
export function makeSky(){
  const u={inv:{value:new THREE.Matrix4()},eye:{value:new THREE.Vector3()},low:{value:new THREE.Color('#cfdbe8')},mid:{value:new THREE.Color('#8fb4dc')},top:{value:new THREE.Color('#5c92d0')},sun:{value:new THREE.Color('#fff')},cover:{value:.3},night:{value:0},time:{value:0},detail:{value:1},drift:{value:new THREE.Vector2()}};
  const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,depthTest:true,
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,.999999,1.0);}',
    fragmentShader:`precision highp float;uniform mat4 inv;uniform vec3 eye,low,mid,top,sun;uniform float cover,night,time,detail;uniform vec2 drift;varying vec2 p;
      float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec4 a=inv*vec4(p,-.5,1.0),b=inv*vec4(p,.5,1.0);vec3 d=b.xyz/b.w-a.xyz/a.w;
        vec4 c=inv*vec4(0.0,0.0,.5,1.0);if(dot(d,c.xyz/c.w-eye)<0.0)d=-d;d=normalize(d);
        float e=d.y;                                  // sinus kąta nad horyzontem
        if(e<-.075)discard;
        vec3 col=mix(low,mid,smoothstep(.02,.24,e));col=mix(col,top,smoothstep(.2,.75,e));
        // chmury: płaska warstwa wysoko nad autem, przy horyzoncie zlewa się z mgłą
        if(detail>.5&&e>.03){
          vec2 q=d.xz/(e+.09)*.9+drift+time*.004;
          float f=n(q)*.55+n(q*2.3+7.0)*.3+n(q*5.1+19.0)*.15,k=smoothstep(.80-cover*.62,1.02-cover*.42,f)*smoothstep(.03,.2,e);
          col=mix(col,mix(mix(low,sun,.45),low*.82,cover*.7),k*(.62+.25*cover)*(1.0-.75*night));
        }
        // warstwy mgły: przy ziemi gęsta, wyżej coraz rzadsza
        float haze=.60*exp(-max(e,0.0)*42.0)+.28*exp(-max(e,0.0)*15.0)+.12*exp(-max(e,0.0)*6.0);col=mix(col,low,haze);
        float al=e>0.0?mix(1.0,.55,night*smoothstep(.12,.5,e)):smoothstep(-.075,-.004,e);
        gl_FragColor=vec4(col+(h(gl_FragCoord.xy)-.5)/255.0,al*al);
        #include <colorspace_fragment>
      }`});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);mesh.frustumCulled=false;
  return {mesh,setLight(l){u.low.value.set(l.fog.color);u.mid.value.set(l.fog['high-color']);u.top.value.set(l.fog['space-color']);u.sun.value.set(l.name==='golden'?'#ffd9b0':l.name==='night'?'#3a4258':'#ffffff');u.night.value=l.name==='night'?1:0;u.cover.value=l.weather?l.weather.cloud:.32},
    /** M: pełna macierz widoku (metry → ekran), eye: oko kamery w tych samych metrach, offset: gdzie auto jest w świecie, żeby chmury nie jechały z nami. */
    update(M,eye,seconds,detail,offset){u.inv.value.copy(M).invert();u.eye.value.copy(eye);u.time.value=seconds;u.detail.value=detail;u.drift.value.set(offset[0],offset[1])}};
}
