// Nawierzchnia: atlas asfaltu i shadery jezdni, farby, znaków i odblasków. Bez świateł three.js i bez śledzenia promieni:
// jeden wspólny zestaw uniformów, w asfalcie dwa odczyty tekstury na piksel.
import * as THREE from 'three';
import {HAZE,LAMPS} from './facade.js?v=100';
let shared=null;
/** Kafel 256×256, bez widocznych krawędzi. R: ziarno kruszywa, G: spękania i łaty, B: plamy (zużycie, kałuże). */
export function asphaltAtlas(){
  if(shared)return shared;
  const n=256,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),img=x.createImageData(n,n),d=img.data;
  let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,grid=k=>{const g=new Float32Array(k*k);for(let i=0;i<g.length;i++)g[i]=rnd();return {k,g}};
  const at=({k,g},u,v)=>{const a=u*k,b=v*k,i=Math.floor(a),j=Math.floor(b),f=a-i,h=b-j,q=f*f*(3-2*f),r=h*h*(3-2*h),p=(m,l)=>g[(l%k)*k+m%k];return (p(i,j)*(1-q)+p(i+1,j)*q)*(1-r)+(p(i,j+1)*(1-q)+p(i+1,j+1)*q)*r};
  const A=grid(128),B=grid(40),C=grid(7),D=grid(17);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n,v=j/n,o=(j*n+i)*4,stone=rnd();d[o]=255*Math.min(1,at(A,u,v)*.55+at(B,u,v)*.25+(stone>.93?.42:stone*.2));d[o+1]=0;d[o+2]=255*(at(C,u,v)*.62+at(D,u,v)*.38);d[o+3]=255}
  // spękania: błądzące linie, zawijane na krawędziach
  for(let k=0;k<5;k++){let a=rnd()*n,b=rnd()*n,w=rnd()*6.28;for(let q=0;q<190;q++){w+=(rnd()-.5)*.7;a+=Math.cos(w);b+=Math.sin(w);const i=((Math.round(a)%n)+n)%n,j=((Math.round(b)%n)+n)%n;d[(j*n+i)*4+1]=235;d[(j*n+(i+1)%n)*4+1]=120}}
  x.putImageData(img,0,0);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=8;return shared=t;
}
// snop reflektorów w płaszczyźnie ziemi: car = pozycja i kierunek auta, power = 0 w dzień
const BEAM=`uniform vec4 car;uniform float power;
  float beam(vec3 p,float far){vec2 q=p.xz-car.xy;float y=dot(q,car.zw),s=q.x*car.w-q.y*car.z;if(y<1.0)return 0.0;float w=1.3+y*.2;return exp(-s*s/(w*w))*smoothstep(1.0,7.0,y)*(1.0-smoothstep(far*.6,far,y))/(1.0+y*y*.0011);}`;
const VERTEX='varying vec3 vC;varying vec3 vP;';
export function driveUniforms(){return {car:{value:new THREE.Vector4(0,0,0,-1)},power:{value:0}}}
/** rich=false (FREE): ziarno i łaty. rich=true (PRO): koleiny, szorstkość, mokra nawierzchnia, odbicia latarni i reflektory. */
export function asphaltMaterial(rich,drive=driveUniforms()){
  const U={atlas:{value:asphaltAtlas()},tint:{value:new THREE.Color('#fff')},sheen:{value:new THREE.Vector4(.7,.76,.85,.12)},eye:{value:new THREE.Vector3(0,6,0)},wet:{value:0},night:{value:0},lamps:{value:Array.from({length:LAMPS},()=>new THREE.Vector4())},...drive};
  return new THREE.ShaderMaterial({side:THREE.DoubleSide,depthWrite:false,vertexColors:true,defines:rich?{RICH:1}:{},uniforms:U,
    vertexShader:VERTEX+'attribute vec3 road;varying vec3 vR;void main(){vC=color;vP=position;vR=road;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:HAZE+BEAM+VERTEX+`uniform sampler2D atlas;uniform vec3 tint;uniform vec4 sheen;uniform vec3 eye;uniform float wet;uniform float night;uniform vec4 lamps[${LAMPS}];varying vec3 vR;
      void main(){
        float d=distance(vP,eye);vec3 V=(eye-vP)/max(d,.001);
        vec3 fine=texture2D(atlas,vP.xz*.39).rgb,wide=texture2D(atlas,vP.zx*.043+.37).rgb;
        float near=1.0-smoothstep(18.0,75.0,d);
        vec3 c=vC*tint*(1.0+(fine.r-.45)*.62*near+(wide.b-.5)*.2);
        c*=1.0-.32*fine.g*near*smoothstep(.52,.75,wide.b);              // spękania tylko w starszych łatach
        float graze=pow(1.0-clamp(V.y,0.0,1.0),9.0);
        #ifdef RICH
          float rut=0.0,seam=0.0;
          if(vR.y>.1){                                                  // vR: metry od lewej krawędzi, szerokość pasa, metry wzdłuż drogi
            float q=vR.x/vR.y,f=fract(q),a=(f-.25)/.1,b=(f-.75)/.1;rut=exp(-a*a)+exp(-b*b);
            float e=min(f,1.0-f)*vR.y;seam=(1.0-smoothstep(.012,.05,e))*near;
            float k=floor(vR.z/43.0),h=fract(sin(k*91.7+floor(q)*37.3)*4375.5),edge=fract(vR.z/43.0)*43.0;
            if(h>.68){float in1=smoothstep(4.0,4.03,edge)*(1.0-smoothstep(4.0+h*22.0,4.03+h*22.0,edge));c*=1.0-.13*in1;} // łata po remoncie
          }
          c*=1.0+rut*(.055+.05*wide.b)-seam*.28;
          float pool=wet*smoothstep(.40,.74,wide.b+rut*.12),rough=clamp(mix(.88-.16*rut,.40,wet)-.2*pool+(fine.r-.5)*.12,.12,1.0);
          c*=1.0-.42*wet;
          vec3 N=normalize(vec3((fine.r-.5)*.22*rough,1.0,(fine.b-.5)*.22*rough));
          float F=.028+.972*pow(1.0-clamp(dot(N,V),0.0,1.0),5.0),gloss=(1.0-rough);
          c+=sheen.rgb*F*gloss*gloss*(.25+1.5*wet)*(1.0-.55*night);
          float cone=beam(vP,62.0)*power;c+=c*vec3(1.0,.93,.8)*cone*2.6;
          if(night>.01)for(int i=0;i<${LAMPS};i++){                                    // rozciągnięte odbicia latarni
            vec3 L=lamps[i].xyz-vP;float far=length(L);vec3 H=normalize(V+L/far);float m=mix(.07,.30,rough),nh=clamp(dot(N,H),.02,1.0),t2=(1.0-nh*nh)/(nh*nh);
            c+=vec3(1.0,.74,.42)*exp(-t2/(m*m))*lamps[i].w*night*(.03+.13*wet)*gloss/(1.0+far*far*.006);
          }
        #endif
        if(snow>.01){                                                     // zima: czarne koleiny, między nimi i przy krawężniku ubity śnieg
          float t=0.0,side=.75;if(vR.y>.1){float f=fract(vR.x/vR.y),a=(f-.25)/.13,b=(f-.75)/.13;t=clamp(exp(-a*a)+exp(-b*b),0.0,1.0);float e=min(f,1.0-f)*vR.y;side=1.0-smoothstep(.1,.75,e);}
          float n1=snowN(vP.xz*.8),n2=snowN(vP.xz*4.3+3.0),k=vR.y>.1?(.12+.50*side)*(1.0-t)*smoothstep(.25,.62,n1*.6+n2*.4+.18*side):.30*smoothstep(.15,.85,n1*.75+n2*.25);
          c*=1.0-.26*snow*(1.0-k);c=mix(c,snowTint*(.60+.22*n2),clamp(k*snow*1.15,0.0,.8));
        }
        c+=sheen.rgb*sheen.a*graze*(.35+.65*wide.b)*(1.0-smoothstep(90.0,260.0,d));
        gl_FragColor=vec4(haze(c,vP),1.0);
        #include <colorspace_fragment>
      }`});
}
/** Farba drogowa: starta tam, gdzie jeżdżą koła, nocą odbija światło reflektorów jak prawdziwa farba z kulkami szklanymi. */
export function paintMaterial(from){
  return new THREE.ShaderMaterial({side:THREE.DoubleSide,depthWrite:false,transparent:true,vertexColors:true,uniforms:from.uniforms,
    vertexShader:VERTEX+'void main(){vC=color;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:HAZE+BEAM+VERTEX+`uniform sampler2D atlas;uniform vec3 tint;uniform float wet;
      void main(){vec3 fine=texture2D(atlas,vP.xz*.39).rgb,wide=texture2D(atlas,vP.zx*.043+.37).rgb;
        float a=smoothstep(.10,.44,fine.r*.62+fine.b*.3+(wide.b-.35)*.55);
        vec3 c=vC*tint*(.84+.22*fine.r)*(1.0-.18*wet);c+=vC*vec3(1.0,.95,.86)*beam(vP,75.0)*power*.9;
        gl_FragColor=vec4(haze(c,vP),mix(.42,.96,a)*(1.0-.30*snow*snowN(vP.xz*1.7)));
        #include <colorspace_fragment>
      }`});
}
/** Znak drogowy: nocą przygaszony, w snopie reflektorów świeci odblaskiem. retro=false: stała, czytelna jasność. */
export function signMaterial(map,tint,drive,haze,retro){
  return new THREE.ShaderMaterial({uniforms:{map:{value:map},tint,...drive,...haze},defines:retro?{RETRO:1}:{},
    vertexShader:'varying vec2 vU;varying vec3 vP;void main(){vU=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:HAZE+BEAM+`uniform sampler2D map;uniform vec3 tint;varying vec2 vU;varying vec3 vP;
      void main(){vec4 t=texture2D(map,vU);if(t.a<.5)discard;
        #ifdef RETRO
          vec3 c=t.rgb*tint*.92+t.rgb*beam(vP,150.0)*power*1.7;
        #else
          vec3 c=t.rgb*max(tint,vec3(.62));
        #endif
        gl_FragColor=vec4(haze(c,vP),1.0);
        #include <colorspace_fragment>
      }`});
}
/** Punkty odblaskowe na barierach: w dzień matowe, nocą zapalają się w światłach auta. */
export function reflectorMaterial(tint,drive,haze){
  return new THREE.ShaderMaterial({side:THREE.DoubleSide,vertexColors:true,uniforms:{tint,...drive,...haze},
    vertexShader:VERTEX+'void main(){vC=color;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:HAZE+BEAM+VERTEX+`uniform vec3 tint;void main(){vec3 c=vC*tint*.6+vC*beam(vP,140.0)*power*3.2;gl_FragColor=vec4(haze(c,vP),1.0);
      #include <colorspace_fragment>
    }`});
}
