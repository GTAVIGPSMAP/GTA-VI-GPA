import os,requests,json,re
from gradio_client import Client
os.makedirs('out',exist_ok=True);UA={'User-Agent':'GTA-VI-GPA test (github.com/GTAVIGPSMAP/GTA-VI-GPA)'}
r=requests.get('https://commons.wikimedia.org/w/api.php',headers=UA,params=dict(action='query',format='json',generator='search',gsrnamespace=6,gsrlimit=30,gsrsearch=os.environ['SZUKAJ'],prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=1280)).json()
P=[(p['title'],p['imageinfo'][0]) for p in r.get('query',{}).get('pages',{}).values()]
for t,i in P:print('ZDJ',t,'|',i['extmetadata'].get('LicenseShortName',{}).get('value'),'|',re.sub('<[^>]+>','',i['extmetadata'].get('Artist',{}).get('value',''))[:60])
for k,(t,i) in enumerate(P[:30]):
    try:
        b=requests.get(i['thumburl'].replace('/1280px-','/330px-'),headers=UA).content;open(f'out/m{k:02d}.jpg','wb').write(b)
    except Exception as e:print(e)
json.dump([t for t,_ in P],open('out/lista.json','w'))
for s in os.environ['SPACE'].split(','):
    print('=====',s)
    try:c=Client(s,verbose=False);c.view_api(all_endpoints=True)
    except Exception as e:print('BLAD',type(e).__name__,str(e)[:400])
