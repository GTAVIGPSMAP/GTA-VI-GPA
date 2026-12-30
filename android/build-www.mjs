// Kopiuje do www/ tylko pliki potrzebne aplikacji (bez testów, skryptów, starych wersji i danych roboczych).
import {cpSync,rmSync,mkdirSync,readdirSync,copyFileSync} from 'node:fs';
const root=new URL('..',import.meta.url).pathname,out=new URL('./www/',import.meta.url).pathname,skip=/^(app|chase-camera|drive-scene|sw)\.js$/;
rmSync(out,{recursive:true,force:true});mkdirSync(out);
for(const f of readdirSync(root))if(/\.(js|css|webmanifest)$/.test(f)&&!skip.test(f))copyFileSync(root+f,out+f);
copyFileSync(root+'mapbox.html',out+'index.html');for(const d of ['assets','buildings','vendor','vice'])cpSync(root+d,out+d,{recursive:true});
console.log('www gotowe');
