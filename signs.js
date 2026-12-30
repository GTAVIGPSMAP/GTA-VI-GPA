// Znaki drogowe z danych OSM (węzły traffic_sign, highway=stop, highway=give_way). Czysta logika: co to za znak i jak go ustawić.
const CODES={'B-20':'stop','A-7':'yield','D-1':'priority','D-6':'crossing','C-12':'roundabout','B-2':'noentry','D-3':'oneway'};
/** Tagi węzła → [{kind, value}], najwyżej dwa; nieznane kody pomijamy, zamiast rysować coś na oko. */
export function parseSign(t){
  if(t.highway==='stop')return [{kind:'stop'}];if(t.highway==='give_way')return [{kind:'yield'}];
  const out=[],raw=String(t.traffic_sign||'');
  for(const part of raw.split(/[;,]/)){
    const q=part.trim().replace(/^PL:/i,''),code=(q.match(/^[A-Z]-\d+[a-z]?/i)||[''])[0].toUpperCase();
    if(code==='B-33'||q==='maxspeed'){const v=parseInt((q.match(/\[(\d+)/)||[])[1]||t.maxspeed,10);if(v>=5&&v<=140)out.push({kind:'limit',value:v})}
    else if(CODES[code])out.push({kind:CODES[code]});
    else if(/^(stop|give_way)$/.test(q))out.push({kind:q==='stop'?'stop':'yield'});
  }
  return out.slice(0,2);
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
/** p: miejsce znaku, road: {q, u, oneway, half}: najbliższa jezdnia (q = punkt na osi, u = kierunek linii). Zwraca {p,u}, u = kierunek jazdy, której znak dotyczy. */
export function mountSign(t,p,road){
  const {q,u,half}=road,side=[p[0]-q[0],p[1]-q[1]],d=Math.hypot(...side),r=[-u[1],u[0]];
  const dir=t['traffic_sign:direction']||t.direction||'';let k;
  if(dir==='forward')k=1;else if(dir==='backward')k=-1;
  else if(dir!==''&&isFinite(+dir)){const a=+dir*Math.PI/180;k=dot([Math.sin(a),-Math.cos(a)],u)>0?-1:1} // kąt mówi, w którą stronę patrzy tarcza
  else k=road.oneway?1:d>.4?dot(side,r)>=0?1:-1:1;
  const w=[u[0]*k,u[1]*k],n=[r[0]*k,r[1]*k];
  // węzeł leży na osi albo na jezdni: słupek stoi przy jej prawej krawędzi
  return {u:w,p:d<half+.5?[q[0]+n[0]*(half+.95),q[1]+n[1]*(half+.95)]:p};
}
