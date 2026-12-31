import sys,json,struct,io
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as ni
# źródło: https://mint.gg/free-3d-models/blue-sedan-car (CC0). Użycie: python3 sklad.py zrodlo.glb wynik.glb
from tx import load,img
SRC,OUT=sys.argv[1:3];j,B=load(SRC)
def acc(i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(B,t,a['count']*n,o).reshape(-1,n).astype('f8' if t=='<f4' else 'i8')
def prim(n):p=j['meshes'][n['mesh']]['primitives'][0];return acc(p['attributes']['POSITION']),acc(p['attributes']['NORMAL']),acc(p['attributes']['TEXCOORD_0']),acc(p['indices']).reshape(-1,3)
FL=np.array([-1,1,-1.])                                   # tył na +z
N={n['name']:n for n in j['nodes']};P,Nn,UV,I=prim(N['Body']);P=P*FL;Nn=Nn*FL
_,c=img(j,B,0);_,mr=img(j,B,1);C=np.array(c.convert('RGB')).astype(float);MR=np.array(mr.convert('RGB')).astype(float);S=C.shape[0]
# ---- maska lakieru: niebieski odcień, nie szyba
R,G,Bl=C[...,0],C[...,1],C[...,2];sm=lambda x,a,b:np.clip((x-a)/(b-a),0,1);sat=(Bl-R)/(C.max(-1)+8)
M=sm(sat,.16,.34)*sm(MR[...,1],45,80);M[ni.uniform_filter(C.sum(-1),5)<3]=0
# ---- mapa głębokości tyłu
res=.004;W,Hh=int(2.2/res),int(1.7/res);D=np.full((Hh,W),-9.);px=lambda x:(x+1.1)/res;py=lambda y:y/res
for t in I:
    q=P[t];
    if q[:,2].max()<1.2:continue
    x,y,z=px(q[:,0]),py(q[:,1]),q[:,2];x0,x1,y0,y1=int(x.min()),int(np.ceil(x.max())),int(y.min()),int(np.ceil(y.max()));d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(d)<1e-9:continue
    gy,gx=np.mgrid[y0:y1+1,x0:x1+1];a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d;b=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d;e=1-a-b;ok=(a>=-.01)&(b>=-.01)&(e>=-.01)&(gx>=0)&(gx<W)&(gy>=0)&(gy<Hh);zz=a*z[0]+b*z[1]+e*z[2];Y,X=gy[ok],gx[ok];np.maximum.at(D,(Y,X),zz[ok])
D=np.maximum(D,D[:,::-1]) # auto jest symetryczne
bad=D<1.2;idx=ni.distance_transform_edt(bad,return_distances=False,return_indices=True);F=D[tuple(idx)];w=ni.gaussian_filter((~bad).astype(float),5)+1e-6;F=ni.gaussian_filter(np.where(bad,0,D),5)/w;F=np.where(w>.05,F,D[tuple(idx)])
def at(x,y):return ni.map_coordinates(F,[np.ravel(py(np.asarray(y,float))),np.ravel(px(np.asarray(x,float)))],order=1,mode='nearest').reshape(np.shape(x))
if __name__=='__main__':
    im=(np.clip((F-1.6)/.85,0,1)*255).astype('uint8')[::-1];Image.fromarray(im).save('glebia.png');Image.fromarray((M*255).astype('uint8')).resize((900,900)).save('maska.png')
    for y in (.3,.4,.5,.6,.7,.8,.9,1.0,1.05):print(y,[round(float(v),3) for v in at(np.arange(0,1.05,.1),np.full(11,y))])
    print('dół',P[P[:,2]>2.2][:,1].min(),'szer',np.abs(P[P[:,2]>1.9][:,0]).max())
