import sys,json,struct,io
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as ni
from scipy.spatial import cKDTree
sys.path.insert(0,'/tmp/t3/moje')
from tx import load,img
AUTA=dict(rejs=('blue-sedan-car',4.82),turkus=('blue-crossover-suv',4.42),gran=('blue-suv',4.85),skok=('burgundy-hatchback-car',4.3),szlak=('electric-station-wagon',4.92),luk=('electric-coupe',4.85),zryw=('burgundy-coupe-car',4.6),retroh=('1980s-hot-hatch',3.98),retrok=('1980s-boxy-station-wagon',4.75),rodzina=('blue-minivan',4.85),budowa=('dump-truck',8.2),wyprawa=('overland-expedition-truck',7.2),mala=('mini-cargo-truck',5.2),sedan=('gold-sedan-car',4.72),pickup=('electric-pickup-truck',5.45),van1=('compact-cargo-van',4.9),van2=('electric-delivery-van',5.6),van3=('electric-camper-van',5.6),
 lekka=('refrigerated-truck',7.6),stary=('cargo-lorry',8.4),klasyk=('red-cargo-truck',7.0),nowa=('electric-semi-truck',6.6),nos=('day-cab-semi-truck',6.9))
sm=lambda x,a,b:np.clip((x-a)/(b-a),0,1)
def M(n):
    m=np.eye(4)
    if 'matrix' in n:return np.array(n['matrix']).reshape(4,4).T
    if 'rotation' in n:
        x,y,z,w=n['rotation'];m[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]
    m[:3,:3]=m[:3,:3]@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m
class Auto:
    def __init__(s,key):
        src,len_=AUTA[key];s.key=key;j,B=load(f'/tmp/t3/mint/{src}.glb')
        def acc(i):
            a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(B,t,a['count']*n,o).reshape(-1,n).astype('f8' if t=='<f4' else 'i8')
        V=[];N=[];U=[];I=[];o=0
        def go(i,P):
            nonlocal o
            n=j['nodes'][i];m=P@M(n)
            if 'mesh' in n:
                for p in j['meshes'][n['mesh']]['primitives']:
                    v=acc(p['attributes']['POSITION'])@m[:3,:3].T+m[:3,3];V.append(v);N.append(acc(p['attributes']['NORMAL'])@m[:3,:3].T);U.append(acc(p['attributes']['TEXCOORD_0']));I.append(acc(p['indices']).reshape(-1,3)+o);o+=len(v)
            for k in n.get('children',[]):go(k,m)
        for r in j['scenes'][0]['nodes']:go(r,np.eye(4))
        P=np.concatenate(V);n=np.concatenate(N);s.UV=np.concatenate(U);s.I=np.concatenate(I)
        lo,hi=P.min(0),P.max(0);k=len_/(hi[2]-lo[2]);P=(P-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*k;s.P=P*[-1,1,-1];n=n*[-1,1,-1];s.N=n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
        s.C=np.array(img(j,B,0)[1].convert('RGB')).astype(float);s.MR=np.array(img(j,B,1)[1].convert('RGB')).astype(float);s.NT=img(j,B,2)[1].convert('RGB') if len(j['images'])>2 else None;s.S=s.C.shape[0];s.half=s.P[:,0].max()
        s.kola()
    def kola(s):
        P=s.P;s.K=[]
        for d in(-1,1):
            q=P[(P[:,1]<.1)&(P[:,2]*d>.6)&(np.abs(P[:,0])>s.half*.55)];low=q[q[:,1]<q[:,1].min()+.03] if len(q) else np.array([[1.,0,d*1.5]]);q=q if len(q) else low;zc=(low[:,2].min()+low[:,2].max())/2
            for _ in range(4):
                dz=q[:,2]-zc;r=(dz**2+q[:,1]**2)/(2*np.maximum(q[:,1],1e-4));e=(np.abs(dz)>.12)&(q[:,1]>.01);R=np.percentile(r[e],8)if e.any() else .33;env=e&(r<R*1.12);L_=q[env&(dz<0)];H_=q[env&(dz>0)]
                if len(L_)>3 and len(H_)>3:
                    A=np.c_[2*q[env][:,2],2*q[env][:,1],np.ones(env.sum())];b=(q[env][:,1:]**2).sum(1);sol=np.linalg.lstsq(A,b,rcond=None)[0];zc=sol[0]
            x=np.abs(q[np.hypot(q[:,2]-zc,q[:,1]-R)<R*1.02][:,0]);s.K.append((float(zc),float(R),float(np.percentile(x,3)),float(np.percentile(x,97))))
    def rysuj(s,strona,W=1000,H=720,sk=430):
        """widok prostopadły z siatką co 10 cm; strona: 1 tył, -1 przód, 0 bok"""
        o=np.zeros((H,W,3));D=np.full((H,W),-99.);P=s.P
        if strona==0:X,Z=-P[:,2],P[:,0];sk=190
        else:X,Z=P[:,0]*strona,P[:,2]*strona
        x=W/2+X*sk;y=H-30-P[:,1]*sk
        for t in s.I:
            a,b,c=t;xs,ys,zs,uv=x[t],y[t],Z[t],s.UV[t];d=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2])
            if d>=-1e-6 and strona!=99 and False:continue
            if abs(d)<1e-6:continue
            x0,x1,y0,y1=max(0,int(xs.min())),min(W-1,int(xs.max())+1),max(0,int(ys.min())),min(H-1,int(ys.max())+1)
            if x1<=x0 or y1<=y0:continue
            gy,gx=np.mgrid[y0:y1+1,x0:x1+1];u=((ys[1]-ys[2])*(gx-xs[2])+(xs[2]-xs[1])*(gy-ys[2]))/d;v=((ys[2]-ys[0])*(gx-xs[2])+(xs[0]-xs[2])*(gy-ys[2]))/d;w=1-u-v;zz=u*zs[0]+v*zs[1]+w*zs[2];ok=(u>=0)&(v>=0)&(w>=0)&(zz>D[y0:y1+1,x0:x1+1])
            if not ok.any():continue
            D[y0:y1+1,x0:x1+1][ok]=zz[ok];T=(u[ok,None]*uv[0]+v[ok,None]*uv[1]+w[ok,None]*uv[2])*s.S;o[y0:y1+1,x0:x1+1][ok]=s.C[np.clip(T[:,1].astype(int),0,s.S-1),np.clip(T[:,0].astype(int),0,s.S-1)]
        i=Image.fromarray(np.clip(o*1.4+12,0,255).astype('uint8'));dr=ImageDraw.Draw(i)
        for q in range(0,18):
            yy=H-30-q*.1*sk;dr.line([(0,yy),(W,yy)],fill=(255,255,0) if q%5==0 else (90,90,40));dr.text((3,yy-11),'%.1f'%(q*.1),fill=(255,255,0))
        for q in range(-26,27):
            xx=W/2+q*.1*sk;dr.line([(xx,0),(xx,H)],fill=(0,255,255) if q%5==0 else (40,80,90));dr.text((xx+2,H-14),'%.1f'%(q*.1),fill=(0,255,255))
        return i
if __name__=='__main__':
    for k in AUTA:
        a=Auto(k);print(k,'wys %.2f pół szer %.2f'%(a.P[:,1].max(),a.half),[tuple(round(q,3) for q in w) for w in a.K],a.C.shape);
        o=Image.new('RGB',(2000,720));o.paste(a.rysuj(1),(0,0));o.paste(a.rysuj(-1),(1000,0));o.save(f'o_{k}.png')
