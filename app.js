const $=id=>document.getElementById(id);
let map,position=null,destination=null,route=null,marker=null,watchId=null,driving=false,currentHeading=0,lastAccuracy=null,voiceEnabled=false,stepList=[],stepIndex=0,lastSpoken=-1,lastRecalcAt=0,recalcBusy=false,lastOffRouteNotice=0;
const status=t=>$('status').textContent=t;
const routeSource='https://router.project-osrm.org/route/v1/driving/';
map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:[19,52],zoom:5.5,pitch:0,bearing:0,antialias:true});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
map.on('load',()=>{status('Mapa gotowa. Pobieranie lokalizacji GPS…');add3DBuildings();addCar3DLayer()});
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
      if(layer.type==='background'){map.setPaintProperty(layer.id,'background-color','#9bd7c5');continue}
      if(isWater){
        if(layer.type==='fill')map.setPaintProperty(layer.id,'fill-color',source.includes('waterway')?'#22b8c5':'#19b8ca');
        if(layer.type==='line')map.setPaintProperty(layer.id,'line-color','#39c8d1');
        continue;
      }
      if(isPark||isSand){
        if(layer.type==='fill')map.setPaintProperty(layer.id,'fill-color',isSand?'#e9d69b':'#75b99b');
        if(layer.type==='background')map.setPaintProperty(layer.id,'background-color','#75b99b');
        continue;
      }
      if(isRoad){
        if(layer.type==='line'){
          const major=/motorway|trunk|primary/.test(key);
          map.setPaintProperty(layer.id,'line-color',major?'#f1e4b7':'#f0f0e9');
        }
        if(layer.type==='fill')map.setPaintProperty(layer.id,'fill-color','#e8e8df');
        continue;
      }
      if(isBuilding&&layer.type==='fill')map.setPaintProperty(layer.id,'fill-color','#b9c5c6');
    }
  }catch(e){console.warn('Vice City map palette could not be fully applied',e)}
}
function add3DBuildings(){try{
  const layers=map.getStyle().layers||[];
  const b=layers.find(l=>l['source-layer']==='building'&&l.type==='fill');
  if(!b||map.getLayer('custom-3d-buildings'))return;
  const height=['min',['coalesce',['to-number',['get','render_height']],['to-number',['get','height']],['*',['to-number',['get','building:levels']],3.2],6],120];
  const base=['coalesce',['to-number',['get','render_min_height']],['to-number',['get','min_height']],0];
  map.addLayer({id:'custom-3d-buildings',source:b.source,'source-layer':'building',type:'fill-extrusion',minzoom:14,paint:{
    'fill-extrusion-color':['interpolate',['linear'],height,0,'#b9b8ae',18,'#a9aaa3',45,'#969d9b',90,'#7f9295'],
    'fill-extrusion-height':height,'fill-extrusion-base':base,'fill-extrusion-opacity':.88,'fill-extrusion-vertical-gradient':true
  }});
}catch(e){console.warn('3D buildings unavailable',e)}}
let car3DLayer=null,car3DRoot=null,car3DGroup=null,car3DReady=false;
function addCar3DLayer(){
 if(!window.THREE||car3DReady)return;
 const T=window.THREE;
 car3DLayer={
  id:'gta-vi-3d-car',type:'custom',renderingMode:'3d',
  onAdd:function(m,gl){
   this.camera=new T.Camera();this.scene=new T.Scene();
   this.scene.add(new T.HemisphereLight(0xdff7ff,0x35404a,2.1));
   const sun=new T.DirectionalLight(0xffffff,2.4);sun.position.set(-35,70,45);this.scene.add(sun);
   const car=new T.Group();
   const paint=new T.MeshStandardMaterial({color:0xe9edf0,metalness:.68,roughness:.27});
   const dark=new T.MeshStandardMaterial({color:0x17232c,metalness:.25,roughness:.3});
   const glass=new T.MeshStandardMaterial({color:0x183849,metalness:.55,roughness:.14});
   const rubber=new T.MeshStandardMaterial({color:0x111318,roughness:.92});
   const rim=new T.MeshStandardMaterial({color:0xb8c6c9,metalness:.85,roughness:.22});
   const red=new T.MeshStandardMaterial({color:0xff243f,emissive:0x8c0015,emissiveIntensity:1.2});
   const white=new T.MeshStandardMaterial({color:0xfff0d1,emissive:0xffc66b,emissiveIntensity:.7});
   function part(g,mat,x,y,z){const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;car.add(o);return o}
   part(new T.BoxGeometry(1.82,.48,4.35),paint,0,.62,0);
   part(new T.BoxGeometry(1.68,.46,2.05),glass,0,1.02,-.12);
   part(new T.BoxGeometry(1.7,.12,1.05),paint,0,1.28,-.05);
   part(new T.BoxGeometry(1.78,.16,.34),paint,0,.48,2.08);
   part(new T.BoxGeometry(1.78,.15,.3),dark,0,.48,-2.08);
   part(new T.BoxGeometry(1.72,.1,.16),red,0,.73,-2.2);
   part(new T.BoxGeometry(1.72,.1,.13),white,0,.73,2.2);
   for(const x of [-.94,.94])for(const z of [-1.42,1.42]){
    const tire=part(new T.CylinderGeometry(.39,.39,.22,20),rubber,x,.4,z);tire.rotation.z=Math.PI/2;
    const hub=part(new T.CylinderGeometry(.2,.2,.235,16),rim,x,.4,z);hub.rotation.z=Math.PI/2;
   }
   for(const x of [-.62,.62]){part(new T.BoxGeometry(.36,.12,.08),red,x,.67,-2.23);part(new T.BoxGeometry(.34,.1,.08),white,x,.67,2.23)}
   this.root=new T.Group();this.root.rotation.x=Math.PI/2;this.root.add(car);this.scene.add(this.root);this.car=car;
   this.renderer=new T.WebGLRenderer({canvas:m.getCanvas(),context:gl,antialias:true});this.renderer.autoClear=false;
  },
  render:function(gl,matrix){
   if(!this.renderer)return;
   if(position){
    const mc=maplibregl.MercatorCoordinate.fromLngLat({lng:position[0],lat:position[1]},0);
    const scale=mc.meterInMercatorCoordinateUnits();
    this.root.position.set(mc.x,mc.y,mc.z||0);this.root.scale.set(scale,scale,scale);
    this.car.rotation.y=-currentHeading*Math.PI/180;
    this.root.visible=document.body.classList.contains('camera-3d');
   }
   this.camera.projectionMatrix=new T.Matrix4().fromArray(matrix);
   this.renderer.resetState();this.renderer.render(this.scene,this.camera);
  }
 };
 map.addLayer(car3DLayer);car3DReady=true;
}

function setView(mode){const is3d=mode==='3d';document.body.classList.toggle('camera-3d',is3d);if(car3DLayer?.root)car3DLayer.root.visible=is3d;$('view2d').classList.toggle('active',!is3d);$('view3d').classList.toggle('active',is3d);$('view2d').setAttribute('aria-pressed',String(!is3d));$('view3d').setAttribute('aria-pressed',String(is3d));const center=position||map.getCenter().toArray();map.easeTo({center,zoom:is3d?Math.max(map.getZoom(),17.5):Math.max(map.getZoom(),14),pitch:is3d?68:0,bearing:is3d?currentHeading:0,padding:is3d?{top:190,bottom:0}:{top:0,bottom:0},duration:800})}
$('view2d').onclick=()=>setView('2d');$('view3d').onclick=()=>setView('3d');
function locate(){if(!navigator.geolocation){status('Ta przeglądarka nie obsługuje GPS.');return}status('Pobieranie lokalizacji…');navigator.geolocation.getCurrentPosition(p=>{updatePosition(p);if(watchId===null)watchId=navigator.geolocation.watchPosition(updatePosition,onGeoError,{enableHighAccuracy:true,maximumAge:1000,timeout:20000})},onGeoError,{enableHighAccuracy:true,timeout:15000,maximumAge:2000})}
function onGeoError(e){$('gpsState').textContent='GPS · BŁĄD';status(e.code===1?'Brak zgody na lokalizację. Włącz ją dla Safari.':'Nie udało się pobrać GPS: '+e.message)}
function updatePosition(p){position=[p.coords.longitude,p.coords.latitude];lastAccuracy=p.coords.accuracy;if(Number.isFinite(p.coords.heading)&&p.coords.heading>=0)currentHeading=p.coords.heading;if(!marker){const n=document.createElement('div');n.className='car-marker';n.innerHTML='<span class="car-body"><i class="car-glass"></i><i class="car-rear-glass"></i><i class="car-headlights"></i></span>';marker=new maplibregl.Marker({element:n,rotationAlignment:'map'}).setLngLat(position).addTo(map);map.flyTo({center:position,zoom:15,pitch:0,duration:900})}else marker.setLngLat(position);if(marker&&Number.isFinite(currentHeading))marker.setRotation(currentHeading);if(car3DReady&&car3DLayer&&car3DLayer.root){car3DLayer.root.visible=document.body.classList.contains('camera-3d')}$('speed').textContent=Math.round(Math.max(0,p.coords.speed||0)*3.6);$('accuracy').textContent='GPS: ±'+Math.round(lastAccuracy)+' m';$('gpsState').textContent='GPS · AKTYWNY';$('compass').textContent=headingLabel(currentHeading);if(driving&&route){const is3d=$('view3d').classList.contains('active');map.easeTo({center:position,zoom:is3d?17.8:16,pitch:is3d?68:0,bearing:is3d?currentHeading:0,padding:is3d?{top:190,bottom:0}:{top:0,bottom:0},duration:350});updateProgressAndManeuver();checkOffRoute()}status('GPS aktywny · dokładność ±'+Math.round(lastAccuracy)+' m')}
function headingLabel(h){return ['N','NE','E','SE','S','SW','W','NW'][Math.round(h/45)%8]}
$('locate').onclick=locate;
async function search(){const q=$('destination').value.trim();if(!q)return;status('Wyszukiwanie miejsca…');$('results').innerHTML='';try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q='+encodeURIComponent(q),{headers:{'Accept-Language':'pl'}});if(!r.ok)throw Error('Wyszukiwarka chwilowo niedostępna');const items=await r.json();if(!items.length){status('Nie znaleziono miejsca.');return}items.forEach(item=>{const d=document.createElement('div');d.className='result';d.textContent=item.display_name;d.onclick=()=>{destination=[+item.lon,+item.lat];$('destination').value=item.name||item.display_name.split(',')[0];$('results').innerHTML='';$('route').disabled=false;map.flyTo({center:destination,zoom:13,pitch:$('view3d').classList.contains('active')?55:0});status('Cel wybrany. Możesz wyznaczyć trasę.')};$('results').appendChild(d)});status('Wybierz miejsce z listy wyników.')}catch(e){status('Błąd wyszukiwania: '+e.message)}}
$('search').onclick=search;$('destination').addEventListener('keydown',e=>{if(e.key==='Enter')search()});
function drawRoute(geometry){const feature={type:'Feature',properties:{},geometry};if(map.getSource('route-line-source'))map.getSource('route-line-source').setData(feature);else{map.addSource('route-line-source',{type:'geojson',data:feature});map.addLayer({id:'route-casing',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#10101d','line-width':10,'line-opacity':.8}});map.addLayer({id:'route-line',type:'line',source:'route-line-source',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ff5b9b','line-width':5,'line-opacity':.96}})}}
async function requestRoute(from,to,announce){const url=routeSource+from.join(',')+';'+to.join(',')+'?overview=full&geometries=geojson&steps=true';const r=await fetch(url);if(!r.ok)throw Error('Serwer tras nie odpowiada');const data=await r.json();if(data.code!=='Ok'||!data.routes?.length)throw Error('Nie znaleziono trasy samochodowej');route=data.routes[0];stepList=(route.legs||[]).flatMap(leg=>leg.steps||[]).filter(s=>s.maneuver);stepIndex=0;lastSpoken=-1;drawRoute(route.geometry);$('remaining').textContent=formatDistance(route.distance);$('eta').textContent=formatDuration(route.duration);$('start').disabled=false;updateInstruction();if(announce&&voiceEnabled)speak('Trasa została przeliczona. Kontynuuj jazdę.')}
async function makeRoute(){if(!position){locate();status('Czekam na GPS. Po uzyskaniu pozycji kliknij ponownie WYZNACZ TRASĘ.');return}if(!destination)return;status('Wyznaczanie trasy samochodowej…');try{await requestRoute(position,destination,false);const bounds=new maplibregl.LngLatBounds();route.geometry.coordinates.forEach(c=>bounds.extend(c));map.fitBounds(bounds,{padding:{top:250,bottom:210,left:35,right:35},duration:850,pitch:$('view3d').classList.contains('active')?45:0});status('Trasa gotowa. Włącz lektora i sprawdź trasę przed jazdą.')}catch(e){status('Nie udało się wyznaczyć trasy: '+e.message)}}
function formatDistance(m){return m>=1000?(m/1000).toFixed(1)+' km':Math.round(m)+' m'}
function formatDuration(s){const m=Math.round(s/60);return m>=60?Math.floor(m/60)+' h '+m%60+' min':m+' min'}
function distanceMeters(a,b){const x=(a[0]-b[0])*111320*Math.cos((a[1]+b[1])*Math.PI/360),y=(a[1]-b[1])*111320;return Math.hypot(x,y)}
function instructionFor(s){const m=s.maneuver||{},type=m.type||'',mod=m.modifier||'';const street=s.name?' w '+s.name:'';if(type==='arrive')return 'Dotarłeś do celu';if(type==='depart')return 'Ruszaj'+street;if(type==='roundabout'||type==='rotary')return 'Na rondzie zjedź'+(m.exit?' zjazdem numer '+m.exit:'')+street;if(type==='merge')return 'Włącz się do ruchu'+street;if(type==='fork')return 'Trzymaj się '+(mod.includes('left')?'lewej':'prawej')+' strony'+street;if(type==='continue'||type==='new name')return 'Kontynuuj jazdę'+street;if(type==='end of road')return 'Na końcu drogi skręć '+sideText(mod)+street;if(type==='on ramp')return 'Wjedź na łącznicę'+street;if(type==='off ramp')return 'Zjedź z drogi'+street;if(type==='uturn')return 'Zawróć'+street;return 'Skręć '+sideText(mod)+street}
function sideText(m){if(m.includes('sharp left'))return 'ostro w lewo';if(m.includes('slight left'))return 'lekko w lewo';if(m.includes('left'))return 'w lewo';if(m.includes('sharp right'))return 'ostro w prawo';if(m.includes('slight right'))return 'lekko w prawo';if(m.includes('right'))return 'w prawo';return 'zgodnie z przebiegiem drogi'}
function arrowFor(s){const m=s?.maneuver||{},mod=m.modifier||'';if(m.type==='roundabout'||m.type==='rotary')return '↻';if(m.type==='uturn')return '↶';if(mod.includes('left'))return '↰';if(mod.includes('right'))return '↱';return '↑'}
function updateInstruction(){if(!stepList.length){$('instruction').textContent='Jedź wyznaczoną trasą';$('turnDistance').textContent='Brak szczegółowych manewrów';return}const s=stepList[Math.min(stepIndex,stepList.length-1)];$('instruction').textContent=instructionFor(s);$('turnIcon').textContent=arrowFor(s);$('turnDistance').textContent='Za '+formatDistance(s.distance||0);if(s.maneuver?.type==='arrive')$('turnDistance').textContent='Koniec trasy'}
function speak(t){if(!voiceEnabled||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='pl-PL';u.rate=1;u.pitch=1;window.speechSynthesis.speak(u)}
$('voice').onclick=()=>{voiceEnabled=!voiceEnabled;$('voice').classList.toggle('active',voiceEnabled);$('voice').setAttribute('aria-pressed',String(voiceEnabled));$('voice').textContent=voiceEnabled?'LEKTOR: ON':'LEKTOR: OFF';if(voiceEnabled){if(!('speechSynthesis'in window)){voiceEnabled=false;$('voice').textContent='LEKTOR: BRAK';status('Ta przeglądarka nie obsługuje syntezy mowy.');return}speak('Polski lektor nawigacji włączony.')}else window.speechSynthesis?.cancel()};
function updateProgressAndManeuver(){if(!route||!position)return;const coords=route.geometry.coordinates;let best=Infinity,index=0;for(let i=0;i<coords.length;i++){const d=distanceMeters(position,coords[i]);if(d<best){best=d;index=i}}let remaining=0;for(let i=index+1;i<coords.length;i++)remaining+=distanceMeters(coords[i-1],coords[i]);$('remaining').textContent=formatDistance(remaining);$('progress').style.width=Math.max(0,Math.min(100,100-remaining/route.distance*100))+'%';if(stepList.length){while(stepIndex<stepList.length-1){const loc=stepList[stepIndex].maneuver.location;if(distanceMeters(position,loc)<35)stepIndex++;else break}updateInstruction();const s=stepList[stepIndex];if(s&&s.distance>0&&s.distance<550&&lastSpoken!==stepIndex){speak(instructionFor(s)+' za '+formatDistance(s.distance));lastSpoken=stepIndex}}}
function distanceToRoute(point,coords){let min=Infinity;for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i],lat=point[1]*Math.PI/180,scaleX=111320*Math.cos(lat),scaleY=111320,px=point[0]*scaleX,py=point[1]*scaleY,ax=a[0]*scaleX,ay=a[1]*scaleY,bx=b[0]*scaleX,by=b[1]*scaleY,dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(px-(ax+t*dx),py-(ay+t*dy));if(d<min)min=d}return min}
function checkOffRoute(){if(!driving||!route||recalcBusy||Date.now()-lastRecalcAt<15000)return;const off=distanceToRoute(position,route.geometry.coordinates);if(off>85){recalcBusy=true;lastRecalcAt=Date.now();status('Poza trasą. Przeliczanie…');requestRoute(position,destination,true).then(()=>status('Trasa została przeliczona.')).catch(e=>status('Nie udało się przeliczyć trasy: '+e.message)).finally(()=>recalcBusy=false)}}
$('route').onclick=makeRoute;
$('start').onclick=()=>{if(!route)return;driving=true;document.body.classList.add('driving-mode');$('stop').disabled=false;locate();setView($('view3d').classList.contains('active')?'3d':'2d');status('Nawigacja uruchomiona. To prototyp — nie zastępuje certyfikowanej nawigacji.')};
$('stop').onclick=()=>{driving=false;document.body.classList.remove('driving-mode');$('stop').disabled=true;window.speechSynthesis?.cancel();status('Nawigacja zakończona. Trasa pozostaje na mapie.')};
locate();