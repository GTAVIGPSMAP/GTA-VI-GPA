import os,json,base64,io,time,subprocess
from PIL import Image
from gradio_client import Client,handle_file
I=json.load(open(os.environ['GITHUB_EVENT_PATH']))['inputs'];s=I['serwer'];R=I.get('rozdzielczosc') or '1024';Image.open(io.BytesIO(base64.b64decode(I['zdjecie']))).convert('RGBA').save('/tmp/auto.png');t=time.time()
try:
    c=Client(s,verbose=False);f=handle_file('/tmp/auto.png');print('polaczono',round(time.time()-t,1))
    r=c.predict(image=f,resolution=R,seed=0,decimation_target=200000,texture_size=2048,api_name='/generate') if 'turbo' in s else c.predict(image=f,seed=0,resolution=R,decimation_target=200000,texture_size=2048,api_name='/image_to_glb')
    r=r if isinstance(r,(list,tuple)) else [r];p=[x if isinstance(x,str) else (x or {}).get('path') or (x or {}).get('value') for x in r if isinstance(x,(str,dict))];p=[x for x in p if x and x.endswith('.glb') and os.path.exists(x)][0]
    print('GLB',os.path.getsize(p),'czas',round(time.time()-t,1));os.makedirs('out',exist_ok=True);subprocess.run(['openssl','enc','-aes-256-cbc','-pbkdf2','-salt','-in',p,'-out','out/w.bin','-pass','stdin'],input=I['haslo'],text=True,check=True)
except Exception as e:print('BLAD',type(e).__name__,str(e)[:500])
