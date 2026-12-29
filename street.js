// Nazwa ulicy, po której jedziesz (z danych OpenStreetMap), do pokazania w HUD-ie zamiast na asfalcie.
export function streetName(elements,[lon,lat],heading,max=18){
  const kx=Math.cos(lat*Math.PI/180)*111320,ky=111320,h=heading*Math.PI/180,hx=Math.sin(h),hy=Math.cos(h);
  let best=null,score=Infinity;
  for(const e of elements){
    const name=e.tags?.name;
    if(e.type!=='way'||!e.tags?.highway||!name||!e.geometry)continue;
    for(let i=1;i<e.geometry.length;i++){
      const a=e.geometry[i-1],b=e.geometry[i];
      const ax=(a.lon-lon)*kx,ay=(a.lat-lat)*ky,dx=(b.lon-a.lon)*kx,dy=(b.lat-a.lat)*ky,len=Math.hypot(dx,dy)||1;
      const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(len*len))),d=Math.hypot(ax+dx*t,ay+dy*t);
      if(d>max)continue;
      const s=d+(1-Math.abs(dx*hx+dy*hy)/len)*20; // ulica w poprzek przegrywa
      if(s<score){score=s;best=name}
    }
  }
  return best;
}
