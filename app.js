const $=id=>document.getElementById(id);
let map,miniMap=null,position=null,destination=null,route=null,marker=null,watchId=null,driving=false,currentHeading=0,lastAccuracy=null,voiceEnabled=false,stepList=[],stepIndex=0,lastSpoken=-1,lastRecalcAt=0,recalcBusy=false,lastOffRouteNotice=0;
const status=t=>$('status').textContent=t;
const routeSource='https://router.project-osrm.org/route/v1/driving/';
map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:[19,52],zoom:5.5,pitch:0,bearing:0,antialias:false,pixelRatio:Math.min(window.devicePixelRatio||1,1.5),maxPitch:85,canvasContextAttributes:{antialias:false,powerPreference:'high-performance'}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
map.on('load',()=>{status('Mapa gotowa. Pobieranie lokalizacji GPS…');applyViceCityMapPalette();initMiniMap();applyTimeOfDay(true);updateRuntimeAudit();});
map.on('style.load',()=>{applyViceCityMapPalette();if(miniMap&&route?.geometry)drawMiniRoute(route.geometry);updateRuntimeAudit();});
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

// Automatic local day / golden-hour / night cycle. MapLibre remains the owner
// of the real road projection; this only blends map atmosphere and scene lighting.
const TOD_BUILD='TOD-AUTO-1226R';
let todCurrent={mix:0,phase:'DAY'},todLastApplied=0;
const TOD_PALETTE={
 day:{sky:'#b8d7e4',fog:'#c5dce2',high:'#dce8e7',space:'#b8d7e4',road:'#65717a',building:'#777b7b',ambient:1.55,sun:1.8,window:0.03,head:0.12,tail:0.18},
 dusk:{sky:'#80516e',fog:'#9b6b78',high:'#e49b82',space:'#382d4c',road:'#42434e',building:'#55464b',ambient:1.0,sun:1.0,window:0.35,head:0.55,tail:0.85},
 night:{sky:'#111827',fog:'#202638',high:'#69465f',space:'#101522',road:'#303a45',building:'#34313b',ambient:0.62,sun:0.28,window:1.0,head:1.35,tail:1.65}
};
function hexMix(a,b,t){
 const A=new THREE.Color(a),B=new THREE.Color(b);return '#'+A.lerp(B,Math.max(0,Math.min(1,t))).getHexString();
}
function todAtLocalTime(date=new Date()){
 const m=date.getHours()*60+date.getMinutes()+date.getSeconds()/60;
 // Smooth dawn 05:30–07:00 and dusk 18:00–20:00.
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
 const dawn=smooth(330,420,m),dusk=smooth(1080,1200,m);
 let phase='DAY',mix=0;
 if(m<330||m>=1200){phase='NIGHT';mix=1}
 else if(m<420){phase='GOLDEN';mix=1-dawn}
 else if(m>=1080){phase='GOLDEN';mix=dusk}
 else if(m>=1140){phase='NIGHT';mix=dusk}
 return {phase,mix};
}
function applyTimeOfDay(force=false){
 if(!map||!map.isStyleLoaded()||!window.THREE)return;
 const now=Date.now();if(!force&&now-todLastApplied<15000)return;todLastApplied=now;
 const target=todAtLocalTime();
 // Interpolate toward the current local-time target; avoid a hard visual switch.
 const blend=force?1:.22;
 todCurrent.mix+=(target.mix-todCurrent.mix)*blend;
 todCurrent.phase=target.phase;
 const n=todCurrent.mix;
 const day=TOD_PALETTE.day,night=TOD_PALETTE.night;
 const dusk=TOD_PALETTE.dusk;
 const mix=(a,b,t)=>a+(b-a)*t;
 const pick=(key)=>n<.5?hexMix(day[key],dusk[key],n*2):hexMix(dusk[key],night[key],(n-.5)*2);
 try{
  map.setFog({color:pick('fog'),'high-color':pick('high'),'space-color':pick('space'),'horizon-blend':mix(.08,.22,n),'star-intensity':mix(0,.22,n)});
  map.setLight({anchor:'map',position:[1.15,235,35],color:pick('high'),intensity:n<.5?mix(day.sun,dusk.sun,n*2):mix(dusk.sun,night.sun,(n-.5)*2)});
  if(map.getLayer('ofm-buildings-3d'))map.setPaintProperty('ofm-buildings-3d','fill-extrusion-color',pick('building'));
 }catch(e){console.warn('[TOD] map atmosphere update failed',e)}
 if(vehicleScene){
  const amb=vehicleScene.children.find(o=>o.isHemisphereLight);
  const sun=vehicleScene.children.find(o=>o.isDirectionalLight);
  if(amb)amb.intensity=n<.5?mix(day.ambient,dusk.ambient,n*2):mix(dusk.ambient,night.ambient,(n-.5)*2);
  if(sun)sun.intensity=n<.5?mix(day.sun,dusk.sun,n*2):mix(dusk.sun,night.sun,(n-.5)*2);
 }
 if(vehicleModel){
  vehicleModel.traverse(o=>{
   if(!o.isMesh||!o.material)return;
   const name=o.material.userData?.role;
   if(name==='body')o.material.color.set(n>.55?0xf0eee8:0xfff1dc);
   if(name==='glass')o.material.color.set(0x050b14);
   if(name==='tail')o.material.color.set(n>.45?0xff123e:0xd83b55);
   if(name==='head')o.material.color.set(n>.45?0xe8f7ff:0xb8c9d0);
  });
 }
 const badge=$('runtime-audit');
 if(badge){
  const car=badge.textContent.match(/CAR:\s*(YES|NO)/)?.[1]||'NO';
  badge.dataset.tod=target.phase;
  badge.textContent='CAM: MAP-FOLLOW | TOD: '+target.phase+' | CAR: '+car+' | BUILD: '+TOD_BUILD;
  badge.title='Lokalny czas: '+new Date().toLocaleTimeString('pl-PL')+' · automatyczny cykl dnia i nocy';
 }
}
setInterval(()=>applyTimeOfDay(false),15000);

function add3DBuildings(){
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
        'fill-extrusion-color':'#92999c',
        'fill-extrusion-height':['min',18,['max',3,['to-number',['get','render_height'],7]]],
        'fill-extrusion-base':['max',0,['to-number',['get','render_min_height'],0]],
        'fill-extrusion-opacity':0.48,
        'fill-extrusion-vertical-gradient':true
      }
    },before);
    try{map.setLight({anchor:'map',position:[1.15,235,35],color:'#ffe0d0',intensity:0.62})}catch(lightError){console.warn('[3D] Lighting unavailable',lightError)}
    try{map.setFog({color:'#202638','high-color':'#69465f','space-color':'#171a2a','horizon-blend':0.16,'star-intensity':0})}catch(fogError){console.info('[3D] Fog not supported by this style',fogError)}
    const active=map.getLayer('ofm-buildings-3d');
    if(!active)throw new Error('Warstwa budynków nie została zamontowana');
    set3DDiagnostic('3D: MAP + BUDYNKI OK','ok');
    console.info('[3D] buildings layer mounted', {sourceId,sourceLayer:'building',minzoom:14});
  }catch(e){
    console.error('[3D] building layer init failed',e);
    set3DDiagnostic('3D: ERR · '+String(e.message||e).slice(0,44),'error');
  }
}

/* MapLibre owns all roads, intersections, roundabouts and buildings.
   Three.js contributes only a sports-car custom layer in MapLibre's WebGL context. */
let vehicleLayer=null,vehicleScene=null,vehicleCamera=null,vehicleRenderer=null,vehicleRoot=null,vehicleModel=null,vehicleProbeMesh=null,vehicleReady=false,vehicleRenderCount=0,vehicleRenderError='';
let currentSpeedKmh=0,lastSpeedMps=0,lastHeadingRad=0,lastGpsTime=0,lateralAcceleration=0;
let testDriveActive=false,testDriveDistance=0,testDriveSpeed=11,testDriveTotal=0,lastMiniMapUpdate=0;
const RUNTIME_BUILD='TOD-AUTO-1226R';
function updateRuntimeAudit(){
 const el=$('runtime-audit');if(!el)return;
 let glOK=false,threeOK=!!(window.THREE&&window.THREE.WebGLRenderer);
 try{const gl=map?.getCanvas()?.getContext('webgl2')||map?.getCanvas()?.getContext('webgl');glOK=!!gl&&!gl.isContextLost()}catch(e){window.__carErr=e?.message||String(e)}
 let layerPresent=false;
 try{layerPresent=!!map?.getLayer('car-3d')}catch(e){window.__carErr=e?.message||String(e)}
 const hasObject=!!(vehicleRoot&&vehicleModel&&vehicleModel.children.length>0&&vehicleRoot.children.includes(vehicleModel));
 const rendered=vehicleRenderCount>0;
 const carYes=hasObject&&layerPresent&&vehicleReady&&rendered&&!vehicleRenderError;
 const err=String(window.__carErr||vehicleRenderError||(!threeOK?'THREE global unavailable':!layerPresent?'custom layer not mounted':!hasObject?'car mesh/group missing':!vehicleReady?'onAdd not completed':!rendered?'render has not completed':'none')).replace(/\\s+/g,' ').slice(0,84);
 el.title='THREE='+threeOK+'; LAYER='+layerPresent+'; OBJECT='+hasObject+'; READY='+vehicleReady+'; FRAMES='+vehicleRenderCount+'; ERR='+err;
 el.textContent='CAM: MAP-FOLLOW | TOD: '+(todCurrent.phase||'AUTO')+' | CAR: '+(carYes?'OK':'NO')+' | BUILD: '+TOD_BUILD;
 el.dataset.gl=glOK?'ok':'err';el.dataset.car=carYes?'yes':'no';el.dataset.layer=layerPresent?'ok':'missing';el.dataset.three=threeOK?'ok':'missing';
}
// Restored 2D minimap helpers. The main MapLibre map remains untouched.
function initMiniMap(){
 try{
  const container=$('mini-map');
  if(!container)return;
  if(miniMap){if(miniMap.getContainer()!==container){miniMap.remove();miniMap=null}else{updateRuntimeAudit();return}}
  miniMap=new maplibregl.Map({
   container,style:'https://tiles.openfreemap.org/styles/liberty',
   center:position||[19,52],zoom:16,pitch:0,bearing:0,
   interactive:false,attributionControl:false,fadeDuration:0,
   antialias:false,pixelRatio:1,cooperativeGestures:false
  });
  miniMap.on('load',()=>{
   try{
    if(route?.geometry)drawMiniRoute(route.geometry);
    if(position)syncMiniMap();
   }catch(error){console.warn('[mini-map] initial sync failed',error)}
  });
  miniMap.on('error',e=>console.warn('[mini-map] map tile/style error',e?.error||e));
 }catch(error){console.error('[mini-map] init failed',error)}
}
function drawMiniRoute(geometry){
 try{
  if(!miniMap||!geometry?.coordinates?.length)return;
  const apply=()=>{
   if(!miniMap||!miniMap.isStyleLoaded())return;
   const feature={type:'Feature',properties:{},geometry};
   if(miniMap.getSource('mini-route'))miniMap.getSource('mini-route').setData(feature);
   else{
    miniMap.addSource('mini-route',{type:'geojson',data:feature});
    miniMap.addLayer({id:'mini-route-casing',type:'line',source:'mini-route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#111827','line-width':6}});
    miniMap.addLayer({id:'mini-route-line',type:'line',source:'mini-route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ff4f91','line-width':3}});
   }
  };
  if(miniMap.isStyleLoaded())apply();else miniMap.once('load',apply);
 }catch(error){console.warn('[mini-map] route draw failed',error)}
}
function syncMiniMap(){
 try{
  if(!miniMap||!position)return;
  miniMap.jumpTo({center:position,zoom:16.5,pitch:0,bearing:0});
 }catch(error){console.warn('[mini-map] position sync failed',error)}
}
function makeVehicleModel(){
  const T=THREE,g=new T.Group();
  const paint=new T.MeshBasicMaterial({color:0xfff0d8});paint.userData.role='body';
  const dark=new T.MeshBasicMaterial({color:0x080d16});
  const glass=new T.MeshBasicMaterial({color:0x030811});glass.userData.role='glass';
  const rubber=new T.MeshBasicMaterial({color:0x080b10});
  const alloy=new T.MeshBasicMaterial({color:0x9baebc});
  const red=new T.MeshBasicMaterial({color:0xff082f});red.userData.role='tail';
  const white=new T.MeshBasicMaterial({color:0xdff7ff});white.userData.role='head';
  function addBox(w,h,d,mat,x,y,z,rx=0){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);mesh.rotation.x=rx;mesh.frustumCulled=false;g.add(mesh);return mesh;
  }
  // Body proportions are authored directly in world-local XYZ: X=width, Y=height, Z=length.
  addBox(2.02,.58,4.55,paint,0,.64,0);
  addBox(1.86,.22,1.05,dark,0,.43,1.63);
  addBox(1.92,.24,.92,paint,0,.56,-1.78);
  // Raised cabin and clearly sloped front/rear glass.
  addBox(1.66,.68,1.98,dark,0,1.05,-.02);
  addBox(1.54,.12,1.12,dark,0,1.43,-.08);
  addBox(1.48,.055,.78,glass,0,1.18,-.91,-.48);
  addBox(1.55,.075,.78,glass,0,1.19,.96,.48);
  // Front/rear bumpers, side skirts and mirrors.
  addBox(1.72,.13,.16,dark,0,.42,-2.14);
  addBox(1.72,.13,.16,dark,0,.42,2.14);
  addBox(.12,.16,2.75,dark,-.94,.39,0);addBox(.12,.16,2.75,dark,.94,.39,0);
  addBox(.20,.13,.30,paint,-1.03,.91,-.66);addBox(.20,.13,.30,paint,1.03,.91,-.66);
  // Four visible wheels with alloy hubs.
  for(const x of [-.99,.99])for(const z of [-1.38,1.38]){
    const tire=new T.Mesh(new T.CylinderGeometry(.37,.37,.25,24),rubber);
    tire.rotation.z=Math.PI/2;tire.position.set(x,.37,z);tire.frustumCulled=false;g.add(tire);
    const rim=new T.Mesh(new T.CylinderGeometry(.235,.235,.265,24),alloy);
    rim.rotation.z=Math.PI/2;rim.position.set(x,.37,z);rim.frustumCulled=false;g.add(rim);
    const hub=new T.Mesh(new T.CylinderGeometry(.075,.075,.275,16),dark);
    hub.rotation.z=Math.PI/2;hub.position.set(x,.37,z);hub.frustumCulled=false;g.add(hub);
  }
  // Rear LED light bar and front headlamps.
  addBox(1.88,.16,.095,red,0,.91,2.30);
  addBox(1.98,.055,.12,new T.MeshBasicMaterial({color:0xff5570}),0,.91,2.36);
  addBox(.50,.12,.08,white,-.64,.78,-2.18);addBox(.50,.12,.08,white,.64,.78,-2.18);
  addBox(1.82,.20,.18,dark,0,.40,2.22);
  g.scale.setScalar(1.48);
  g.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
  return g;
}
function createVehicleCustomLayer(){
 // A JS layer object is not proof that MapLibre mounted it. The previous
 // guard returned forever when vehicleLayer existed but style reload removed it.
 if(vehicleLayer&&map?.getLayer(vehicleLayer.id)){updateRuntimeAudit();return}
 if(vehicleLayer&&!map?.getLayer(vehicleLayer.id)){
  console.warn('[CAR] stale custom-layer reference; rebuilding after style reload');
  vehicleLayer=null;vehicleReady=false;vehicleRenderCount=0;
 }
 if(!window.THREE){vehicleRenderError='THREE global missing';window.__carErr=vehicleRenderError;console.error('[CAR] Three.js library unavailable');updateRuntimeAudit();return}
 if(!map||!map.isStyleLoaded()){console.info('[CAR] waiting for MapLibre style.load');window.__carErr='MapLibre style not loaded; retry queued';if(map){map.once('idle',()=>{if(!map.getLayer('car-3d'))createVehicleCustomLayer()})}updateRuntimeAudit();return}
 vehicleRenderError='';window.__carErr='';
 vehicleLayer={id:'car-3d',type:'custom',renderingMode:'3d',
  onAdd(mapInstance,gl){
   try{
    vehicleScene=new THREE.Scene();
    vehicleCamera=new THREE.Camera();
    vehicleCamera.matrixAutoUpdate=false;
    vehicleCamera.matrixWorld.identity();
    vehicleCamera.matrixWorldInverse.identity();
    vehicleScene.add(new THREE.HemisphereLight(0xeaf5ff,0x34404b,2.0));
    const sun=new THREE.DirectionalLight(0xffdfc1,2.0);sun.position.set(-30,60,-40);vehicleScene.add(sun);
    vehicleRoot=new THREE.Group();
    vehicleModel=makeVehicleModel();
    vehicleRoot.add(vehicleModel);
    vehicleScene.add(vehicleRoot);
    vehicleRenderer=new THREE.WebGLRenderer({canvas:mapInstance.getCanvas(),context:gl,antialias:false,alpha:true,powerPreference:'high-performance'});
    vehicleRenderer.autoClear=false;
    vehicleRenderer.setPixelRatio(1);
    // Three.js does not inherit MapLibre's drawing-buffer viewport automatically.
    // Explicitly size its renderer to the shared MapLibre canvas or its viewport can remain 0x0.
    const canvas=mapInstance.getCanvas();
    vehicleRenderer.setSize(canvas.clientWidth||canvas.width,canvas.clientHeight||canvas.height,false);
    vehicleRenderer.setViewport(0,0,canvas.width,canvas.height);
    vehicleRenderer.setScissorTest(false);
    vehicleReady=true;vehicleRenderCount=0;applyTimeOfDay(true);
    console.info('[CAR] custom layer onAdd OK; meshes='+vehicleRoot.children.length);
    updateRuntimeAudit();
   }catch(error){
    vehicleReady=false;vehicleRenderError=String(error?.stack||error);window.__carErr=error?.message||String(error);
    console.error('[CAR] onAdd failed',error);updateRuntimeAudit();
    set3DDiagnostic('AUTO ERR · onAdd','error');
   }
  },
  render(gl,matrix){
   if(!vehicleReady||!vehicleRoot||!vehicleScene||!vehicleRenderer)return;
   if(!position){updateRuntimeAudit();return}
   try{
    const merc=maplibregl.MercatorCoordinate.fromLngLat({lng:position[0],lat:position[1]},0.8);
    const meterScale=merc.meterInMercatorCoordinateUnits();
    if(!Number.isFinite(merc.x)||!Number.isFinite(merc.y)||!Number.isFinite(meterScale)||meterScale<=0)throw new Error('Invalid MercatorCoordinate / scale');
    const bearing=(Number.isFinite(currentHeading)?currentHeading:0)*Math.PI/180;
    // MapLibre's custom-layer matrix is the view-projection matrix. Keep the
    // standard MapLibre Y-up conversion and disable per-mesh frustum culling.
    const modelMatrix=new THREE.Matrix4()
      .makeTranslation(merc.x,merc.y,merc.z)
      .scale(new THREE.Vector3(meterScale,-meterScale,meterScale))
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI/2))
      .multiply(new THREE.Matrix4().makeRotationZ(bearing));
    vehicleCamera.projectionMatrix.fromArray(matrix).multiply(modelMatrix);
    vehicleCamera.projectionMatrixInverse.copy(vehicleCamera.projectionMatrix).invert();
    vehicleCamera.matrixWorld.identity();
    vehicleCamera.matrixWorldInverse.identity();
    vehicleRoot.position.set(0,0,0);
    vehicleRoot.rotation.set(0,0,0);
    vehicleRoot.scale.set(2.85,2.85,2.85);
    vehicleRoot.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
    // MapLibre and Three.js share one WebGL context: reset before and after.
    vehicleRenderer.resetState();
    const canvas=map.getCanvas();
    // Re-sync viewport after MapLibre/iOS Safari canvas resizes.
    vehicleRenderer.setSize(canvas.clientWidth||canvas.width,canvas.clientHeight||canvas.height,false);
    vehicleRenderer.setViewport(0,0,canvas.width,canvas.height);
    vehicleRenderer.render(vehicleScene,vehicleCamera);
    vehicleRenderer.resetState();
    vehicleRenderCount++;
    vehicleRenderError='';
    if(vehicleRenderCount===1)console.info('[CAR] first custom-layer frame rendered', {lng:position[0],lat:position[1],meterScale});
    updateRuntimeAudit();
   }catch(error){
    vehicleRenderError=String(error?.stack||error);window.__carErr=error?.message||String(error);
    console.error('[CAR] render failed',error);
    updateRuntimeAudit();
    set3DDiagnostic('AUTO ERR · render','error');
   }
  },
  onRemove(){
   try{vehicleRenderer?.dispose()}catch(e){}
   vehicleRenderer=null;vehicleScene=null;vehicleRoot=null;vehicleModel=null;vehicleProbeMesh=null;vehicleReady=false;vehicleRenderCount=0;
   updateRuntimeAudit();
  }
 };
 try{
  const before=(map.getStyle().layers||[]).find(l=>l.type==='symbol')?.id;
  map.addLayer(vehicleLayer);
  console.info('[CAR] custom layer added to MapLibre style');
  map.triggerRepaint();
  updateRuntimeAudit();
 }catch(error){
  vehicleLayer=null;vehicleRenderError=String(error?.stack||error);window.__carErr=error?.message||String(error);
  console.error('[CAR] map.addLayer failed',error);
  updateRuntimeAudit();
  set3DDiagnostic('AUTO ERR · addLayer','error');
 }
}
function refreshVehicleLayer(){if(vehicleLayer&&map.getLayer(vehicleLayer.id)){map.triggerRepaint();updateRuntimeAudit()}}
function enterGameplay3D(){
 try{
  document.body.classList.add('camera-3d','gameplay-3d');map.resize();
  if(!map.isStyleLoaded())throw Error('Styl mapy jeszcze się ładuje');
  add3DBuildings();createVehicleCustomLayer();setPoiClutter(true);
  if(position)updateChaseCamera(true);
  set3DDiagnostic('3D: MAPLIBRE + SPORT CAR','ok');
  status('Prawdziwa mapa 3D i samochód sportowy aktywne.');
 }catch(e){console.error('[3D] init failed',e);set3DDiagnostic('3D ERR · '+String(e.message||e).slice(0,38),'error');status('Błąd widoku 3D: '+(e.message||e))}
}
function leaveGameplay3D(){document.body.classList.remove('gameplay-3d');setPoiClutter(false);map?.resize()}
let chaseCameraLastAt=0,chaseCameraHeading=null,chaseCameraCenter=null;
function updateChaseCamera(force=false){
 if(!position||!map||!map.isStyleLoaded())return;
 const now=performance.now();if(!force&&now-chaseCameraLastAt<33)return;chaseCameraLastAt=now;
 const raw=Number.isFinite(currentHeading)?currentHeading:map.getBearing();
 if(chaseCameraHeading===null)chaseCameraHeading=raw;
 const delta=((raw-chaseCameraHeading+540)%360)-180;chaseCameraHeading=(chaseCameraHeading+delta*.32+360)%360;
 const speed=Math.max(0,currentSpeedKmh),headingRad=chaseCameraHeading*Math.PI/180;
 const ahead=Math.min(18,7+speed*.13);
 const center=[position[0]+Math.sin(headingRad)*ahead/(111320*Math.max(.2,Math.cos(position[1]*Math.PI/180))),position[1]+Math.cos(headingRad)*ahead/111320];
  const blend=force?1:.18;const smoothCenter=chaseCameraCenter? [chaseCameraCenter[0]+(center[0]-chaseCameraCenter[0])*blend,chaseCameraCenter[1]+(center[1]-chaseCameraCenter[1])*blend]:center;chaseCameraCenter=smoothCenter;map.jumpTo({center:smoothCenter,zoom:19.15-Math.min(.18,speed/150*.18),pitch:78,bearing:chaseCameraHeading,padding:{top:175,bottom:245,left:0,right:0}});
}
function advanceTestDrive(now){
 if(testDriveActive&&route?.geometry?.coordinates?.length){
  const coords=route.geometry.coordinates,dt=Math.min(.05,Math.max(0,(now-(advanceTestDrive.last||now))/1000));advanceTestDrive.last=now;
  testDriveDistance=Math.min(testDriveTotal,testDriveDistance+testDriveSpeed*dt);
  let walk=testDriveDistance,index=1;
  while(index<coords.length-1){const seg=distanceMeters(coords[index-1],coords[index]);if(walk<=seg)break;walk-=seg;index++}
  const a=coords[index-1],b=coords[Math.min(index,coords.length-1)],seg=distanceMeters(a,b),t=Math.max(0,Math.min(1,walk/Math.max(.01,seg)));
  position=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  currentHeading=(Math.atan2(b[0]-a[0],b[1]-a[1])*180/Math.PI+360)%360;
  if(marker){marker.setLngLat(position);marker.getElement().style.display='grid'}
  if(miniMap&&now-lastMiniMapUpdate>280){syncMiniMap();lastMiniMapUpdate=now}
  currentSpeedKmh=Math.round(testDriveSpeed*3.6);$('speed').textContent=currentSpeedKmh;
  const remain=Math.max(0,testDriveTotal-testDriveDistance);$('remaining').textContent=formatDistance(remain);$('eta').textContent=formatDuration(remain/testDriveSpeed);
  $('gpsState').textContent='TRYB TESTOWY';$('accuracy').textContent='SYMULACJA GPS';
  updateChaseCamera();if(now-lastMiniMapUpdate>280){syncMiniMap();lastMiniMapUpdate=now}
  if(marker){marker.setLngLat(position);marker.setRotation(currentHeading)}refreshVehicleLayer();updateRuntimeAudit();
  if(testDriveDistance>=testDriveTotal){testDriveActive=false;$('gpsState').textContent='TEST ZAKOŃCZONY';$('speed').textContent='0';status('Test jazdy zakończony.')}
 }
 requestAnimationFrame(advanceTestDrive);
}
function setView(mode){try{const is3d=mode==='3d';$('view2d').classList.toggle('active',!is3d);$('view3d').classList.toggle('active',is3d);$('view2d').setAttribute('aria-pressed',String(!is3d));$('view3d').setAttribute('aria-pressed',String(is3d));if(is3d){enterGameplay3D();setPoiClutter(true);document.body.classList.add('camera-3d','gameplay-3d')}else{document.body.classList.remove('camera-3d','gameplay-3d','test-drive-mode');setPoiClutter(false);set3DDiagnostic('3D: OFF','off')}const center=position||map.getCenter().toArray();map.stop();map.easeTo({center,zoom:is3d?19.15:14,pitch:is3d?78:0,bearing:is3d?currentHeading:0,padding:is3d?{top:200,bottom:80,left:0,right:0}:{top:0,bottom:0,left:0,right:0},duration:650,essential:true});if(is3d){createVehicleCustomLayer();initMiniMap();if(position)updateChaseCamera(true);updateRuntimeAudit()}}catch(e){console.error('[3D] toggle failed',e);set3DDiagnostic('3D: ERR · '+String(e.message||e).slice(0,44),'error');status('Nie udało się przełączyć widoku 3D: '+(e.message||e))}}
$('view2d').onclick=()=>setView('2d');$('view3d').onclick=()=>setView('3d');
$('search-toggle').onclick=()=>{const open=document.body.classList.toggle('search-open');$('search-toggle').setAttribute('aria-expanded',String(open));$('search-toggle').textContent=open?'×':'⌕';};

function locate(){if(!navigator.geolocation){status('Ta przeglądarka nie obsługuje GPS.');return}status('Pobieranie lokalizacji…');navigator.geolocation.getCurrentPosition(p=>{updatePosition(p);if(watchId===null)watchId=navigator.geolocation.watchPosition(updatePosition,onGeoError,{enableHighAccuracy:true,maximumAge:1000,timeout:20000})},onGeoError,{enableHighAccuracy:true,timeout:15000,maximumAge:2000})}
function onGeoError(e){$('gpsState').textContent='GPS · BŁĄD';status(e.code===1?'Brak zgody na lokalizację. Włącz ją dla Safari.':'Nie udało się pobrać GPS: '+e.message)}
function updatePosition(p){const previousPosition=position;position=[p.coords.longitude,p.coords.latitude];lastAccuracy=p.coords.accuracy;if(Number.isFinite(p.coords.heading)&&p.coords.heading>=0)currentHeading=p.coords.heading;if(!marker){const n=document.createElement('div');n.className='car-marker';n.innerHTML='<span class="car-body"><i class="car-glass"></i><i class="car-rear-glass"></i><i class="car-headlights"></i></span>';marker=new maplibregl.Marker({element:n,rotationAlignment:'map'}).setLngLat(position).addTo(map);map.flyTo({center:position,zoom:15,pitch:0,duration:900})}else marker.setLngLat(position);if(marker&&Number.isFinite(currentHeading)){marker.setRotation(currentHeading);marker.getElement().style.display='grid'}if(miniMap)syncMiniMap();currentSpeedKmh=Math.round(Math.max(0,p.coords.speed||0)*3.6);const speedMps=Math.max(0,p.coords.speed||0);const headingRad=currentHeading*Math.PI/180;const gpsTime=p.timestamp||Date.now();const gpsDt=lastGpsTime?Math.max(.5,(gpsTime-lastGpsTime)/1000):1;if(previousPosition&&Number.isFinite(speedMps)){const dh=Math.atan2(Math.sin(headingRad-lastHeadingRad),Math.cos(headingRad-lastHeadingRad));lateralAcceleration=Math.max(-4,Math.min(4,speedMps*dh/gpsDt));}lastGpsTime=gpsTime;lastHeadingRad=headingRad;lastSpeedMps=speedMps;$('speed').textContent=currentSpeedKmh;$('accuracy').textContent='GPS: ±'+Math.round(lastAccuracy)+' m';$('gpsState').textContent='GPS · AKTYWNY';$('compass').textContent=headingLabel(currentHeading);if($('view3d').classList.contains('active')){updateChaseCamera();refreshVehicleLayer()}if(driving&&route){updateProgressAndManeuver();checkOffRoute()}status('GPS aktywny · dokładność ±'+Math.round(lastAccuracy)+' m')}
function headingLabel(h){return ['N','NE','E','SE','S','SW','W','NW'][Math.round(h/45)%8]}
$('locate').onclick=locate;
async function search(){const q=$('destination').value.trim();if(!q)return;status('Wyszukiwanie miejsca…');$('results').innerHTML='';try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q='+encodeURIComponent(q),{headers:{'Accept-Language':'pl'}});if(!r.ok)throw Error('Wyszukiwarka chwilowo niedostępna');const items=await r.json();if(!items.length){status('Nie znaleziono miejsca.');return}items.forEach(item=>{const d=document.createElement('div');d.className='result';d.textContent=item.display_name;d.onclick=()=>{destination=[+item.lon,+item.lat];$('destination').value=item.name||item.display_name.split(',')[0];$('results').innerHTML='';$('route').disabled=false;map.flyTo({center:destination,zoom:13,pitch:$('view3d').classList.contains('active')?55:0});status('Cel wybrany. Możesz wyznaczyć trasę.')};$('results').appendChild(d)});status('Wybierz miejsce z listy wyników.')}catch(e){status('Błąd wyszukiwania: '+e.message)}}
$('search').onclick=search;$('destination').addEventListener('keydown',e=>{if(e.key==='Enter')search()});
function drawRoute(geometry){drawMiniRoute(geometry);const feature={type:'Feature',properties:{},geometry};if(map.getSource('route-line-source'))map.getSource('route-line-source').setData(feature);else{map.addSource('route-line-source',{type:'geojson',data:feature});const before=(map.getStyle().layers||[]).find(l=>l.type==='symbol')?.id;map.addLayer({id:'route-casing',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#20202b','line-width':['interpolate',['linear'],['zoom'],12,5,19,13],'line-opacity':.98}},before);map.addLayer({id:'route-glow',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ff4f91','line-width':['interpolate',['linear'],['zoom'],12,3,19,9],'line-opacity':.35,'line-blur':2.2}},before);map.addLayer({id:'route-line',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ff6da9','line-width':['interpolate',['linear'],['zoom'],12,2.5,19,6],'line-opacity':1}},before)}}
async function requestRoute(from,to,announce){const url=routeSource+from.join(',')+';'+to.join(',')+'?overview=full&geometries=geojson&steps=true';const r=await fetch(url);if(!r.ok)throw Error('Serwer tras nie odpowiada');const data=await r.json();if(data.code!=='Ok'||!data.routes?.length)throw Error('Nie znaleziono trasy samochodowej');route=data.routes[0];stepList=(route.legs||[]).flatMap(leg=>leg.steps||[]).filter(s=>s.maneuver);stepIndex=0;lastSpoken=-1;drawRoute(route.geometry);if(vehicleLayer)refreshVehicleLayer();$('test-drive').disabled=false;$('remaining').textContent=formatDistance(route.distance);$('eta').textContent=formatDuration(route.duration);$('start').disabled=false;updateInstruction();drawMiniRoute(route.geometry);if(announce&&voiceEnabled)speak('Trasa została przeliczona. Kontynuuj jazdę.')}
async function makeRoute(){if(!position){locate();
requestAnimationFrame(advanceTestDrive);status('Czekam na GPS. Po uzyskaniu pozycji kliknij ponownie WYZNACZ TRASĘ.');return}if(!destination)return;status('Wyznaczanie trasy samochodowej…');try{await requestRoute(position,destination,false);const bounds=new maplibregl.LngLatBounds();route.geometry.coordinates.forEach(c=>bounds.extend(c));map.fitBounds(bounds,{padding:{top:250,bottom:210,left:35,right:35},duration:850,pitch:0});status('Trasa gotowa. Włącz lektora i sprawdź trasę przed jazdą.')}catch(e){status('Nie udało się wyznaczyć trasy: '+e.message)}}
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
$('test-drive').onclick=()=>{if(!route||!route.geometry?.coordinates?.length){status('Najpierw wpisz adres, wybierz wynik i wyznacz trasę.');return}if(!position){status('Czekam na lokalizację początkową GPS.');return}setView('3d');document.body.classList.add('driving-mode','test-drive-mode');testDriveDistance=0;testDriveTotal=0;for(let n=1;n<route.geometry.coordinates.length;n++)testDriveTotal+=distanceMeters(route.geometry.coordinates[n-1],route.geometry.coordinates[n]);advanceTestDrive.last=performance.now();testDriveActive=true;driving=true;document.body.classList.add('camera-3d','gameplay-3d','test-drive-mode');initMiniMap();position=route.geometry.coordinates[0].slice();if(marker){marker.setLngLat(position);marker.getElement().style.display='grid'}syncMiniMap();updateChaseCamera(true);refreshVehicleLayer();$('test-drive').textContent='TEST W TOKU';$('stop').disabled=false;status('TRYB TESTOWY: samochód jedzie automatycznie po wyznaczonej trasie.');};
$('start').onclick=()=>{if(!route)return;driving=true;document.body.classList.add('driving-mode');if($('view3d').classList.contains('active'))enterGameplay3D();$('stop').disabled=false;locate();setView($('view3d').classList.contains('active')?'3d':'2d');status('Nawigacja uruchomiona. To prototyp — nie zastępuje certyfikowanej nawigacji.')};
$('stop').onclick=()=>{testDriveActive=false;currentSpeedKmh=0;$('speed').textContent='0';driving=false;document.body.classList.remove('driving-mode','test-drive-mode');chaseCamera?.reset();$('stop').disabled=true;window.speechSynthesis?.cancel();status('Nawigacja zakończona. Trasa pozostaje na mapie.')};
locate();
requestAnimationFrame(advanceTestDrive);


/* Independent Three.js driving renderer. MapLibre remains the routing map + 2D minimap. */
const DRIVE_BUILD='VICE-COLOR-1226AA';
function updateRuntimeAudit(){
 const el=$('runtime-audit');if(!el)return;
 const st=window.DriveScene?.status?.()||{model:'WAIT',camera:'CHASE',tod:'AUTO',build:DRIVE_BUILD,error:window.__driveSceneError||''};
 el.textContent='MODEL: '+st.model+' | CAM: CHASE | TOD: '+st.tod+' | BUILD: '+DRIVE_BUILD;
 el.title='Model: '+st.model+'; kamera: niezależna PerspectiveCamera; pora: '+st.tod+'; '+(st.error||'');
 el.dataset.car=st.model==='GLB'?'yes':st.model==='PROC'?'fallback':'no';
 el.dataset.gl='ok';
}
function refreshVehicleLayer(){if(window.DriveScene&&position)window.DriveScene.update(position,currentHeading,route?.geometry?.coordinates||[]);updateRuntimeAudit()}
function updateChaseCamera(force=false){if(!window.DriveScene)return;window.DriveScene.update(position,currentHeading,route?.geometry?.coordinates||[])}
function enterGameplay3D(){
 try{
  document.body.classList.add('camera-3d','gameplay-3d');
  if(!map.isStyleLoaded())throw Error('Mapa nadal się ładuje');
  initMiniMap();map.resize();miniMap?.resize();
  window.DriveScene?.update(position,currentHeading,route?.geometry?.coordinates||[]);
  setPoiClutter(false);
  updateRuntimeAudit();
  status('Niezależna kamera pościgowa Three.js aktywna. Mapa i routing pozostają w MapLibre.');
 }catch(e){console.error('[DriveScene] enter failed',e);window.__driveSceneError=e.message||String(e);updateRuntimeAudit();status('Błąd sceny 3D: '+(e.message||e))}
}
function leaveGameplay3D(){document.body.classList.remove('gameplay-3d');setPoiClutter(false);map?.resize();miniMap?.resize()}
function setView(mode){
 try{
  const is3d=mode==='3d';
  $('view2d').classList.toggle('active',!is3d);$('view3d').classList.toggle('active',is3d);
  $('view2d').setAttribute('aria-pressed',String(!is3d));$('view3d').setAttribute('aria-pressed',String(is3d));
  map.stop();
  if(is3d){
   document.body.classList.add('camera-3d','gameplay-3d');
   enterGameplay3D();
   if(position)window.DriveScene?.update(position,currentHeading,route?.geometry?.coordinates||[]);
   updateRuntimeAudit();
  }else{
   document.body.classList.remove('camera-3d','gameplay-3d','test-drive-mode');
   setPoiClutter(false);
   map.easeTo({center:position||map.getCenter().toArray(),zoom:position?15:5.5,pitch:0,bearing:0,padding:{top:0,bottom:0,left:0,right:0},duration:450,essential:true});
   map.resize();miniMap?.resize();
   updateRuntimeAudit();
  }
 }catch(e){console.error('[DriveScene] view toggle failed',e);window.__driveSceneError=e.message||String(e);updateRuntimeAudit();status('Nie udało się przełączyć widoku: '+(e.message||e))}
}
