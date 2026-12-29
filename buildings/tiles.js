// Kafle budynków: siatka Web Mercator, stały poziom 15 (ok. 780 m na szerokości Polski).
export const Z=15;
const D=Math.PI/180;
export const tileOf=(lon,lat,z=Z)=>[Math.floor((lon+180)/360*2**z),Math.floor((1-Math.asinh(Math.tan(lat*D))/Math.PI)/2*2**z)];
export const cornerOf=(x,y,z=Z)=>[x/2**z*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))/D];
/** Kafle, które przecina koło o promieniu r metrów. */
export function tilesAround([lon,lat],r,z=Z){
  const dx=r/(111320*Math.cos(lat*D)),dy=r/111320,a=tileOf(lon-dx,lat+dy,z),b=tileOf(lon+dx,lat-dy,z),out=[];
  for(let x=a[0];x<=b[0];x++)for(let y=a[1];y<=b[1];y++)out.push([x,y]);
  return out;
}
export const KINDS=['','house','apartments','retail','industrial','garage','church','hospital','school','office','farm','public'];
/**
 * Kafel v1: {v:1,o:[lon,lat],b:[[id, wysokość dm, kondygnacje, rodzaj, źródło wysokości, [x0,y0,dx1,dy1,...]]]}
 * współrzędne w milionowych stopnia: pierwszy punkt od narożnika kafla, kolejne jako różnice.
 */
export function decodeTile(t){
  if(t?.v!==1||!Array.isArray(t.b))throw Error('nieznany format kafla');
  return t.b.map(([id,dm,levels,kind,measured,c])=>{
    const ring=[];let x=0,y=0;
    for(let i=0;i<c.length;i+=2){x+=c[i];y+=c[i+1];ring.push([t.o[0]+x/1e6,t.o[1]+y/1e6])}
    return {id,ring,h:dm/10,levels:levels||0,kind:KINDS[kind]||'',measured:!!measured,tags:{},src:'geoportal'};
  });
}
