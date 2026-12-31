import json,struct,io,sys
import numpy as np
from PIL import Image
def load(f):
    d=open(f,'rb').read();n=struct.unpack('<I',d[12:16])[0];return json.loads(d[20:20+n]),d[20+n+8:]
def img(j,b,ti):
    t=j['textures'][ti];k=t.get('source',t.get('extensions',{}).get('EXT_texture_webp',{}).get('source'));v=j['bufferViews'][j['images'][k]['bufferView']];return k,Image.open(io.BytesIO(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))
if __name__=='__main__':
    j,b=load(sys.argv[1]);m=j['materials'][0];print(json.dumps(m),j.get('extensionsUsed'),j['nodes'][:3]);p=m['pbrMetallicRoughness'];_,c=img(j,b,p['baseColorTexture']['index']);_,r=img(j,b,p['metallicRoughnessTexture']['index']);print(c.size,c.mode,r.size,r.mode)
    a=np.array(c.convert('RGB')).reshape(-1,3);q=np.array(r.convert('RGB')).reshape(-1,3);u=a.sum(1)>0;print('kolor',a[u].mean(0),'rough/metal',q[u].mean(0),np.histogram(q[u][:,2],8)[0],np.histogram(q[u][:,1],8)[0])
    s=Image.new('RGB',(1800,900));s.paste(c.convert('RGB').resize((900,900)),(0,0));s.paste(r.convert('RGB').resize((900,900)),(900,0));s.save('tx.png')
