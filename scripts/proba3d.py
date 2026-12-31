# krok=model: zdjęcie z Wikimedia Commons (plik=, kilka po |) → TRELLIS.2 / TRELLIS na publicznym ZeroGPU → GLB na gałęzi proba3d
import os,requests,json,re,time,shutil
from gradio_client import Client,handle_file
os.makedirs('out',exist_ok=True);UA={'User-Agent':'GTA-VI-GPA test (github.com/GTAVIGPSMAP/GTA-VI-GPA)'}
F=[]
for k,n in enumerate(os.environ['PLIK'].split('|')):
    j=requests.get('https://commons.wikimedia.org/w/api.php',headers=UA,params=dict(action='query',format='json',titles='File:'+n,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=1280)).json();i=list(j['query']['pages'].values())[0]['imageinfo'][0]
    open(f'out/z{k}.jpg','wb').write(requests.get(i['thumburl'],headers=UA).content);F.append(f'out/z{k}.jpg');print('ZDJ',n,i['extmetadata']['LicenseShortName']['value'],re.sub('<[^>]+>','',i['extmetadata']['Artist']['value']))
def save(r,n):
    print('WYNIK',n,str(r)[:400])
    for p in (r if isinstance(r,(list,tuple)) else [r]):
        p=p.get('path') or p.get('value') if isinstance(p,dict) else p
        if isinstance(p,str) and p.endswith('.glb') and os.path.exists(p):shutil.copy(p,f'out/{n}.glb');print('GLB',n,os.path.getsize(p));return True
for s in os.environ['SPACE'].split(','):
    t=time.time()
    try:
        c=Client(s,verbose=False);c.predict(api_name='/start_session')
        if s=='microsoft/TRELLIS.2':
            for k,f in enumerate(F):
                p=c.predict(input=handle_file(f),api_name='/preprocess_image');p=p['path'] if isinstance(p,dict) else p;shutil.copy(p,f'out/p{k}'+os.path.splitext(p)[1]);print('przygotowane',time.time()-t)
                r=c.predict(image=handle_file(p),seed=0,resolution='1024',decimation_target=300000,texture_size=2048,api_name='/generate_glb')
                if not save(r,f't2_{k}'):save(c.predict(api_name='/lambda'),f't2_{k}')
                print('czas',time.time()-t)
        else:
            c.predict(api_name='/lambda_1') # zakładka „kilka zdjęć”
            g=c.predict(images=[dict(image=handle_file(f),caption=None) for f in F],api_name='/preprocess_images');print(str(g)[:300])
            q=[dict(image=handle_file(x['image']['path'] if isinstance(x['image'],dict) else x['image']),caption=None) for x in g]
            r=c.predict(image=None,multiimages=q,seed=0,ss_guidance_strength=7.5,ss_sampling_steps=12,slat_guidance_strength=3.0,slat_sampling_steps=12,multiimage_algo='stochastic',mesh_simplify=.9,texture_size=2048,api_name='/generate_and_extract_glb');save(r,'t1');print('czas',time.time()-t)
    except Exception as e:print('BLAD',s,type(e).__name__,str(e)[:600],time.time()-t)
