// Korki na mapie: natężenie ruchu Mapboxa (kafle mapbox-traffic-v1, odświeżane co ok. 8 minut). Płynnych dróg nie kolorujemy.
export const SOURCE='nav-traffic',LAYERS=['jam-line','jam-closed'];
export const LEVEL={moderate:{name:'Ruch spowolniony',color:'#f0a30a'},heavy:{name:'Korek',color:'#e0301e'},severe:{name:'Bardzo duży korek',color:'#7d0f1c'},closed:{name:'Droga zamknięta',color:'#7d0f1c'}};
export const levelOf=p=>p?.closed==='yes'?'closed':LEVEL[p?.congestion]?p.congestion:null;
const color=['match',['get','congestion'],'moderate',LEVEL.moderate.color,'heavy',LEVEL.heavy.color,'severe',LEVEL.severe.color,'#000000'];
const big=['match',['get','class'],['motorway','trunk','motorway_link','trunk_link'],1.5,['primary','secondary','primary_link'],1.15,.85];
/** Linie na mapie; kierunki jezdni leżą w danych na sobie, więc odsuwamy je na prawo. */
export function addJams(map,{small=false,before}={}){
  if(map.getSource(SOURCE))return;
  map.addSource(SOURCE,{type:'vector',url:'mapbox://mapbox.mapbox-traffic-v1'});
  const w=(a,b,c)=>['interpolate',['exponential',1.5],['zoom'],9,['*',big,a],14,['*',big,b],18,['*',big,c]],base={source:SOURCE,'source-layer':'traffic',type:'line',...(small?{}:{slot:'middle'})},emis=small?{}:{'line-emissive-strength':1};
  map.addLayer({...base,id:'jam-line',filter:['all',['match',['get','congestion'],['moderate','heavy','severe'],true,false],['!=',['get','closed'],'yes']],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':small?w(1,2.6,6):w(1.2,3.4,11),'line-offset':small?w(.6,2,6):w(.7,2.4,11),'line-opacity':.92,...emis}},before);
  map.addLayer({...base,id:'jam-closed',minzoom:10,filter:['==',['get','closed'],'yes'],layout:{'line-join':'round'},paint:{'line-color':LEVEL.closed.color,'line-width':small?w(1,2.4,6):w(1.2,3,9),'line-dasharray':[1.2,1],...emis}},before);
}
export function showJams(map,on){for(const id of LAYERS)try{if(map.getLayer(id))map.setLayoutProperty(id,'visibility',on?'visible':'none')}catch(e){}}
/** Nowe dane bez przeładowania mapy. */
export function refreshJams(map){try{map.getSource(SOURCE)?.reload?.()}catch(e){console.warn('[korki]',e)}}
/** Odcinki w pobliżu do narysowania na jezdni 3D: [{level, line:[[lon,lat]...]}], najgorsze pierwsze. */
export function nearJams(features,[lon,lat],reach=450,max=60){
  const kx=Math.cos(lat*Math.PI/180)*111320,out=[],seen=new Set(),rank={closed:3,severe:2,heavy:1,moderate:0};
  for(const f of features||[]){
    const level=levelOf(f.properties);if(!level||level==='closed')continue;
    for(const line of f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.type==='MultiLineString'?f.geometry.coordinates:[]){
      let run=[];const push=()=>{if(run.length>1){const k=run[0].map(v=>v.toFixed(5)).join()+run.at(-1).map(v=>v.toFixed(5)).join();if(!seen.has(k)){seen.add(k);out.push({level,line:run})}}run=[]};
      for(const p of line){if(Math.hypot((p[0]-lon)*kx,(p[1]-lat)*110574)<reach)run.push(p);else{if(run.length){run.push(p);push()}else run=[]}}push();
    }
  }
  return out.sort((a,b)=>rank[b.level]-rank[a.level]).slice(0,max);
}
/** Punkty co `gap` metrów z kierunkiem: [{p,b}]. */
export function sample(line,gap=8){
  const out=[];let left=0;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],kx=Math.cos(a[1]*Math.PI/180)*111320,dx=(b[0]-a[0])*kx,dy=(b[1]-a[1])*110574,l=Math.hypot(dx,dy);if(l<.5)continue;
    const brg=(Math.atan2(dx,dy)*180/Math.PI+360)%360;let d=left;for(;d<=l;d+=gap)out.push({p:[a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l],b:brg});left=d-l;
    if(i===line.length-1&&left<gap-1)out.push({p:b,b:brg});
  }
  return out;
}
