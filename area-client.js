// Zlecanie okolic wątkowi roboczemu; gdy przeglądarka go nie uruchomi, praca wraca na główny wątek.
import {createAreaLoader} from './area.js?v=114';
export function createAreaClient(search){
  const waiting=new Map();let worker=null,next=0,local=null;
  const here=job=>(local||=createAreaLoader({search}))(job);
  function broken(){const all=[...waiting.values()];waiting.clear();worker?.terminate();worker=null;for(const w of all)here(w.job).then(w.ok,w.no)}
  try{
    worker=new Worker(new URL('./area-worker.js?v=114',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{const w=waiting.get(data.id);if(!w)return;waiting.delete(data.id);data.error?w.no(Error(data.error)):w.ok(data.result)};
    worker.onerror=e=>{e.preventDefault?.();broken()};
  }catch(e){worker=null}
  return {get threaded(){return !!worker},load:job=>worker?new Promise((ok,no)=>{const id=++next;waiting.set(id,{ok,no,job});worker.postMessage({id,search,job})}):here(job)};
}
