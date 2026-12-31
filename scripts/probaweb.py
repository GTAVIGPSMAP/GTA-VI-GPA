import os,requests,base64,time
from playwright.sync_api import sync_playwright
UA={'User-Agent':'GTA-VI-GPA test (github.com/GTAVIGPSMAP/GTA-VI-GPA)'};os.makedirs('out',exist_ok=True);Z=[];W=os.environ['W']
for n in os.environ['PLIKI'].split('|'):
    j=requests.get('https://commons.wikimedia.org/w/api.php',headers=UA,params=dict(action='query',format='json',titles='File:'+n,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=1280)).json();i=list(j['query']['pages'].values())[0]['imageinfo'][0];Z.append(base64.b64encode(requests.get(i['thumburl'],headers=UA).content).decode());print('ZDJ',n,i['extmetadata']['LicenseShortName']['value'])
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page();g.set_default_timeout(600000);g.on('console',lambda m:print('KONSOLA',m.type,m.text[:300]) if m.type in('error','warning') else None)
    g.goto('https://gtavigpsmap.github.io/GTA-VI-GPA/narzedzia/drzewa.html',wait_until='commit');t=time.time()
    r=g.evaluate('''async([Z,W])=>{const log=[],t0=performance.now();try{
      const pics=await Promise.all(Z.map(async z=>{const i=new Image();i.src='data:image/jpeg;base64,'+z;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return c}));
      const {photosToGlb}=await import('/GTA-VI-GPA/mojeauto-model3d.js?v='+W),buf=await photosToGlb(pics,{say:s=>log.push(((performance.now()-t0)/1000).toFixed(1)+' '+s)});
      const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return {log,glb:btoa(s)}}catch(e){return {log,err:e.message+' '+(e.stack||'')}}}''',[Z,W])
    print('\n'.join('KROK '+l for l in r['log']));print('BLAD',r.get('err')) if r.get('err') else (open('out/web.glb','wb').write(base64.b64decode(r['glb'])),print('GLB',len(r['glb'])*3//4,'bajtów, czas',round(time.time()-t,1)));b.close()
