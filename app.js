const $=id=>document.getElementById(id);
let map,position=null,destination=null,route=null,marker=null,watchId=null,driving=false,currentHeading=0,lastAccuracy=null,voiceEnabled=false,stepList=[],stepIndex=0,lastSpoken=-1,lastRecalcAt=0,recalcBusy=false,lastOffRouteNotice=0;
const status=t=>$('status').textContent=t;
const routeSource='https://router.project-osrm.org/route/v1/driving/';
map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:[19,52],zoom:5.5,pitch:0,bearing:0,antialias:false,pixelRatio:Math.min(window.devicePixelRatio||1,1.5),maxPitch:85,canvasContextAttributes:{antialias:false,powerPreference:'high-performance'}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
map.on('load',()=>{status('Mapa gotowa. Pobieranie lokalizacji GPS…');applyViceCityMapPalette();});
map.on('error',e=>{console.error('[MapLibre]',e?.error||e);if($('three-d-status')&&$('view3d')?.classList.contains('active'))set3DDiagnostic('3D: MAP ERR · kafelki / WebGL','error')});
function applyViceCityMapPalette(){
  try{
    const layers=map.getStyle().layers||[];
    for(const layer of layers){
      const id=(layer.id||'').toLowerCase();
      const source=(layer['source-layer']||'').toLowerCase();
      const key=id+' '+source;
      const isWater=/water|ocean|lake|river|sea/.test(key);
      const isPark=/park|grass|wood|forest|landcover|landuse|nature|vegetation/.test(key);
      const isBuilding=/building/.test(key);
      const isRoad=/road|street|motorway|transportation|bridge|tunnel/.test(key);
      const isSand=/beach|sand|sandstone/.test(key);
      if(layer.type==='background'){map.setPaintProperty(layer.id,'background-color','#111722');continue}
      if(isWater){
        if(layer.type==='fill')map.setPaintProperty(layer.id,'fill-color',source.includes('waterway')?'#183d49':'#123541');
        if(layer.type==='line')map.setPaintProperty(layer.id,'line-color','#245361');
        continue;
      }
      if(isPark||isSand){
        if(layer.type==='fill')map.setPaintProperty(layer.id,'fill-color',isSand?'#34313a':'#1c302d');
        if(layer.type==='background')map.setPaintProperty(layer.id,'background-color','#75b99b');
        continue;
      }
      if(isRoad){
        if(layer.type==='line'){
          const major=/motorway|trunk|primary/.test(key);
          map.setPaintProperty(layer.id,'line-color',major?'#66717c':'#414b56');
        }
        if(layer.type==='fill')map.setPaintProperty(layer.id,'fill-color','#343d48');
        continue;
      }
      if(isBuilding&&layer.type==='fill')map.setPaintProperty(layer.id,'fill-color','#27313b');
      if(layer.type==='symbol'&&layer.paint&&layer.paint['text-color'])map.setPaintProperty(layer.id,'text-color','#b8c5d2');
      if(layer.type==='symbol'&&layer.paint&&layer.paint['text-halo-color'])map.setPaintProperty(layer.id,'text-halo-color','#111722');
    }
  }catch(e){console.warn('Dark map palette could not be fully applied',e)}
}
const poiLayerVisibility=new Map();
function setPoiClutter(hidden){
  try{
    (map.getStyle().layers||[]).forEach(layer=>{
      if(layer.type!=='symbol')return;
      const id=(layer.id||'').toLowerCase();
      const sl=(layer['source-layer']||'').toLowerCase();
      const hasIcon=!!(layer.layout&&layer.layout['icon-image']);
      const isPoi=hasIcon||/poi|shop|amenity|housenumber|transit|airport|bus_stop|parking|commercial/.test(id+' '+sl);
      if(!isPoi)return;
      if(!poiLayerVisibility.has(layer.id))poiLayerVisibility.set(layer.id,layer.layout?.visibility||'visible');
      map.setLayoutProperty(layer.id,'visibility',hidden?'none':poiLayerVisibility.get(layer.id));
    });
  }catch(e){console.warn('[3D] POI visibility toggle failed',e)}
}
function set3DDiagnostic(message,state='ok'){
  const el=$('three-d-status');
  if(!el)return;
  el.textContent=message;
  el.dataset.state=state;
}
function add3DBuildings(){
  // Deliberately disabled: blocky vector extrusions must never cover the 3D driving scene.
  const old=map.getLayer('ofm-buildings-3d');if(old)map.removeLayer('ofm-buildings-3d');return;
  if(!map.isStyleLoaded()){set3DDiagnostic('3D: STYLE…','loading');return}
  try{
    const style=map.getStyle();
    const sources=style.sources||{};
    let sourceId=map.getSource('openmaptiles')?'openmaptiles':null;
    if(!sourceId){
      sourceId=Object.keys(sources).find(id=>sources[id]?.type==='vector'&&
        (sources[id]?.url||'').includes('openfreemap.org/planet'))||null;
    }
    if(!sourceId){
      set3DDiagnostic('3D: ERR · brak źródła wektorowego','error');
      console.error('[3D] OpenFreeMap vector source not found',Object.keys(sources));
      return;
    }
    const existing=map.getLayer('ofm-buildings-3d');
    if(existing)map.removeLayer('ofm-buildings-3d');
    const before=(style.layers||[]).find(l=>l.type==='symbol'&&l.layout&&l.layout['text-field'])?.id;
    map.addLayer({
      id:'ofm-buildings-3d',type:'fill-extrusion',source:sourceId,
      'source-layer':'building',minzoom:14,
      filter:['all',['has','render_height'],['!=',['get','hide_3d'],true]],
      paint:{
        'fill-extrusion-color':'#46515d',
        'fill-extrusion-height':['max',3,['to-number',['get','render_height'],8]],
        'fill-extrusion-base':['max',0,['to-number',['get','render_min_height'],0]],
        'fill-extrusion-opacity':0.88,
        'fill-extrusion-vertical-gradient':true
      }
    },before);
    try{map.setLight({anchor:'map',position:[1.15,235,35],color:'#fff0dc',intensity:0.55})}catch(lightError){console.warn('[3D] Lighting unavailable',lightError)}
    const active=map.getLayer('ofm-buildings-3d');
    if(!active)throw new Error('Warstwa budynków nie została zamontowana');
    set3DDiagnostic('3D: MAP + BUDYNKI OK','ok');
    console.info('[3D] buildings layer mounted', {sourceId,sourceLayer:'building',minzoom:14});
  }catch(e){
    console.error('[3D] building layer init failed',e);
    set3DDiagnostic('3D: ERR · '+String(e.message||e).slice(0,44),'error');
  }
}

/* True third-person Three.js driving view. MapLibre remains GPS/router + inset minimap. */
let gameRenderer=null,gameScene=null,gameCamera=null,gameCar=null,gameWorld=null,chaseCamera=null,currentSpeedKmh=0,lastSpeedMps=0,lastHeadingRad=0,lastGpsTime=0,lateralAcceleration=0,testDriveActive=false,testDriveDistance=0,testDriveSpeed=11,testDriveLastTime=0,testDriveTotal=0,lastMiniMapUpdate=0,gameRoutePoints=[],gameRouteOrigin=null,gameRouteScaleX=1,gameRouteLengths=[],gameRouteTotal=0,gameLastFrame=0,gameSky=null;
function initGameplay3D(){
 if(!window.THREE)throw Error('Three.js CDN nie został załadowany');
 if(gameRenderer)return;
 const T=THREE,canvas=$('game3d');if(!canvas)throw Error('Brak canvas #game3d');
 gameRenderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
 gameRenderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));gameRenderer.setSize(innerWidth,innerHeight,false);
 gameRenderer.outputColorSpace=T.SRGBColorSpace;gameRenderer.toneMapping=T.ACESFilmicToneMapping;gameRenderer.toneMappingExposure=1.35;
 gameScene=new T.Scene();gameScene.background=new T.Color(0x34445e);gameScene.fog=new T.FogExp2(0x9a6871,.0011);
 gameCamera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.1,850);
 chaseCamera=window.ChaseCamera3D?new window.ChaseCamera3D(gameCamera,{rear:8.5,height:3.1,lookAhead:22,spring:5.2,damping:1.05,yawDamping:4.2,pitchDamping:3.2,fovIdle:58,fovFast:66,shake:.004}):null;
 gameSky=new T.Mesh(new T.SphereGeometry(800,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;void main(){float h=normalize(v).y;vec3 c=mix(vec3(1.,.55,.29),vec3(.86,.31,.43),smoothstep(-.16,.02,h));c=mix(c,vec3(.3,.2,.4),smoothstep(.02,.24,h));c=mix(c,vec3(.045,.065,.16),smoothstep(.24,.7,h));gl_FragColor=vec4(c,1.);}'}));gameScene.add(gameSky);
 gameScene.add(new T.HemisphereLight(0xffe6d5,0x46505c,2.1));
 const sun=new T.DirectionalLight(0xffc18c,3.2);sun.position.set(-80,45,-120);gameScene.add(sun);
 const fill=new T.DirectionalLight(0xc5ddff,1.7);fill.position.set(20,70,30);gameScene.add(fill);
 gameWorld=new T.Group();gameScene.add(gameWorld);buildGameplayCar();buildFallbackRoad();if(route)updateGameplayRoute();
 addEventListener('resize',resizeGameplay3D);gameLastFrame=performance.now();
}
function resizeGameplay3D(){if(!gameRenderer)return;gameRenderer.setSize(innerWidth,innerHeight,false);gameCamera.aspect=innerWidth/innerHeight;gameCamera.updateProjectionMatrix();map?.resize()}
function gameMat(color,rough=.8,metal=0){return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal})}
function makeRoadTexture(){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#343b43';ctx.fillRect(0,0,512,512);
 // Fine procedural asphalt grain: generated locally, no image requests or CORS.
 let seed=8127;for(let i=0;i<18000;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%512;seed=(seed*1664525+1013904223)>>>0;const y=seed%512;const v=90+(seed%65);ctx.fillStyle='rgba('+v+','+v+','+v+',.13)';ctx.fillRect(x,y,1+(seed%2),1)}
 const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1,24);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=1;return tex;
}
function buildFallbackRoad(){
 if(!gameWorld)return;
 const T=THREE,asphalt=new T.MeshStandardMaterial({map:makeRoadTexture(),color:0xffffff,roughness:.96,metalness:0});
 const shoulder=gameMat(0x646b68,.98),paint=new T.MeshStandardMaterial({color:0xf4e8d0,roughness:.8});
 const ground=new T.Mesh(new T.PlaneGeometry(240,900),gameMat(0x35463e,1));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.32,-360);gameWorld.add(ground);
 const road=new T.Mesh(new T.PlaneGeometry(12,900),asphalt);road.rotation.x=-Math.PI/2;road.position.set(0,-.12,-360);gameWorld.add(road);
 for(const x of [-6.25,6.25]){const curb=new T.Mesh(new T.BoxGeometry(.5,.22,900),shoulder);curb.position.set(x,-.02,-360);gameWorld.add(curb)}
 for(const x of [-4.35,4.35]){const edge=new T.Mesh(new T.PlaneGeometry(.13,900),paint);edge.rotation.x=-Math.PI/2;edge.position.set(x,-.105,-360);gameWorld.add(edge)}
 const dashGeo=new T.BoxGeometry(.14,.025,5.5),dashMat=paint;for(let z=-12;z>-890;z-=15){const dash=new T.Mesh(dashGeo,dashMat);dash.position.set(0,-.095,z);gameWorld.add(dash)}
 const railMat=gameMat(0x89949a,.42,.55);for(const x of [-7,7]){const rail=new T.Mesh(new T.BoxGeometry(.14,.18,900),railMat);rail.position.set(x,.85,-360);gameWorld.add(rail);for(let z=-10;z>-890;z-=10){const post=new T.Mesh(new T.BoxGeometry(.14,1.05,.14),railMat);post.position.set(x,.3,z);gameWorld.add(post)}}
 const lampMat=new T.MeshStandardMaterial({color:0xffd5a0,emissive:0xffa05a,emissiveIntensity:1.5});
 for(const x of [-9,9])for(let z=-30;z>-880;z-=70){const pole=new T.Mesh(new T.CylinderGeometry(.07,.1,6,7),railMat);pole.position.set(x,3,z);gameWorld.add(pole);const arm=new T.Mesh(new T.BoxGeometry(1.2,.09,.12),railMat);arm.position.set(x+(x<0?.55:-.55),5.8,z);gameWorld.add(arm);const bulb=new T.Mesh(new T.BoxGeometry(.38,.12,.28),lampMat);bulb.position.set(x+(x<0?1:-1),5.72,z);gameWorld.add(bulb)}
}
function buildGameplayCar(){
 const T=THREE;gameCar=new T.Group();
 const paint=new T.MeshPhysicalMaterial({color:0x477fa3,roughness:.24,metalness:.32,clearcoat:1,clearcoatRoughness:.16});
 const glass=new T.MeshPhysicalMaterial({color:0x315b70,roughness:.16,metalness:.12,clearcoat:1});
 const rubber=gameMat(0x101116,.95),rim=gameMat(0xb9c6cb,.2,.9);
 const tail=new T.MeshStandardMaterial({color:0xff163d,emissive:0xff123b,emissiveIntensity:3.2});
 const red=new T.MeshStandardMaterial({color:0xff536d,emissive:0xff153e,emissiveIntensity:2});
 function box(w,h,d,m,x,y,z){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;gameCar.add(o);return o}
 // Sculpted lower body, hood and rear deck; local -Z is the direction of travel.
 box(2.02,.52,4.7,paint,0,.72,0);box(1.94,.28,1.15,paint,0,.93,-1.7);box(1.94,.27,.92,paint,0,.91,1.78);
 // Sloped cabin profile extruded into a recognisable three-dimensional silhouette.
 const profile=new T.Shape();profile.moveTo(-.82,0);profile.lineTo(-.74,.54);profile.lineTo(-.48,.98);profile.lineTo(.48,.98);profile.lineTo(.78,.55);profile.lineTo(.82,0);profile.close();
 const cabinGeo=new T.ExtrudeGeometry(profile,{depth:2.28,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.045,bevelThickness:.045});
 cabinGeo.translate(0,1.0,-1.18);const cabin=new T.Mesh(cabinGeo,paint);cabin.castShadow=true;gameCar.add(cabin);
 // Large tinted rear and side glazing makes the rear-facing camera unmistakable.
 function pane(points,z,material){const sh=new T.Shape();sh.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)sh.lineTo(points[i][0],points[i][1]);sh.closePath();const m=new T.Mesh(new T.ShapeGeometry(sh),material);m.position.z=z;m.castShadow=false;gameCar.add(m)}
 pane([[-.68,1.12],[.68,1.12],[.46,1.82],[-.46,1.82]],1.16,glass);
 pane([[-.68,1.12],[ -.46,1.82],[-.46,1.91],[-.72,1.52]],-.99,glass);
 pane([[.68,1.12],[.72,1.52],[.46,1.91],[.46,1.82]],-.99,glass);
 // Rear windshield and roof panel.
 const rearGlass=new T.Mesh(new T.BoxGeometry(1.32,.035,.68),glass);rearGlass.position.set(0,1.72,.73);rearGlass.rotation.x=-.25;gameCar.add(rearGlass);
 box(1.55,.09,1.02,paint,0,2.0,-.02);
 // Four visible wheels with metallic multi-piece hubs and arch lips.
 for(const x of [-1,1])for(const z of [-1.52,1.52]){
  const wheel=new T.Mesh(new T.CylinderGeometry(.43,.43,.28,24),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.43,z);wheel.castShadow=true;gameCar.add(wheel);
  const hub=new T.Mesh(new T.CylinderGeometry(.245,.245,.292,20),rim);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);gameCar.add(hub);
  const cap=new T.Mesh(new T.CylinderGeometry(.09,.09,.3,16),gameMat(0x29323d,.2,.85));cap.rotation.z=Math.PI/2;cap.position.copy(wheel.position);gameCar.add(cap);
  const arch=new T.Mesh(new T.TorusGeometry(.48,.055,7,24,Math.PI),paint);arch.rotation.set(0,0,Math.PI/2);arch.position.set(x,.48,z);gameCar.add(arch);
 }
 // Distinct red brake lamps, centre brake strip, rear bumper and exhausts.
 box(1.72,.12,.14,red,0,.88,2.36);box(1.72,.16,.22,paint,0,.53,2.34);
 for(const x of [-.72,.72]){box(.36,.18,.12,tail,x,.91,2.36);const exhaust=new T.Mesh(new T.CylinderGeometry(.075,.075,.12,12),rim);exhaust.rotation.x=Math.PI/2;exhaust.position.set(x*.78,.53,2.46);gameCar.add(exhaust)}
 // Side mirrors and front headlamps.
 for(const x of [-1,1]){box(.18,.12,.32,paint,x*1.03,1.17,-.55);box(.38,.1,.1,new T.MeshStandardMaterial({color:0xfff0cc,emissive:0xffd49a,emissiveIntensity:1.6}),x*.68,.83,-2.36)}
 gameCar.scale.setScalar(1.12);gameScene.add(gameCar);
}
function worldFromLngLat(c){return new THREE.Vector3((c[0]-gameRouteOrigin[0])*gameRouteScaleX,0,-(c[1]-gameRouteOrigin[1])*111320)}
function roadHeightAt(m){return .28*Math.sin(m/95)+.10*Math.sin(m/33)}
function updateGameplayRoute(){
 if(!gameWorld||!route?.geometry?.coordinates?.length)return;
 while(gameWorld.children.length){const o=gameWorld.children[0];gameWorld.remove(o);o.traverse?.(n=>{n.geometry?.dispose?.();if(n.material){if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());else n.material.dispose()}})}
 const T=THREE,coords=route.geometry.coordinates;gameRouteOrigin=coords[0].slice();gameRouteScaleX=111320*Math.cos(gameRouteOrigin[1]*Math.PI/180);
 const raw=coords.map(worldFromLngLat),pts=[raw[0]];let acc=0,last=raw[0];
 for(let i=1;i<raw.length;i++){if(raw[i].distanceTo(last)>3||i===raw.length-1){acc+=raw[i].distanceTo(raw[i-1]);const p=raw[i].clone();p.y=roadHeightAt(acc);pts.push(p);last=raw[i]}}
 if(pts.length<2)return;gameRoutePoints=pts;gameRouteLengths=[0];gameRouteTotal=0;
 for(let i=1;i<pts.length;i++){gameRouteTotal+=pts[i].distanceTo(pts[i-1]);gameRouteLengths.push(gameRouteTotal)}
 const asphalt=gameMat(0x343b45,.95),shoulder=gameMat(0x747b80,.9),line=gameMat(0xf2e8d2,.75),pink=new T.MeshStandardMaterial({color:0xff4f91,emissive:0xb51b59,emissiveIntensity:.55});
 function ribbon(width,offset,y,material){const v=[],ix=[];for(let i=0;i<pts.length;i++){const d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]);d.y=0;d.normalize();const side=new T.Vector3(-d.z,0,d.x),p=pts[i],l=p.clone().addScaledVector(side,offset-width/2),r=p.clone().addScaledVector(side,offset+width/2);l.y+=y;r.y+=y;v.push(l.x,l.y,l.z,r.x,r.y,r.z);if(i<pts.length-1){let k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;gameWorld.add(mesh)}
 ribbon(12,0,-.12,shoulder);ribbon(9.2,0,-.035,asphalt);ribbon(.16,-4.35,.012,line);ribbon(.16,4.35,.012,line);ribbon(.42,0,.02,pink);
 const railMat=gameMat(0x8c969b,.35,.65),postGeo=new T.BoxGeometry(.16,1.05,.16),postMat=gameMat(0x65727a,.45,.6),dummy=new T.Object3D();
 const count=Math.max(2,Math.floor(gameRouteTotal/8)*2),posts=new T.InstancedMesh(postGeo,postMat,count);let n=0;
 for(let i=0;i<pts.length;i+=Math.max(1,Math.floor(pts.length/Math.max(2,gameRouteTotal/8)))){const d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]);d.y=0;d.normalize();const side=new T.Vector3(-d.z,0,d.x);for(const sign of [-1,1]){const p=pts[i].clone().addScaledVector(side,6.3*sign);dummy.position.set(p.x,p.y+.53,p.z);dummy.updateMatrix();if(n<count)posts.setMatrixAt(n++,dummy.matrix)}}
 posts.count=n;posts.instanceMatrix.needsUpdate=true;gameWorld.add(posts);
 for(const sign of [-1,1]){const railPts=pts.map((p,i)=>{const d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]);d.y=0;d.normalize();return p.clone().add(new T.Vector3(-d.z,0,d.x).multiplyScalar(6.3*sign)).add(new T.Vector3(0,1.05,0))});gameWorld.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(railPts),Math.min(800,railPts.length*2),.075,6,false),railMat))}
 const poleGeo=new T.CylinderGeometry(.065,.1,6,7),headGeo=new T.BoxGeometry(.72,.12,.22),lampMat=new T.MeshStandardMaterial({color:0xffd5a0,emissive:0xff9950,emissiveIntensity:2}),lampCount=Math.min(60,Math.max(2,Math.floor(gameRouteTotal/45)))*2,poles=new T.InstancedMesh(poleGeo,railMat,lampCount),heads=new T.InstancedMesh(headGeo,lampMat,lampCount);let li=0;
 for(let i=0;i<pts.length&&li<lampCount;i+=Math.max(1,Math.floor(pts.length/Math.max(2,lampCount/2)))){const d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]);d.y=0;d.normalize();const side=new T.Vector3(-d.z,0,d.x);for(const sign of [-1,1]){const p=pts[i].clone().addScaledVector(side,7.3*sign);dummy.position.set(p.x,p.y+3,p.z);dummy.updateMatrix();poles.setMatrixAt(li,dummy.matrix);dummy.position.set(p.x+side.x*sign*.7,p.y+5.9,p.z+side.z*sign*.7);dummy.rotation.y=Math.atan2(d.x,-d.z);dummy.updateMatrix();heads.setMatrixAt(li,dummy.matrix);li++}}
 poles.count=li;heads.count=li;poles.instanceMatrix.needsUpdate=true;heads.instanceMatrix.needsUpdate=true;gameWorld.add(poles,heads);
}
function nearestRoutePose(lngLat){if(!gameRoutePoints.length)return {point:new THREE.Vector3(),heading:currentHeading*Math.PI/180,grade:0};const p=worldFromLngLat(lngLat);let best=Infinity,out={point:gameRoutePoints[0],heading:0,grade:0};for(let i=0;i<gameRoutePoints.length-1;i++){const a=gameRoutePoints[i],b=gameRoutePoints[i+1],v=b.clone().sub(a),t=Math.max(0,Math.min(1,p.clone().sub(a).dot(v)/(v.lengthSq()||1))),q=a.clone().addScaledVector(v,t),d=q.distanceToSquared(p);if(d<best){best=d;out={point:q,heading:Math.atan2(v.x,-v.z),grade:Math.atan2(b.y-a.y,Math.max(.1,v.length()))}}}return out}
function renderGameplay3D(now=performance.now()){
 const dt=Math.min(.05,Math.max(.001,(now-gameLastFrame)/1000||1/60));gameLastFrame=now;
 if(testDriveActive&&gameRoutePoints.length){testDriveDistance=Math.min(gameRouteTotal,testDriveDistance+testDriveSpeed*dt);let i=1;while(i<gameRouteLengths.length-1&&gameRouteLengths[i]<testDriveDistance)i++;const t=Math.max(0,Math.min(1,(testDriveDistance-gameRouteLengths[i-1])/Math.max(.001,gameRouteLengths[i]-gameRouteLengths[i-1]))),p=gameRoutePoints[i-1].clone().lerp(gameRoutePoints[i],t),heading=Math.atan2(gameRoutePoints[i].x-gameRoutePoints[i-1].x,-(gameRoutePoints[i].z-gameRoutePoints[i-1].z));position=[gameRouteOrigin[0]+p.x/gameRouteScaleX,gameRouteOrigin[1]-p.z/111320];currentHeading=(heading*180/Math.PI+360)%360;currentSpeedKmh=Math.round(testDriveSpeed*3.6);$('speed').textContent=currentSpeedKmh;if(marker){marker.setLngLat(position);marker.setRotation(currentHeading)}if(now-lastMiniMapUpdate>450){map.jumpTo({center:position,zoom:16,pitch:0,bearing:0});lastMiniMapUpdate=now}const remain=Math.max(0,gameRouteTotal-testDriveDistance);$('remaining').textContent=formatDistance(remain);$('eta').textContent=formatDuration(remain/testDriveSpeed);$('progress').style.width=(100*testDriveDistance/gameRouteTotal)+'%';$('gpsState').textContent='TRYB TESTOWY';$('accuracy').textContent='SYMULACJA GPS';if(remain<=.5){testDriveActive=false;currentSpeedKmh=0;$('speed').textContent='0';$('gpsState').textContent='TEST ZAKOŃCZONY';status('Test jazdy zakończony.')}}
 if(gameRenderer&&gameCar&&document.body.classList.contains('gameplay-3d')){const pose=position?nearestRoutePose(position):{point:new THREE.Vector3(),heading:currentHeading*Math.PI/180,grade:0};gameCar.position.copy(pose.point);gameCar.position.y=pose.point.y+.02;gameCar.rotation.y=pose.heading;if(chaseCamera)chaseCamera.update({vehicle:gameCar,heading:pose.heading,speed:currentSpeedKmh,delta:dt,grade:pose.grade,lateralAccel:lateralAcceleration,roadQuality:.12});else{const f=new THREE.Vector3(Math.sin(pose.heading),0,-Math.cos(pose.heading));gameCamera.position.copy(gameCar.position).addScaledVector(f,-8).add(new THREE.Vector3(0,3.2,0));gameCamera.lookAt(gameCar.position.clone().addScaledVector(f,20))}if(gameSky)gameSky.position.copy(gameCamera.position);gameRenderer.render(gameScene,gameCamera)}
 requestAnimationFrame(renderGameplay3D);
}
let chaseCameraLastAt=0,chaseCameraHeading=null,chaseCameraCenter=null;
function updateChaseCamera(force=false){
 if(document.body.classList.contains('gameplay-3d'))return;
 if(!position||!map||!map.isStyleLoaded())return;
 const now=performance.now();
 if(!force&&now-chaseCameraLastAt<350)return;
 chaseCameraLastAt=now;
 const raw=Number.isFinite(currentHeading)?currentHeading:map.getBearing();
 if(chaseCameraHeading===null)chaseCameraHeading=raw;
 const delta=((raw-chaseCameraHeading+540)%360)-180;
 chaseCameraHeading=(chaseCameraHeading+delta*.32+360)%360;
 const gpsCenter=position.slice();
 const is3d=$('view3d').classList.contains('active');
 const speed=Math.max(0,currentSpeedKmh);
 const lookAheadMeters=is3d?Math.min(85,38+speed*.65):0;
 const headingRad=chaseCameraHeading*Math.PI/180;
 const center=is3d?[
   gpsCenter[0]+Math.sin(headingRad)*lookAheadMeters/(111320*Math.max(.2,Math.cos(gpsCenter[1]*Math.PI/180))),
   gpsCenter[1]+Math.cos(headingRad)*lookAheadMeters/111320
 ]:gpsCenter;
 if(chaseCameraCenter){
   const d=distanceMeters(center,chaseCameraCenter);
   if(!force&&d<1.2&&Math.abs(delta)<1.5)return;
 }
 chaseCameraCenter=center;
 const speedZoom=Math.min(.65,speed/150*.65);
 map.easeTo({
   center,
   zoom:is3d?19.1-speedZoom:16,
   pitch:is3d?80:0,
   bearing:is3d?chaseCameraHeading:0,
   padding:is3d?{top:220,bottom:120,left:0,right:0}:{top:0,bottom:0},
   duration:force?360:420,
   easing:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,
   essential:true
 });
}
function enterGameplay3D(){try{document.body.classList.add('camera-3d','gameplay-3d');$('game3d').style.display='block';map.resize();initGameplay3D();if(route)updateGameplayRoute();setPoiClutter(true);set3DDiagnostic('3D: THREE CHASE CAM','ok');status('Kamera pościgowa zza samochodu aktywna.')}catch(e){console.error('[3D] scene init failed',e);set3DDiagnostic('3D ERR · '+String(e.message||e).slice(0,38),'error');status('Błąd kamery 3D: '+(e.message||e))}}
function leaveGameplay3D(){document.body.classList.remove('gameplay-3d');map?.resize();}

function setView(mode){try{const is3d=mode==='3d';$('view2d').classList.toggle('active',!is3d);$('view3d').classList.toggle('active',is3d);$('view2d').setAttribute('aria-pressed',String(!is3d));$('view3d').setAttribute('aria-pressed',String(is3d));if(is3d){enterGameplay3D();setPoiClutter(true);document.body.classList.add('camera-3d','gameplay-3d')}else{document.body.classList.remove('camera-3d','gameplay-3d','test-drive-mode');setPoiClutter(false);set3DDiagnostic('3D: OFF','off')}const center=position||map.getCenter().toArray();map.stop();map.easeTo({center,zoom:is3d?Math.max(map.getZoom(),16):Math.max(map.getZoom(),14),pitch:0,bearing:0,padding:{top:0,bottom:0,left:0,right:0},duration:650,essential:true});if(is3d){setTimeout(()=>{if($('view3d').classList.contains('active')){map.setPitch(0);if(position&&!document.body.classList.contains('gameplay-3d'))updateChaseCamera(true);set3DDiagnostic(map.getLayer('ofm-buildings-3d')?'3D: MAP + BUDYNKI OK':'3D: FALLBACK · brak warstwy',map.getLayer('ofm-buildings-3d')?'ok':'fallback')}},700)}}catch(e){console.error('[3D] toggle failed',e);set3DDiagnostic('3D: ERR · '+String(e.message||e).slice(0,44),'error');status('Nie udało się przełączyć widoku 3D: '+(e.message||e))}}
$('view2d').onclick=()=>setView('2d');$('view3d').onclick=()=>setView('3d');
$('search-toggle').onclick=()=>{const open=document.body.classList.toggle('search-open');$('search-toggle').setAttribute('aria-expanded',String(open));$('search-toggle').textContent=open?'×':'⌕';};

function locate(){if(!navigator.geolocation){status('Ta przeglądarka nie obsługuje GPS.');return}status('Pobieranie lokalizacji…');navigator.geolocation.getCurrentPosition(p=>{updatePosition(p);if(watchId===null)watchId=navigator.geolocation.watchPosition(updatePosition,onGeoError,{enableHighAccuracy:true,maximumAge:1000,timeout:20000})},onGeoError,{enableHighAccuracy:true,timeout:15000,maximumAge:2000})}
function onGeoError(e){$('gpsState').textContent='GPS · BŁĄD';status(e.code===1?'Brak zgody na lokalizację. Włącz ją dla Safari.':'Nie udało się pobrać GPS: '+e.message)}
function updatePosition(p){const previousPosition=position;position=[p.coords.longitude,p.coords.latitude];lastAccuracy=p.coords.accuracy;if(Number.isFinite(p.coords.heading)&&p.coords.heading>=0)currentHeading=p.coords.heading;if(!marker){const n=document.createElement('div');n.className='car-marker';n.innerHTML='<span class="car-body"><i class="car-glass"></i><i class="car-rear-glass"></i><i class="car-headlights"></i></span>';marker=new maplibregl.Marker({element:n,rotationAlignment:'map'}).setLngLat(position).addTo(map);map.flyTo({center:position,zoom:15,pitch:0,duration:900})}else marker.setLngLat(position);if(marker&&Number.isFinite(currentHeading)){marker.setRotation(currentHeading);if(document.body.classList.contains('gameplay-3d'))marker.getElement().style.display='none'}if(document.body.classList.contains('gameplay-3d')&&performance.now()-lastMiniMapUpdate>450){map.jumpTo({center:position,zoom:16,pitch:0,bearing:0});lastMiniMapUpdate=performance.now()}currentSpeedKmh=Math.round(Math.max(0,p.coords.speed||0)*3.6);const speedMps=Math.max(0,p.coords.speed||0);const headingRad=currentHeading*Math.PI/180;const gpsTime=p.timestamp||Date.now();const gpsDt=lastGpsTime?Math.max(.5,(gpsTime-lastGpsTime)/1000):1;if(previousPosition&&Number.isFinite(speedMps)){const dh=Math.atan2(Math.sin(headingRad-lastHeadingRad),Math.cos(headingRad-lastHeadingRad));lateralAcceleration=Math.max(-4,Math.min(4,speedMps*dh/gpsDt));}lastGpsTime=gpsTime;lastHeadingRad=headingRad;lastSpeedMps=speedMps;$('speed').textContent=currentSpeedKmh;$('accuracy').textContent='GPS: ±'+Math.round(lastAccuracy)+' m';$('gpsState').textContent='GPS · AKTYWNY';$('compass').textContent=headingLabel(currentHeading);if($('view3d').classList.contains('active')&&!document.body.classList.contains('gameplay-3d'))updateChaseCamera();if(driving&&route){updateProgressAndManeuver();checkOffRoute()}status('GPS aktywny · dokładność ±'+Math.round(lastAccuracy)+' m')}
function headingLabel(h){return ['N','NE','E','SE','S','SW','W','NW'][Math.round(h/45)%8]}
$('locate').onclick=locate;
async function search(){const q=$('destination').value.trim();if(!q)return;status('Wyszukiwanie miejsca…');$('results').innerHTML='';try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q='+encodeURIComponent(q),{headers:{'Accept-Language':'pl'}});if(!r.ok)throw Error('Wyszukiwarka chwilowo niedostępna');const items=await r.json();if(!items.length){status('Nie znaleziono miejsca.');return}items.forEach(item=>{const d=document.createElement('div');d.className='result';d.textContent=item.display_name;d.onclick=()=>{destination=[+item.lon,+item.lat];$('destination').value=item.name||item.display_name.split(',')[0];$('results').innerHTML='';$('route').disabled=false;map.flyTo({center:destination,zoom:13,pitch:$('view3d').classList.contains('active')?55:0});status('Cel wybrany. Możesz wyznaczyć trasę.')};$('results').appendChild(d)});status('Wybierz miejsce z listy wyników.')}catch(e){status('Błąd wyszukiwania: '+e.message)}}
$('search').onclick=search;$('destination').addEventListener('keydown',e=>{if(e.key==='Enter')search()});
function drawRoute(geometry){const feature={type:'Feature',properties:{},geometry};if(map.getSource('route-line-source'))map.getSource('route-line-source').setData(feature);else{map.addSource('route-line-source',{type:'geojson',data:feature});map.addLayer({id:'route-casing',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#05080d','line-width':17,'line-opacity':.96,'line-gap-width':0}});map.addLayer({id:'route-glow',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ff4f91','line-width':13,'line-opacity':.28,'line-blur':3.2}});map.addLayer({id:'route-line',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ff6da9','line-width':8,'line-opacity':1,'line-blur':.15}})}}
async function requestRoute(from,to,announce){const url=routeSource+from.join(',')+';'+to.join(',')+'?overview=full&geometries=geojson&steps=true';const r=await fetch(url);if(!r.ok)throw Error('Serwer tras nie odpowiada');const data=await r.json();if(data.code!=='Ok'||!data.routes?.length)throw Error('Nie znaleziono trasy samochodowej');route=data.routes[0];stepList=(route.legs||[]).flatMap(leg=>leg.steps||[]).filter(s=>s.maneuver);stepIndex=0;lastSpoken=-1;drawRoute(route.geometry);if(gameRenderer)updateGameplayRoute();$('test-drive').disabled=false;$('remaining').textContent=formatDistance(route.distance);$('eta').textContent=formatDuration(route.duration);$('start').disabled=false;updateInstruction();if(announce&&voiceEnabled)speak('Trasa została przeliczona. Kontynuuj jazdę.')}
async function makeRoute(){if(!position){locate();
requestAnimationFrame(renderGameplay3D);status('Czekam na GPS. Po uzyskaniu pozycji kliknij ponownie WYZNACZ TRASĘ.');return}if(!destination)return;status('Wyznaczanie trasy samochodowej…');try{await requestRoute(position,destination,false);const bounds=new maplibregl.LngLatBounds();route.geometry.coordinates.forEach(c=>bounds.extend(c));map.fitBounds(bounds,{padding:{top:250,bottom:210,left:35,right:35},duration:850,pitch:0});status('Trasa gotowa. Włącz lektora i sprawdź trasę przed jazdą.')}catch(e){status('Nie udało się wyznaczyć trasy: '+e.message)}}
function formatDistance(m){return m>=1000?(m/1000).toFixed(1)+' km':Math.round(m)+' m'}
function formatDuration(s){const m=Math.round(s/60);return m>=60?Math.floor(m/60)+' h '+m%60+' min':m+' min'}
function distanceMeters(a,b){const x=(a[0]-b[0])*111320*Math.cos((a[1]+b[1])*Math.PI/360),y=(a[1]-b[1])*111320;return Math.hypot(x,y)}
function instructionFor(s){const m=s.maneuver||{},type=m.type||'',mod=m.modifier||'';const street=s.name?' w '+s.name:'';if(type==='arrive')return 'Dotarłeś do celu';if(type==='depart')return 'Ruszaj'+street;if(type==='roundabout'||type==='rotary')return 'Na rondzie zjedź'+(m.exit?' zjazdem numer '+m.exit:'')+street;if(type==='merge')return 'Włącz się do ruchu'+street;if(type==='fork')return 'Trzymaj się '+(mod.includes('left')?'lewej':'prawej')+' strony'+street;if(type==='continue'||type==='new name')return 'Kontynuuj jazdę'+street;if(type==='end of road')return 'Na końcu drogi skręć '+sideText(mod)+street;if(type==='on ramp')return 'Wjedź na łącznicę'+street;if(type==='off ramp')return 'Zjedź z drogi'+street;if(type==='uturn')return 'Zawróć'+street;return 'Skręć '+sideText(mod)+street}
function sideText(m){if(m.includes('sharp left'))return 'ostro w lewo';if(m.includes('slight left'))return 'lekko w lewo';if(m.includes('left'))return 'w lewo';if(m.includes('sharp right'))return 'ostro w prawo';if(m.includes('slight right'))return 'lekko w prawo';if(m.includes('right'))return 'w prawo';return 'zgodnie z przebiegiem drogi'}
function arrowFor(s){const m=s?.maneuver||{},mod=m.modifier||'';if(m.type==='roundabout'||m.type==='rotary')return '↻';if(m.type==='uturn')return '↶';if(mod.includes('left'))return '↰';if(mod.includes('right'))return '↱';return '↑'}
function updateInstruction(){if(!stepList.length){$('mini-arrow').textContent='↑';$('mini-street').textContent='GPS · GOTOWY';$('mini-distance').textContent='Oczekiwanie na trasę';$('instruction').textContent='Jedź wyznaczoną trasą';$('turnDistance').textContent='Brak szczegółowych manewrów';return}const s=stepList[Math.min(stepIndex,stepList.length-1)];$('mini-arrow').textContent=arrowFor(s);$('mini-street').textContent=s.name||'Następny manewr';$('mini-distance').textContent='Za '+formatDistance(s.distance||0);$('instruction').textContent=instructionFor(s);$('turnIcon').textContent=arrowFor(s);$('turnDistance').textContent='Za '+formatDistance(s.distance||0);if(s.maneuver?.type==='arrive')$('turnDistance').textContent='Koniec trasy'}
function speak(t){if(!voiceEnabled||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='pl-PL';u.rate=1;u.pitch=1;window.speechSynthesis.speak(u)}
$('voice').onclick=()=>{voiceEnabled=!voiceEnabled;$('voice').classList.toggle('active',voiceEnabled);$('voice').setAttribute('aria-pressed',String(voiceEnabled));$('voice').textContent=voiceEnabled?'LEKTOR: ON':'LEKTOR: OFF';if(voiceEnabled){if(!('speechSynthesis'in window)){voiceEnabled=false;$('voice').textContent='LEKTOR: BRAK';status('Ta przeglądarka nie obsługuje syntezy mowy.');return}speak('Polski lektor nawigacji włączony.')}else window.speechSynthesis?.cancel()};
function updateProgressAndManeuver(){if(!route||!position)return;const coords=route.geometry.coordinates;let best=Infinity,index=0;for(let i=0;i<coords.length;i++){const d=distanceMeters(position,coords[i]);if(d<best){best=d;index=i}}let remaining=0;for(let i=index+1;i<coords.length;i++)remaining+=distanceMeters(coords[i-1],coords[i]);$('remaining').textContent=formatDistance(remaining);$('progress').style.width=Math.max(0,Math.min(100,100-remaining/route.distance*100))+'%';if(stepList.length){while(stepIndex<stepList.length-1){const loc=stepList[stepIndex].maneuver.location;if(distanceMeters(position,loc)<35)stepIndex++;else break}updateInstruction();const s=stepList[stepIndex];if(s&&s.distance>0&&s.distance<550&&lastSpoken!==stepIndex){speak(instructionFor(s)+' za '+formatDistance(s.distance));lastSpoken=stepIndex}}}
function distanceToRoute(point,coords){let min=Infinity;for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i],lat=point[1]*Math.PI/180,scaleX=111320*Math.cos(lat),scaleY=111320,px=point[0]*scaleX,py=point[1]*scaleY,ax=a[0]*scaleX,ay=a[1]*scaleY,bx=b[0]*scaleX,by=b[1]*scaleY,dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(px-(ax+t*dx),py-(ay+t*dy));if(d<min)min=d}return min}
function checkOffRoute(){if(!driving||!route||recalcBusy||Date.now()-lastRecalcAt<15000)return;const off=distanceToRoute(position,route.geometry.coordinates);if(off>85){recalcBusy=true;lastRecalcAt=Date.now();status('Poza trasą. Przeliczanie…');requestRoute(position,destination,true).then(()=>status('Trasa została przeliczona.')).catch(e=>status('Nie udało się przeliczyć trasy: '+e.message)).finally(()=>recalcBusy=false)}}
$('route').onclick=makeRoute;
$('test-drive').onclick=()=>{if(!route||!route.geometry?.coordinates?.length){status('Najpierw wpisz adres, wybierz wynik i wyznacz trasę.');return}if(!position){status('Czekam na lokalizację początkową GPS.');return}setView('3d');document.body.classList.add('driving-mode','test-drive-mode');testDriveDistance=0;testDriveTotal=0;for(let n=1;n<route.geometry.coordinates.length;n++)testDriveTotal+=distanceMeters(route.geometry.coordinates[n-1],route.geometry.coordinates[n]);testDriveLastTime=0;lastTestCameraUpdate=0;testDriveActive=true;driving=true;document.body.classList.add('camera-3d','gameplay-3d');$('game3d').style.display='block';if(!gameRenderer)initGameplay3D();updateGameplayRoute();position=route.geometry.coordinates[0].slice();if(marker){marker.setLngLat(position);marker.getElement().style.display='none'}$('test-drive').textContent='TEST W TOKU';$('stop').disabled=false;status('TRYB TESTOWY: samochód jedzie automatycznie po wyznaczonej trasie.');};
$('start').onclick=()=>{if(!route)return;driving=true;document.body.classList.add('driving-mode');if($('view3d').classList.contains('active'))enterGameplay3D();$('stop').disabled=false;locate();setView($('view3d').classList.contains('active')?'3d':'2d');status('Nawigacja uruchomiona. To prototyp — nie zastępuje certyfikowanej nawigacji.')};
$('stop').onclick=()=>{testDriveActive=false;currentSpeedKmh=0;$('speed').textContent='0';driving=false;document.body.classList.remove('driving-mode','test-drive-mode');chaseCamera?.reset();$('stop').disabled=true;window.speechSynthesis?.cancel();status('Nawigacja zakończona. Trasa pozostaje na mapie.')};
locate();
requestAnimationFrame(renderGameplay3D);
