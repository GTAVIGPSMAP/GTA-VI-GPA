"""Sprawdza opublikowana strone: czy kazdy plik kodu jest na serwerze i ma te sama tresc co w repozytorium."""
import re,sys,time,urllib.request
from concurrent.futures import ThreadPoolExecutor
BASE=sys.argv[1]
def get(p):
    for i in range(3):
        t=time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(BASE+p,headers={'User-Agent':'neonav-test'}),timeout=30) as r:return r.status,r.read(),r.headers.get('Content-Type',''),time.time()-t,i
        except Exception as e:err=str(e)
        time.sleep(1+i)
    return err,b'','',0,3
html=open('mapbox.html',encoding='utf-8').read();want=['mapbox.html','sw.js','area-worker.js']+re.findall(r'modulepreload" href="\./([^"]+)"',html);bad=0
with ThreadPoolExecutor(12) as ex:
    for p,(s,b,c,t,n) in zip(want,ex.map(get,want)):
        same=b==open(p.split('?')[0],'rb').read();ok=s==200 and same and ('javascript' in c or p.endswith('.html'))
        if not ok or n or t>3:print('BLAD' if not ok else 'wolno',p,s,c,len(b),'ta sama tresc' if same else 'INNA TRESC',round(t,1),'s, powtorzen',n)
        bad+=not ok
print(len(want),'plikow, zlych',bad);sys.exit(bool(bad))
