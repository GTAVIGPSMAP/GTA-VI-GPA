import * as THREE from 'https://esm.sh/three@0.160.0';
import { GLTFLoader } from 'https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const $ = id => document.getElementById(id);
const status = t => { $('status').textContent = t; };
const routeSource = 'https://router.project-osrm.org/route/v1/driving/';
const CAR_MODEL_URL = 'https://cdn.mint.gg/owned-artifacts/495f3c9bf3c505d59c74d64dcfb11f2864bf28befeef77b4efad1705df8cfc01';

let position = null, destination = null, route = null, marker = null;
let watchId = null, driving = false, currentHeading = 0, lastAccuracy = null;
let voiceEnabled = false, stepList = [], stepIndex = 0, lastSpoken = -1;
let lastRecalcAt = 0, recalcBusy = false, lastCameraAt = 0, lastCameraPosition = null;
let currentSpeedKmh = 0, testDriveActive = false, testDriveDistance = 0;
let testDriveTotal = 0, testDriveLastTime = 0, testDriveSpeed = 11;
let vehicleLayer = null, mapReady = false;

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: [19, 52],
  zoom: 5.5,
  pitch: 0,
  bearing: 0,
  maxPitch: 65,
  antialias: false,
  canvasContextAttributes: { antialias: false, powerPreference: 'high-performance' }
});
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

class Vehicle3DLayer {
  constructor() {
    this.id = 'vehicle-threejs';
    this.type = 'custom';
    this.renderingMode = '3d';
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.ready = false;
    this.visible = true;
    this.lngLat = null;
    this.heading = 0;
    this.model = null;
    this.renderer = null;
    this.loader = new GLTFLoader();
    this.lastRender = 0;
    this.addLights();
  }
  addLights() {
    this.scene.add(new THREE.HemisphereLight(0xeaf5ff, 0x46505a, 1.8));
    const sun = new THREE.DirectionalLight(0xffe6c8, 2.1);
    sun.position.set(-35, 55, 45);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xb7d9ff, 0.65);
    fill.position.set(30, 18, -35);
    this.scene.add(fill);
  }
  onAdd(mapInstance, gl) {
    this.map = mapInstance;
    this.renderer = new THREE.WebGLRenderer({
      canvas: mapInstance.getCanvas(),
      context: gl,
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    status('Ładowanie modelu samochodu 3D…');
    this.loader.load(CAR_MODEL_URL, gltf => {
      this.model = gltf.scene;
      // The supplied CC0 GLB is a textured four-door drift sedan. Normalize its
      // center and scale it to a plausible road-car length (~4.3 m).
      const bounds = new THREE.Box3().setFromObject(this.model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const longest = Math.max(size.x, size.y, size.z);
      const modelScale = 4.35 / longest;
      this.model.scale.setScalar(modelScale);
      // Apply the same scale to the origin offset, then rest the tires on the road.
      this.model.position.copy(center).multiplyScalar(-modelScale);
      this.model.position.y += size.y * modelScale / 2;
      this.model.traverse(obj => {
        if (!obj.isMesh) return;
        obj.frustumCulled = true;
        if (obj.material) {
          obj.material.envMapIntensity = 0.85;
          if ('roughness' in obj.material) obj.material.roughness = Math.min(0.65, obj.material.roughness ?? 0.35);
          if ('metalness' in obj.material) obj.material.metalness = Math.max(0.12, obj.material.metalness ?? 0.15);
        }
      });
      this.root.add(this.model);
      this.ready = true;
      if (this.map) this.map.triggerRepaint();
      status('Model samochodu 3D załadowany.');
      updateVehicleLayer();
    }, undefined, error => {
      console.warn('Nie udało się pobrać modelu GLB:', error);
      status('Model 3D niedostępny. Pozostawiam znacznik GPS.');
      if (marker) marker.getElement().style.opacity = '1';
    });
  }
  setPose(lngLat, heading) {
    this.lngLat = lngLat ? [...lngLat] : null;
    this.heading = Number.isFinite(heading) ? heading : 0;
    if (this.map) this.map.triggerRepaint();
  }
  setVisible(value) {
    this.visible = !!value;
    if (this.map) this.map.triggerRepaint();
  }
  render(gl, matrix) {
    if (!this.renderer || !this.ready || !this.visible || !this.lngLat) return;
    const now = performance.now();
    // Limit custom 3D work on phones to the map's own frame cadence.
    if (now - this.lastRender < 16) return;
    this.lastRender = now;
    const merc = maplibregl.MercatorCoordinate.fromLngLat(this.lngLat, 0.12);
    const scale = merc.meterInMercatorCoordinateUnits();
    const projection = new THREE.Matrix4().fromArray(matrix);
    const translate = new THREE.Matrix4().makeTranslation(merc.x, merc.y, merc.z);
    const scaleMatrix = new THREE.Matrix4().makeScale(scale, scale, scale);
    // GLB is Y-up and points along its local Z axis. Rotate it into map Z-up,
    // then turn clockwise from geographic north using the live GPS heading.
    const toMapUp = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const heading = new THREE.Matrix4().makeRotationZ(this.heading * Math.PI / 180);
    const modelMatrix = translate.multiply(heading).multiply(scaleMatrix).multiply(toMapUp);
    this.camera.projectionMatrix.copy(projection.multiply(modelMatrix));
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
  }
  onRemove() {
    if (this.renderer) this.renderer.dispose();
    this.renderer = null;
  }
}

function updateVehicleLayer() {
  if (vehicleLayer) {
    vehicleLayer.setPose(position, currentHeading);
    vehicleLayer.setVisible($('view3d').classList.contains('active'));
  }
  if (marker) marker.getElement().style.opacity =
    $('view3d').classList.contains('active') && vehicleLayer?.ready ? '0' : '1';
}

function addMapRoadPresentation() {
  // Keep the real road network from OpenFreeMap/OSM. No synthetic road plane,
  // random buildings or fake trees are generated in this navigation renderer.
  const styleLayers = map.getStyle().layers || [];
  const firstSymbol = styleLayers.find(layer => layer.type === 'symbol');
  const before = firstSymbol?.id;
  if (!map.getLayer('gps-route-casing')) {
    map.addSource('gps-route-source', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: 'gps-route-casing', type: 'line', source: 'gps-route-source',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#15131d', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4, 17, 12], 'line-opacity': 0.78 }
    }, before);
    map.addLayer({
      id: 'gps-route-line', type: 'line', source: 'gps-route-source',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ff5798',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2.2, 17, 6],
        'line-opacity': 0.94,
        'line-blur': 0.35
      }
    }, before);
  }
}

map.on('load', () => {
  mapReady = true;
  addMapRoadPresentation();
  vehicleLayer = new Vehicle3DLayer();
  map.addLayer(vehicleLayer);
  status('Mapa gotowa. Pobieranie lokalizacji GPS…');
  if (position) updateVehicleLayer();
});

function setView(mode) {
  const is3d = mode === '3d';
  $('view2d').classList.toggle('active', !is3d);
  $('view3d').classList.toggle('active', is3d);
  $('view2d').setAttribute('aria-pressed', String(!is3d));
  $('view3d').setAttribute('aria-pressed', String(is3d));
  document.body.classList.toggle('camera-3d', is3d);
  updateVehicleLayer();
  const center = position || map.getCenter().toArray();
  map.easeTo({
    center,
    zoom: is3d ? Math.max(map.getZoom(), 16.4) : Math.max(map.getZoom(), 14),
    pitch: is3d ? 52 : 0,
    bearing: is3d ? currentHeading : 0,
    padding: is3d ? { top: 180, bottom: 110 } : { top: 0, bottom: 0 },
    duration: 650,
    essential: true
  });
}
$('view2d').onclick = () => setView('2d');
$('view3d').onclick = () => setView('3d');

function updateCamera(force = false) {
  if (!position || !driving || !mapReady) return;
  const now = performance.now();
  if (!force && now - lastCameraAt < 850) return;
  if (!force && lastCameraPosition && distanceMeters(position, lastCameraPosition) < 4) return;
  lastCameraAt = now;
  lastCameraPosition = [...position];
  const is3d = $('view3d').classList.contains('active');
  map.easeTo({
    center: position,
    zoom: is3d ? 17.1 : 16,
    pitch: is3d ? 52 : 0,
    bearing: is3d ? currentHeading : 0,
    padding: is3d ? { top: 175, bottom: 115 } : { top: 0, bottom: 0 },
    duration: 650,
    essential: true
  });
}

function locate() {
  if (!navigator.geolocation) { status('Ta przeglądarka nie obsługuje GPS.'); return; }
  status('Pobieranie lokalizacji…');
  navigator.geolocation.getCurrentPosition(p => {
    updatePosition(p);
    if (watchId === null) {
      watchId = navigator.geolocation.watchPosition(updatePosition, onGeoError, {
        enableHighAccuracy: true, maximumAge: 1500, timeout: 20000
      });
    }
  }, onGeoError, { enableHighAccuracy: true, timeout: 15000, maximumAge: 2000 });
}
function onGeoError(e) {
  $('gpsState').textContent = 'GPS · BŁĄD';
  status(e.code === 1 ? 'Brak zgody na lokalizację. Włącz ją dla Safari.' : 'Nie udało się pobrać GPS: ' + e.message);
}
function updatePosition(p) {
  const previous = position;
  position = [p.coords.longitude, p.coords.latitude];
  lastAccuracy = p.coords.accuracy;
  if (Number.isFinite(p.coords.heading) && p.coords.heading >= 0) currentHeading = p.coords.heading;
  if (!marker) {
    const node = document.createElement('div');
    node.className = 'car-marker';
    node.innerHTML = '<span class="car-body"><i class="car-glass"></i><i class="car-rear-glass"></i><i class="car-headlights"></i></span>';
    marker = new maplibregl.Marker({ element: node, rotationAlignment: 'map' }).setLngLat(position).addTo(map);
    map.flyTo({ center: position, zoom: 15, pitch: 0, duration: 700 });
  } else {
    marker.setLngLat(position);
  }
  marker.setRotation(currentHeading);
  currentSpeedKmh = Math.round(Math.max(0, p.coords.speed || 0) * 3.6);
  $('speed').textContent = currentSpeedKmh;
  $('accuracy').textContent = 'GPS: ±' + Math.round(lastAccuracy) + ' m';
  $('gpsState').textContent = 'GPS · AKTYWNY';
  $('compass').textContent = headingLabel(currentHeading);
  updateVehicleLayer();
  if (driving && route) {
    updateCamera();
    updateProgressAndManeuver();
    checkOffRoute();
  }
  status('GPS aktywny · dokładność ±' + Math.round(lastAccuracy) + ' m');
}
function headingLabel(h) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(h / 45) % 8];
}
$('locate').onclick = locate;

async function search() {
  const q = $('destination').value.trim();
  if (!q) return;
  status('Wyszukiwanie miejsca…');
  $('results').innerHTML = '';
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=' + encodeURIComponent(q), { headers: { 'Accept-Language': 'pl' } });
    if (!r.ok) throw Error('Wyszukiwarka chwilowo niedostępna');
    const items = await r.json();
    if (!items.length) { status('Nie znaleziono miejsca.'); return; }
    items.forEach(item => {
      const row = document.createElement('div');
      row.className = 'result';
      row.textContent = item.display_name;
      row.onclick = () => {
        destination = [+item.lon, +item.lat];
        $('destination').value = item.name || item.display_name.split(',')[0];
        $('results').innerHTML = '';
        $('route').disabled = false;
        map.flyTo({ center: destination, zoom: 14, pitch: $('view3d').classList.contains('active') ? 48 : 0, duration: 700 });
        status('Cel wybrany. Możesz wyznaczyć trasę.');
      };
      $('results').appendChild(row);
    });
    status('Wybierz miejsce z listy wyników.');
  } catch (e) { status('Błąd wyszukiwania: ' + e.message); }
}
$('search').onclick = search;
$('destination').addEventListener('keydown', e => { if (e.key === 'Enter') search(); });

function drawRoute(geometry) {
  const source = map.getSource('gps-route-source');
  if (source) source.setData({ type: 'Feature', properties: {}, geometry });
}
async function requestRoute(from, to, announce = false) {
  const url = routeSource + from.join(',') + ';' + to.join(',') + '?overview=full&geometries=geojson&steps=true';
  const response = await fetch(url);
  if (!response.ok) throw Error('Serwer tras nie odpowiada');
  const data = await response.json();
  if (data.code !== 'Ok' || !data.routes?.length) throw Error('Nie znaleziono trasy samochodowej');
  route = data.routes[0];
  stepList = (route.legs || []).flatMap(leg => leg.steps || []).filter(step => step.maneuver);
  stepIndex = 0;
  lastSpoken = -1;
  drawRoute(route.geometry);
  $('test-drive').disabled = false;
  $('remaining').textContent = formatDistance(route.distance);
  $('eta').textContent = formatDuration(route.duration);
  $('start').disabled = false;
  updateInstruction();
  if (announce && voiceEnabled) speak('Trasa została przeliczona. Kontynuuj jazdę.');
}
async function makeRoute() {
  if (!position) {
    locate();
    status('Czekam na GPS. Po uzyskaniu pozycji kliknij ponownie WYZNACZ TRASĘ.');
    return;
  }
  if (!destination) return;
  status('Wyznaczanie trasy samochodowej…');
  try {
    await requestRoute(position, destination);
    const bounds = new maplibregl.LngLatBounds();
    route.geometry.coordinates.forEach(c => bounds.extend(c));
    map.fitBounds(bounds, {
      padding: { top: 235, bottom: 205, left: 30, right: 30 },
      duration: 750,
      pitch: $('view3d').classList.contains('active') ? 42 : 0
    });
    status('Trasa gotowa. Sprawdź przebieg przed rozpoczęciem jazdy.');
  } catch (e) { status('Nie udało się wyznaczyć trasy: ' + e.message); }
}
$('route').onclick = makeRoute;

function formatDistance(m) { return m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m'; }
function formatDuration(s) {
  const minutes = Math.round(s / 60);
  return minutes >= 60 ? Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min' : minutes + ' min';
}
function distanceMeters(a, b) {
  const x = (a[0] - b[0]) * 111320 * Math.cos((a[1] + b[1]) * Math.PI / 360);
  const y = (a[1] - b[1]) * 111320;
  return Math.hypot(x, y);
}
function sideText(modifier) {
  if (modifier.includes('sharp left')) return 'ostro w lewo';
  if (modifier.includes('slight left')) return 'lekko w lewo';
  if (modifier.includes('left')) return 'w lewo';
  if (modifier.includes('sharp right')) return 'ostro w prawo';
  if (modifier.includes('slight right')) return 'lekko w prawo';
  if (modifier.includes('right')) return 'w prawo';
  return 'zgodnie z przebiegiem drogi';
}
function instructionFor(step) {
  const m = step.maneuver || {}, type = m.type || '', mod = m.modifier || '';
  const street = step.name ? ' w ' + step.name : '';
  if (type === 'arrive') return 'Dotarłeś do celu';
  if (type === 'depart') return 'Ruszaj' + street;
  if (type === 'roundabout' || type === 'rotary') return 'Na rondzie zjedź' + (m.exit ? ' zjazdem numer ' + m.exit : '') + street;
  if (type === 'merge') return 'Włącz się do ruchu' + street;
  if (type === 'fork') return 'Trzymaj się ' + (mod.includes('left') ? 'lewej' : 'prawej') + ' strony' + street;
  if (type === 'continue' || type === 'new name') return 'Kontynuuj jazdę' + street;
  if (type === 'end of road') return 'Na końcu drogi skręć ' + sideText(mod) + street;
  if (type === 'on ramp') return 'Wjedź na łącznicę' + street;
  if (type === 'off ramp') return 'Zjedź z drogi' + street;
  if (type === 'uturn') return 'Zawróć' + street;
  return 'Skręć ' + sideText(mod) + street;
}
function arrowFor(step) {
  const m = step?.maneuver || {}, mod = m.modifier || '';
  if (m.type === 'roundabout' || m.type === 'rotary') return '↻';
  if (m.type === 'uturn') return '↶';
  if (mod.includes('left')) return '↰';
  if (mod.includes('right')) return '↱';
  return '↑';
}
function updateInstruction() {
  if (!stepList.length) {
    $('mini-arrow').textContent = '↑';
    $('mini-street').textContent = 'GPS · GOTOWY';
    $('mini-distance').textContent = 'Oczekiwanie na trasę';
    $('instruction').textContent = 'Jedź wyznaczoną trasą';
    $('turnDistance').textContent = 'Brak szczegółowych manewrów';
    return;
  }
  const step = stepList[Math.min(stepIndex, stepList.length - 1)];
  $('mini-arrow').textContent = arrowFor(step);
  $('mini-street').textContent = step.name || 'Następny manewr';
  $('mini-distance').textContent = 'Za ' + formatDistance(step.distance || 0);
  $('instruction').textContent = instructionFor(step);
  $('turnIcon').textContent = arrowFor(step);
  $('turnDistance').textContent = step.maneuver?.type === 'arrive' ? 'Koniec trasy' : 'Za ' + formatDistance(step.distance || 0);
}
function speak(text) {
  if (!voiceEnabled || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'pl-PL';
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}
$('voice').onclick = () => {
  voiceEnabled = !voiceEnabled;
  $('voice').classList.toggle('active', voiceEnabled);
  $('voice').setAttribute('aria-pressed', String(voiceEnabled));
  $('voice').textContent = voiceEnabled ? 'LEKTOR: ON' : 'LEKTOR: OFF';
  if (voiceEnabled) {
    if (!('speechSynthesis' in window)) {
      voiceEnabled = false; $('voice').textContent = 'LEKTOR: BRAK';
      status('Ta przeglądarka nie obsługuje syntezy mowy.'); return;
    }
    speak('Polski lektor nawigacji włączony.');
  } else window.speechSynthesis?.cancel();
};
function updateProgressAndManeuver() {
  if (!route || !position) return;
  const coords = route.geometry.coordinates;
  let best = Infinity, index = 0;
  for (let i = 0; i < coords.length; i++) {
    const d = distanceMeters(position, coords[i]);
    if (d < best) { best = d; index = i; }
  }
  let remaining = 0;
  for (let i = index + 1; i < coords.length; i++) remaining += distanceMeters(coords[i - 1], coords[i]);
  $('remaining').textContent = formatDistance(remaining);
  $('progress').style.width = Math.max(0, Math.min(100, 100 - remaining / route.distance * 100)) + '%';
  if (stepList.length) {
    while (stepIndex < stepList.length - 1) {
      if (distanceMeters(position, stepList[stepIndex].maneuver.location) < 35) stepIndex++;
      else break;
    }
    updateInstruction();
    const step = stepList[stepIndex];
    if (step && step.distance > 0 && step.distance < 550 && lastSpoken !== stepIndex) {
      speak(instructionFor(step) + ' za ' + formatDistance(step.distance));
      lastSpoken = stepIndex;
    }
  }
}
function distanceToRoute(point, coords) {
  let min = Infinity;
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1], b = coords[i], lat = point[1] * Math.PI / 180;
    const sx = 111320 * Math.cos(lat), sy = 111320;
    const px = point[0] * sx, py = point[1] * sy, ax = a[0] * sx, ay = a[1] * sy;
    const bx = b[0] * sx, by = b[1] * sy, dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    min = Math.min(min, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return min;
}
function checkOffRoute() {
  if (!driving || !route || recalcBusy || Date.now() - lastRecalcAt < 15000) return;
  if (distanceToRoute(position, route.geometry.coordinates) > 85) {
    recalcBusy = true; lastRecalcAt = Date.now();
    status('Poza trasą. Przeliczanie…');
    requestRoute(position, destination, true)
      .then(() => status('Trasa została przeliczona.'))
      .catch(e => status('Nie udało się przeliczyć trasy: ' + e.message))
      .finally(() => { recalcBusy = false; });
  }
}

$('test-drive').onclick = () => {
  if (!route?.geometry?.coordinates?.length) { status('Najpierw wyznacz trasę.'); return; }
  if (!position) { status('Czekam na lokalizację początkową GPS.'); return; }
  setView('3d');
  testDriveDistance = 0; testDriveTotal = 0;
  for (let i = 1; i < route.geometry.coordinates.length; i++) {
    testDriveTotal += distanceMeters(route.geometry.coordinates[i - 1], route.geometry.coordinates[i]);
  }
  testDriveLastTime = 0; testDriveActive = true; driving = true;
  position = route.geometry.coordinates[0].slice();
  if (marker) marker.setLngLat(position);
  $('test-drive').textContent = 'TEST W TOKU';
  $('stop').disabled = false;
  status('TRYB TESTOWY: symulacja jazdy po rzeczywistej trasie.');
};
$('start').onclick = () => {
  if (!route) return;
  driving = true;
  $('stop').disabled = false;
  locate();
  setView($('view3d').classList.contains('active') ? '3d' : '2d');
  status('Nawigacja uruchomiona. Prototyp nie zastępuje certyfikowanej nawigacji.');
};
$('stop').onclick = () => {
  testDriveActive = false; currentSpeedKmh = 0; driving = false;
  $('speed').textContent = '0';
  $('stop').disabled = true;
  $('test-drive').textContent = 'TEST JAZDY';
  window.speechSynthesis?.cancel();
  status('Nawigacja zakończona. Trasa pozostaje na mapie.');
};

function animateTestDrive(now) {
  if (testDriveActive && route?.geometry?.coordinates?.length) {
    const coords = route.geometry.coordinates;
    const elapsed = testDriveLastTime ? Math.min((now - testDriveLastTime) / 1000, 0.08) : 0;
    testDriveLastTime = now;
    testDriveDistance = Math.min(testDriveTotal, testDriveDistance + testDriveSpeed * elapsed);
    let walked = 0, segment = 0;
    for (; segment < coords.length - 1; segment++) {
      const segmentLength = distanceMeters(coords[segment], coords[segment + 1]);
      if (walked + segmentLength >= testDriveDistance) break;
      walked += segmentLength;
    }
    const a = coords[Math.min(segment, coords.length - 2)];
    const b = coords[Math.min(segment + 1, coords.length - 1)];
    const length = Math.max(0.01, distanceMeters(a, b));
    const t = Math.max(0, Math.min(1, (testDriveDistance - walked) / length));
    position = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const dx = (b[0] - a[0]) * Math.cos(position[1] * Math.PI / 180), dy = b[1] - a[1];
    currentHeading = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
    if (marker) { marker.setLngLat(position); marker.setRotation(currentHeading); }
    updateVehicleLayer();
    currentSpeedKmh = Math.round(testDriveSpeed * 3.6);
    $('speed').textContent = currentSpeedKmh;
    const remaining = Math.max(0, testDriveTotal - testDriveDistance);
    $('remaining').textContent = formatDistance(remaining);
    $('eta').textContent = formatDuration(remaining / testDriveSpeed);
    $('progress').style.width = (testDriveTotal ? 100 * testDriveDistance / testDriveTotal : 0) + '%';
    $('gpsState').textContent = 'TRYB TESTOWY';
    $('accuracy').textContent = 'SYMULACJA GPS';
    updateInstruction();
    updateCamera();
    if (remaining <= 0.5) {
      testDriveActive = false; currentSpeedKmh = 0;
      $('speed').textContent = '0'; $('gpsState').textContent = 'TEST ZAKOŃCZONY';
      $('test-drive').textContent = 'POWTÓRZ TEST';
      status('Testowa jazda zakończona.');
    }
  }
  requestAnimationFrame(animateTestDrive);
}
$('locate').onclick = locate;
locate();
requestAnimationFrame(animateTestDrive);
