// Obrysy i wysokości budynków dla prostokąta. użycie: node budynki.mjs KATALOG lon0 lon1 lat0 lat1
import {writeFileSync,mkdirSync} from 'node:fs';
const [D,...n]=process.argv.slice(2),[x0,x1,y0,y1]=n.map(Number);mkdirSync(D,{recursive:true});
const {createAreaLoader}=await import('../../area.js'),{createCache}=await import('../../buildings/cache.js');
const load=createAreaLoader({cache:createCache({idb:null}),photo:null,overpass:true}),M=new Map(),q=(a,b,k)=>a+(b-a)*k;
for(const o of [[.25,.25],[.75,.25],[.25,.75],[.75,.75],[.5,.5]]){const r=await load({origin:[q(x0,x1,o[0]),q(y0,y1,o[1])],query:'x'});for(const b of r.prepared.buildings)M.set(b.ring[0].map(v=>v.toFixed(6)).join()+b.ring.length,{id:b.ref||b.id,ring:b.ring,h:b.h||0,kind:b.kind})}
writeFileSync(D+'/bud.json',JSON.stringify([...M.values()]));console.log('budynki',M.size);process.exit(0);
