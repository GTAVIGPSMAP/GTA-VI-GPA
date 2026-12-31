// Widok przez kamerę dla pieszych: obraz z tylnego aparatu, a na nim świetliste strzałki ułożone na chodniku.
// Safari na iPhonie nie udostępnia stronom ARKit, więc wysokość telefonu przyjmujemy na sztywno (1,45 m), a kierunek bierzemy z czujników.
// Obraz z kamery nie jest zapisywany ani wysyłany: trafia tylko do elementu <video>.
import * as THREE from 'three';
import {aheadPath,lookOf,createNorth,declination,fovOf,hintOf,wrap,kindOf,local} from './arpath.js?v=76';
import {initStops} from './arstops.js?v=76';
const D=Math.PI/180,EYE=1.45,GAP=1.9,SIZE=.66,COUNT=20;
/** Płaska strzałka „w górę karty”: linia środkowa o stałej szerokości i grot na końcu. */
function arrowShape(kind){
  const P={straight:[[0,-1],[0,.35]],right:[[-.45,-1],[-.45,.05],[-.33,.33],[-.05,.45],[.25,.45]],'slight-right':[[-.25,-1],[-.25,-.25],[.25,.4]],uturn:[[.5,-1],[.5,.2],[.35,.55],[0,.7],[-.35,.55],[-.5,.2],[-.5,-.25]]}[kind.replace('left','right')]||[[0,-1],[0,.35]],w=.19,L=[],R=[];
  P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/l*w,(b[0]-a[0])/l*w];L.push([p[0]+n[0],p[1]+n[1]]);R.push([p[0]-n[0],p[1]-n[1]])});
  const e=P.at(-1),f=P.at(-2),l=Math.hypot(e[0]-f[0],e[1]-f[1]),u=[(e[0]-f[0])/l,(e[1]-f[1])/l],n=[-u[1],u[0]],head=[[e[0]+n[0]*.48,e[1]+n[1]*.48],[e[0]+u[0]*.62,e[1]+u[1]*.62],[e[0]-n[0]*.48,e[1]-n[1]*.48]],m=/left/.test(kind)?-1:1,all=[...L,...head,...R.reverse()].map(p=>new THREE.Vector2(p[0]*m,p[1]));
  return new THREE.Shape(m<0?all.reverse():all);
}
const GLOW=`varying vec3 vP;varying float vD;uniform float time;uniform vec3 tint;uniform float power;`;
const holo=(tint,extra='')=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:{value:0},tint:{value:new THREE.Color(tint)},power:{value:1}},
  vertexShader:`varying vec3 vP;varying float vD;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.0);vD=-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader:GLOW+`void main(){float scan=.86+.14*sin(vP.y*46.0-time*5.0);vec3 c=mix(tint,vec3(1.0),.02+.16*smoothstep(-.9,1.0,vP.y))*scan;float a=power*.94;${extra}gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
  }`});
const label=()=>{const c=document.createElement('canvas');c.width=512;c.height=192;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false}));s.scale.set(2,.75,1);let was='';
  return {s,set(big,small=''){const k=big+'|'+small;if(k===was)return;was=k;const x=c.getContext('2d');x.clearRect(0,0,512,192);x.textAlign='center';x.lineJoin='round';x.strokeStyle='rgba(6,16,28,.85)';x.fillStyle='#fff';for(const [txt,size,y] of [[big,96,small?84:120],[small,48,158]])if(txt){x.font=`800 ${size}px -apple-system,"SF Pro Display",Roboto,sans-serif`;x.lineWidth=size/6;x.strokeText(txt,256,y,500);x.fillText(txt,256,y,500)}t.needsUpdate=true}}};

/** state(): {route,at,pos,step,turnAt,left,name,heading} albo null; fmt: metry → napis; onChange(on). */
/** Tabliczka nad przystankiem: rodzaj, nazwa i odległość. */
const plate=()=>{const c=document.createElement('canvas');c.width=512;c.height=208;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false}));s.center.set(.5,0);s.renderOrder=7;s.visible=false;let was='';
  return {s,set(kind,name,dist,on){const k=[kind,name,dist,on].join('|');if(k===was)return;was=k;const x=c.getContext('2d');x.clearRect(0,0,512,208);x.fillStyle=on?'#0a86ff':'rgba(9,24,40,.86)';x.strokeStyle='#fff';x.lineWidth=on?8:5;x.beginPath();x.roundRect(8,8,496,150,26);x.fill();x.stroke();x.beginPath();x.moveTo(232,158);x.lineTo(256,198);x.lineTo(280,158);x.closePath();x.fill();
    x.fillStyle='#fff';x.textBaseline='middle';x.textAlign='left';x.font='800 40px -apple-system,Roboto,sans-serif';x.fillText(kind,30,50);x.textAlign='right';x.fillText(dist,482,50);x.textAlign='center';x.font='700 50px -apple-system,Roboto,sans-serif';x.fillText(name,256,112,460);t.needsUpdate=true}}};

export function initAR({state,say,fmt,onChange,icon,transit}){
  const el=document.createElement('div');el.id='ar';el.hidden=true;
  el.innerHTML=`<video playsinline muted autoplay></video><canvas></canvas><div id="arTop"><div id="arHint" role="status" hidden><i></i><span></span></div><div id="arTip"></div></div>`;
  document.getElementById('map').after(el);
  const video=el.querySelector('video'),canvas=el.querySelector('canvas'),hint=el.querySelector('#arHint'),tip=el.querySelector('#arTip');
  const stops=initStops({host:el.querySelector('#arTop'),transit,fmt});
  let on=false,busy=false,stream=null,G=null,ori=null,north=createNorth(),time=0,drag=null,wanted=0,hintKind='';
  function build(){
    const r=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'}),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,1,.1,120);r.setClearColor(0,0);
    // strzałki na ziemi: jedna siatka, wiele kopii
    const s=new THREE.Shape();for(const [i,p] of [[0,.62],[.62,0],[.62,-.42],[0,.2],[-.62,-.42],[-.62,0]].entries())s[i?'lineTo':'moveTo'](...p);s.closePath();
    const flat=g=>{g.rotateX(-Math.PI/2);return g},body=flat(new THREE.ShapeGeometry(s)),grow=body.clone();{const a=grow.attributes.position;for(let i=0;i<a.count;i++){a.setX(i,a.getX(i)*1.19);a.setZ(i,(a.getZ(i)+.1)*1.24-.1)}}
    const mat=(col,lift)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,uniforms:{tint:{value:new THREE.Color(col)},time:{value:0},op:{value:lift?1:.9}},
      vertexShader:`varying float vD,vI;void main(){vI=float(gl_InstanceID);vec4 m=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0);vD=length(m.xyz);gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying float vD,vI;uniform vec3 tint;uniform float time,op;void main(){float wave=${lift?'.80+.20*sin(time*4.2-vI*.75)':'1.0'};float a=op*wave*smoothstep(1.9,3.2,vD)*(1.0-smoothstep(24.0,40.0,vD));gl_FragColor=vec4(tint*${lift?'(.8+.35*wave)':'1.0'},a);
      #include <colorspace_fragment>
      }`});
    const floor=[[grow,mat('#ffffff',0)],[body,mat('#0a86ff',1)]].map(([g,m],i)=>{const q=new THREE.InstancedMesh(g,m,COUNT);q.frustumCulled=false;q.renderOrder=i;scene.add(q);return q});
    // znak skrętu: strzałka stojąca nad ziemią, zawsze przodem do pieszego
    const sign=new THREE.Group(),blue=holo('#0a86ff'),edge=new THREE.LineBasicMaterial({color:'#ffffff',transparent:true,depthTest:false}),back=new THREE.MeshBasicMaterial({color:'#04263f',transparent:true,opacity:.55,depthTest:false,depthWrite:false}),shapes={};blue.depthTest=false;
    for(const k of ['straight','right','left','slight-right','slight-left','uturn']){const q=new THREE.Group(),sh=arrowShape(k),b=new THREE.ShapeGeometry(sh),m1=new THREE.Mesh(b,back),m2=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.16,bevelEnabled:false}),blue),e=new THREE.LineSegments(new THREE.EdgesGeometry(b),edge);m1.position.set(.05,-.05,-.05);m1.scale.setScalar(1.06);e.position.z=.17;m1.renderOrder=3;m2.renderOrder=4;e.renderOrder=5;q.add(m1,m2,e);q.visible=false;sign.add(q);shapes[k]=q}
    const text=label();text.s.position.set(0,1.62,.2);text.s.renderOrder=6;sign.add(text.s);scene.add(sign);
    // cel: słup światła, pierścienie na ziemi i nazwa
    const goal=new THREE.Group(),green=holo('#35e08a','a*=.55*(1.0-smoothstep(-2.0,6.5,vP.y));');green.depthTest=false;const beam=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,9,28,1,true),green);beam.position.y=4.5;beam.renderOrder=2;const rings=[0,1,2].map(()=>{const m=new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:'#35e08a',transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.renderOrder=2;goal.add(m);return m}),name=label();name.s.position.y=2.6;name.s.renderOrder=6;goal.add(beam,name.s);scene.add(goal);
    const plates=[0,1,2,3,4].map(plate);for(const p of plates)scene.add(p.s);
    G={r,scene,cam,plates,floor,sign,shapes,text,goal,rings,name,mats:[floor[0].material,floor[1].material,blue,green]};
  }
  const size=()=>{if(!G)return;const w=innerWidth,h=innerHeight;G.r.setPixelRatio(Math.min(2,devicePixelRatio||1));G.r.setSize(w,h,false);G.cam.aspect=w/h;G.cam.fov=fovOf({vw:video.videoWidth||720,vh:video.videoHeight||1280,w,h});G.cam.updateProjectionMatrix()};
  addEventListener('resize',()=>{if(on)setTimeout(size,250)});video.addEventListener('loadedmetadata',size);
  /* czujniki */
  const onOri=e=>{if(e.alpha===null||e.beta===null)return;ori={a:e.alpha,b:e.beta,g:e.gamma||0};const s=state(),dec=declination(s?.pos?.[0]??19);
    if(e.webkitCompassHeading>=0)north.compass({heading:e.webkitCompassHeading+dec,alpha:e.alpha,beta:e.beta,gamma:e.gamma,accuracy:e.webkitCompassAccuracy});
    else if(e.absolute)north.compass({heading:((360-e.alpha)%360+360+dec)%360,alpha:e.alpha,beta:e.beta,gamma:e.gamma})};
  const listen=add=>{for(const t of ['deviceorientation','deviceorientationabsolute'])(add?addEventListener:removeEventListener)(t,onOri)};
  /* przesunięcie palcem poprawia kierunek, gdy kompas kłamie */
  canvas.addEventListener('pointerdown',e=>{drag=e.clientX;canvas.setPointerCapture?.(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(drag===null||!G)return;const f=2*Math.atan(Math.tan(G.cam.fov*D/2)*G.cam.aspect)/D;north.nudge(-(e.clientX-drag)/innerWidth*f,Date.now());drag=e.clientX;tip.hidden=true});for(const t of ['pointerup','pointercancel'])canvas.addEventListener(t,()=>{drag=null});

  async function open(){
    if(on||busy)return;busy=true;const ask=++wanted;
    try{
      if(!navigator.mediaDevices?.getUserMedia){say('Ta przeglądarka nie udostępnia kamery',true);return}
      // iPhone pyta o czujniki tylko bezpośrednio po dotknięciu, dlatego to musi być pierwsze
      const D0=window.DeviceOrientationEvent;if(D0?.requestPermission){let ok='denied';try{ok=await D0.requestPermission()}catch(e){}if(ok!=='granted'){say('Bez zgody na ruch i orientację nie wiem, gdzie patrzysz. Zamknij kartę i otwórz ją ponownie, aby zapytać jeszcze raz',true);return}}
      say('Włączam kamerę…');let got;
      try{got=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}})}
      catch(e){say(e.name==='NotAllowedError'?'Brak zgody na kamerę. Włącz ją w ustawieniach tej witryny w przeglądarce':'Nie mogę uruchomić kamery: '+(e.message||e.name),true);return}
      if(ask!==wanted){got.getTracks().forEach(t=>t.stop());return}
      stream=got;stream.getVideoTracks()[0]?.addEventListener?.('ended',()=>close());video.srcObject=stream;video.play?.().catch(()=>{});
      if(!G)build();north=createNorth();ori=null;raw=null;was=false;hintKind='';hint.hidden=true;stops.reset();listen(true);on=true;el.hidden=false;document.body.classList.add('ar');size();
      tip.hidden=false;tip.textContent=state()?.route?'Strzałki obok chodnika? Przesuń je palcem w bok.':'Skieruj telefon na przystanek, a zobaczysz odjazdy.';setTimeout(()=>{tip.hidden=true},9000);
      say('Patrz na drogę, nie tylko w ekran. Przed jezdnią opuść telefon.',true);setTimeout(()=>{if(on)say('')},6000);onChange?.(true);
    }finally{busy=false}
  }
  function close(){wanted++;if(!on)return;on=false;listen(false);stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;el.hidden=true;document.body.classList.remove('ar');onChange?.(false)}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});

  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),q1=new THREE.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2),q0=new THREE.Quaternion(),Z=new THREE.Vector3(0,0,1),Y=new THREE.Vector3(0,1,0),one=new THREE.Vector3(SIZE,1,SIZE),V=new THREE.Vector3();
  // surowy odczyt GPS, wygładzony: tylko do oceny, czy pieszy stoi obok trasy
  let raw=null,was=false;const spot=(s,dt)=>{const p=s.raw||s.pos,k=1-Math.exp(-dt*1.2);if(!raw||Math.hypot(raw[0]-p[0],raw[1]-p[1])>4e-4)raw=p.slice();raw=[raw[0]+(p[0]-raw[0])*k,raw[1]+(p[1]-raw[1])*k];return raw};
  function tick(dt){
    if(!on||!G)return;time+=dt;const s=state();if(!s){close();return}
    const {cam,floor,sign,goal}=G,look=ori?lookOf(ori.a,ori.b,ori.g):{yaw:s.heading,pitch:0},off=ori?north.ready?north.offset:wrap(s.heading-look.yaw):0;
    if(ori){E.set(ori.b*D,ori.a*D,-ori.g*D,'YXZ');Q.setFromEuler(E).multiply(q1).multiply(q0.setFromAxisAngle(Z,-(screen.orientation?.angle??window.orientation??0)*D));cam.quaternion.copy(q0.setFromAxisAngle(Y,-off*D)).multiply(Q)}else cam.quaternion.setFromAxisAngle(Y,-s.heading*D);
    const face=(look.yaw+off+360)%360,me=spot(s,dt);
    cam.position.set(0,EYE,0); // pieszy stoi w początku układu, to droga przesuwa się pod nim
    platesAt(stops.tick({pos:me,face,acc:s.accuracy||10,dt,quiet:look.pitch<-50}),me);
    if(s.route)drawRoute(s,me,look,face,dt);else{for(const f of floor)f.count=0;sign.visible=goal.visible=false;setHint(null)}
    for(const m of G.mats)m.uniforms.time.value=time;
    G.r.render(G.scene,cam);
  }
  function platesAt(list,me){
    const cur=stops.current?.id,show=[...list].sort((a,b)=>(b.id===cur)-(a.id===cur)||a.d-b.d).slice(0,5);
    G.plates.forEach((p,i)=>{const q=show[i];p.s.visible=!!q;if(!q)return;const v=local(me,q.ll),d=Math.hypot(...v),r=Math.max(6,d),k=d<1?1:r/d,z=Math.max(1,r/9)*(q.id===cur?1.25:.95);p.set({0:'TRAM',1:'METRO',2:'KOLEJ'}[q.kind]||'BUS',q.name.slice(0,26),fmt(d),q.id===cur);p.s.position.set(v[0]*k,1.15,v[1]*k-(d<1?6:0));p.s.scale.set(1.7*z,.69*z,1)});
  }
  const setHint=h=>{const key=h?h.kind+h.text:'';if(key===hintKind)return;hintKind=key;hint.hidden=!h;if(h){hint.dataset.kind=h.kind;hint.querySelector('i').innerHTML=icon('up');hint.querySelector('span').textContent=h.text}};
  function drawRoute(s,me,look,face,dt){
    const {cam,floor,sign,shapes,text,goal,rings,name}=G,slack=Math.max(7,(s.accuracy||15)*(was?.9:1.3)),P=aheadPath({route:s.route,at:s.at,pos:me,turnAt:s.turnAt,slack}),n=P.xy.length;was=P.away;
    const at=d=>{const f=Math.max(0,Math.min(n-1.001,d)),i=Math.floor(f),t=f-i,a=P.xy[i],b=P.xy[Math.min(n-1,i+1)];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};
    const roll=(time*1.1)%GAP,phase=GAP-(P.away?0:s.at%GAP);let k=0; // strzałki stoją w świecie, a dodatkowo powoli płyną w stronę celu
    for(let d=(phase+roll)%GAP+1.2;d<n-1&&k<COUNT;d+=GAP){const p=at(d),a=at(d-.5),b=at(d+.7);Q.setFromAxisAngle(Y,Math.atan2(-(b[0]-a[0]),-(b[1]-a[1])));V.set(p[0],0,p[1]);M.compose(V,Q,one);for(const f of floor)f.setMatrixAt(k,M);k++}
    for(const f of floor){f.count=k;f.instanceMatrix.needsUpdate=true}
    const togo=s.turnAt-s.at,kind=kindOf(s.step?.maneuver?.type,s.step?.maneuver?.modifier),show=kind!=='arrive'&&togo<60&&!P.away;sign.visible=show;
    if(show){let p=at(Math.max(2,togo)),r=Math.hypot(...p)||1;if(r<7){p=[p[0]*7/r,p[1]*7/r];r=7} // z bliska znak nie może wyjść poza ekran
      const z=Math.max(.8,Math.min(3.2,r/9));sign.position.set(p[0],.55+z*.95+Math.sin(time*2)*.05,p[1]);sign.rotation.y=Math.atan2(-p[0],-p[1]);sign.scale.setScalar(z);for(const q in shapes)shapes[q].visible=q===kind;text.set(togo<8?'Teraz':fmt(togo),(s.step?.name||'').slice(0,24))}
    const near=s.left<42&&!P.away;goal.visible=near;if(near){const p=at(Math.max(2,s.left));goal.position.set(p[0],0,p[1]);rings.forEach((g,i)=>{const t=(time*.45+i/3)%1;g.scale.setScalar(.5+t*1.6);g.material.opacity=.95*(1-t)});name.set(s.name.split(',')[0].slice(0,20)||'Cel',fmt(s.left));const z=Math.max(1,Math.hypot(...p)/9);name.s.scale.set(2*z,.75*z,1)}
    const to=at(Math.min(n-1,8)),turn=n>2?wrap(Math.atan2(to[0],-to[1])/D-face):0,half=Math.atan(Math.tan(cam.fov*D/2)*cam.aspect)/D,h=hintOf({turn,pitch:look.pitch,half})||(P.away?{kind:'join',text:'Dojdź do trasy: '+fmt(P.off)}:null);
    setHint(stops.current&&h?.kind!=='up'&&!(h&&P.away)&&h?.kind!=='back'?null:h); // patrzysz na przystanek, więc nie poganiamy do trasy
  }
  return {get on(){return on},open,close,toggle:()=>on?close():open(),tick,walk(f){if(on&&ori)north.walk({...f,yaw:lookOf(ori.a,ori.b,ori.g).yaw,t:Date.now()})}};
}
