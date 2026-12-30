// Strona dla osoby, która dostała link do przejazdu: prosta mapa z obrazków OSM i opisy. Bez DOM.
const S=256,R=Math.PI/180;
const px=([lon,lat],z)=>{const n=S*2**z,s=Math.sin(lat*R);return [(lon+180)/360*n,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]};
const ll=([x,y],z)=>{const n=S*2**z;return [x/n*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/n)))/R]};
/** Kafle i położenie punktów względem środka ekranu. */
export function view(centre,z,w,h){
  const c=px(centre,z),max=2**z,tiles=[];
  for(let x=Math.floor((c[0]-w/2)/S);x<=Math.floor((c[0]+w/2)/S);x++)for(let y=Math.max(0,Math.floor((c[1]-h/2)/S));y<=Math.min(max-1,Math.floor((c[1]+h/2)/S));y++)tiles.push({x:(x%max+max)%max,y,left:Math.round(x*S-c[0]),top:Math.round(y*S-c[1])});
  return {tiles,at:p=>{const q=px(p,z);return [Math.round(q[0]-c[0]),Math.round(q[1]-c[1])]},move:(dx,dy)=>ll([c[0]+dx,c[1]+dy],z)};
}
export const ageText=ms=>ms<45000?'Pozycja sprzed chwili':ms<120000?'Pozycja sprzed minuty':ms<36e5?`Ostatnia pozycja sprzed ${Math.round(ms/60000)} min. Kierowca może nie mieć zasięgu.`:'Od ponad godziny nie ma nowej pozycji.';
export const leftText=({left})=>left==null?'':left<1000?`Zostało ${Math.max(10,Math.round(left/10)*10)} m`:`Zostało ${(left/1000).toFixed(left<20000?1:0).replace('.',',')} km`;
