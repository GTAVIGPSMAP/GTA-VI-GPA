# Składa assets/materialy.jpg z paczek ambientCG (1K-JPG) rozpakowanych do katalogu x/
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter as G
L=['PaintedPlaster017','Plaster003','Bricks059','Bricks101','Concrete034','RoofingTiles012A','Asphalt031','Asphalt025C','PavingStones070','Grass001']
std=[.055,.06,.15,.14,.07,.10,.12,.09,.15,.16]; flat=[.7,.7,.5,.5,.5,.9,.9,.3,.6,.85]
N=512;out=Image.new('L',(N*2,N*len(L)))
g=lambda p:np.asarray(Image.open(p).convert('RGB').resize((N,N),Image.LANCZOS),float)/255
for i,(n,s,f) in enumerate(zip(L,std,flat)):
    c=g(f'x/{n}_1K-JPG_Color.jpg')@[.3,.59,.11]
    try:
        if n.startswith(('Roof','Brick','Pav')):c=c*g(f'x/{n}_1K-JPG_AmbientOcclusion.jpg')[...,0]**.9
    except Exception as e:print(n,e)
    c=c/c.mean();lo=G(c,N/9,mode='wrap');c=c-(lo-1)*f
    c=(c-c.mean())/c.std()*s;c=np.clip(.5+c,0,1)
    im=Image.open(f'x/{n}_1K-JPG_Displacement.jpg');h=np.asarray(im,float)
    if h.ndim>2:h=h[...,0]
    h=np.asarray(Image.fromarray(h.astype('f4')).resize((N,N),Image.LANCZOS),float)
    a,b=np.percentile(h,[.5,99.5]);h=np.clip((h-a)/(b-a),0,1)
    out.paste(Image.fromarray((c*255).round().astype('uint8')),(0,i*N));out.paste(Image.fromarray((h*255).round().astype('uint8')),(N,i*N))
for q in (60,70):
    out.convert('RGB').save(f'm{q}.webp',quality=q,method=6)
    out.save(f'm{q}.jpg',quality=q,optimize=True)
