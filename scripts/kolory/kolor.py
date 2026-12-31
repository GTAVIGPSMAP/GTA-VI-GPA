"""Kolor ściany z kilku zgodnych zdjęć. użycie: kolor.py KATALOG → kolory.json {id budynku: [hex, liczba zdjęć, rok]}. Sprawdzone na Krakowie: ok. 86% trafnych (ocena wzrokowa 58 budynków)."""
from geom import *
from geom import D as KAT
import datetime,collections
from multiprocessing import Pool
HF=66
def lin(c):c=np.asarray(c,float)/255;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def one(p):
    im=cv2.imread(KAT+f"/img/{p['i']:04d}.jpg");c=m(p['ll'])
    if im is None or inside(c):return []
    im=cv2.resize(im,(768,int(768*im.shape[0]/im.shape[1])));h,w=im.shape[:2];g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
    up=g[:int(h*.6)]
    if np.median(up)<78 or np.percentile(up,95)<150 or cv2.Laplacian(up,cv2.CV_64F).var()<110:return []      # noc, tunel, rozmazane
    hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV);f=w/2/math.tan(math.radians(HF/2))
    # balans bieli: najjaśniejsze, prawie szare miejsca poza prześwietleniem
    px=im.reshape(-1,3).astype(float);mx=px.max(1);ok=(mx<250)&(mx>np.percentile(mx,80))&((mx-px.min(1))<.22*mx)
    gain=np.ones(3)
    if ok.sum()>2000:
        a=px[ok].mean(0);gain=(a.mean()/a)
        if gain.max()/gain.min()>1.13:return []
        gain=1+(gain-1)*.6
    # niebo: gładki, jasny obszar połączony z górną krawędzią
    bl=cv2.GaussianBlur(im,(5,5),0);gx=np.abs(cv2.Sobel(cv2.cvtColor(bl,cv2.COLOR_BGR2GRAY),cv2.CV_32F,1,0))+np.abs(cv2.Sobel(cv2.cvtColor(bl,cv2.COLOR_BGR2GRAY),cv2.CV_32F,0,1))
    v=hsv[:,:,2];blue=(hsv[:,:,0]>90)&(hsv[:,:,0]<128)&(v>95)
    smooth=((gx<26)&(v>max(118,np.percentile(v[:h//3],55)*.80))&((hsv[:,:,1]<48)|blue)).astype(np.uint8)
    smooth=cv2.morphologyEx(smooth,cv2.MORPH_OPEN,np.ones((5,5),np.uint8));nl,lb,st,_=cv2.connectedComponentsWithStats(smooth);top=set(lb[:4].ravel())-{0}
    skym=np.isin(lb,[j for j in top if st[j,4]>h*w*.008]);skym=cv2.dilate(skym.astype(np.uint8),np.ones((9,9),np.uint8))>0
    white=np.percentile(g[g<252],96) if (g<252).any() else 255
    S=collections.defaultdict(list)
    for t in np.arange(-26,26.1,.75):
        k=hit(c,p['angle']+t,65)
        if not k:continue
        d,b,n=k;H=B[b]['h']
        if H<6 or B[b]['a']<90:continue
        if d<5 or n<.28:continue
        D=d*math.cos(math.radians(t));x=int(w/2+f*math.tan(math.radians(t)));y1=int(h/2-(H*.86-2)/D*f);y0=int(h/2-(min(3.6,H*.4)-2)/D*f)
        y1=max(y1,int(h*.03))
        if y0-y1<12 or not 3<x<w-4:continue
        S[b].append((x,y1,y0,D))
    out=[]
    for b,cols in S.items():
        cut=max(1,int(len(cols)*.16));cols=cols[cut:-cut]
        if len(cols)<4:continue
        cols=[(x,max(y1,int(np.where(skym[y1:y0,x])[0].max())+y1+6) if skym[y1:y0,x].any() else y1,y0,D) for x,y1,y0,D in cols];cols=[q for q in cols if q[2]-q[1]>22]
        if len(cols)<4:continue
        q=np.concatenate([im[y1:y0,x-2:x+3].reshape(-1,3) for x,y1,y0,_ in cols]);z=np.concatenate([hsv[y1:y0,x-2:x+3].reshape(-1,3) for x,y1,y0,_ in cols])
        if len(q)<900:continue
        sky=((z[:,0]>95)&(z[:,0]<125)&(z[:,1]>50)&(z[:,2]>140))|(q.min(1)>238);veg=(z[:,0]>32)&(z[:,0]<85)&(z[:,1]>75)
        if sky.mean()>.12 or veg.mean()>.4:continue
        q=q[~sky&~veg]
        if len(q)<600:continue
        hi=np.percentile(q.max(1),94);k=min(2.0,max(.85,222/max(60,hi)))
        ql=lin(np.clip(q*gain,0,255))*(k**2.0);q=np.clip(np.where(ql<=.0031308,ql*12.92,1.055*np.clip(ql,0,1)**(1/2.4)-.055)*255,0,255).astype(np.uint8);lab=cv2.cvtColor(q.reshape(-1,1,3),cv2.COLOR_BGR2LAB).reshape(-1,3).astype(np.float32);lab[:,0]*=100/255;lab[:,1:]-=128
        if len(lab)>4000:lab=lab[np.random.default_rng(1).choice(len(lab),4000,False)]
        _,l,C=cv2.kmeans(lab*np.float32([.5,1,1]),4,None,(3,20,.5),2,cv2.KMEANS_PP_CENTERS);C=C/np.float32([.5,1,1]);sh=np.bincount(l.ravel(),minlength=4)/len(l)
        ch=np.hypot(C[:,1],C[:,2]);sc=sh*np.clip((C[:,0]-26)/28,.03,1)*(1+np.clip((ch-7)/14,0,1.3));i=int(sc.argmax())
        same=[j for j in range(4) if np.hypot(*(C[j,1:]-C[i,1:]))<5 and abs(C[j,0]-C[i,0])<15];W=sh[same];col=(C[same]*W[:,None]).sum(0)/W.sum()
        if W.sum()<.24:continue
        out.append((b,p['i'],[round(float(v),1) for v in col],round(float(W.sum()),2),round(min(x[3] for x in cols)),c,datetime.date.fromtimestamp(p['t']/1000).year,(min(x[0] for x in cols)/w,min(x[1] for x in cols)/h,max(x[0] for x in cols)/w,max(x[2] for x in cols)/h)))
    return out
if __name__=='__main__':
    np.random.seed(1);R=collections.defaultdict(list)
    with Pool() as P:
        for o in P.imap_unordered(one,L,8):
            for r in o:R[r[0]].append(r)
    print('budynki widziane',len(R),'pomiary',sum(map(len,R.values())))
    out={}
    for b,l in R.items():
        l.sort(key=lambda r:-r[6]);keep=[]
        for r in l:
            if all(math.dist(r[5],q[5])>3 for q in keep):keep.append(r)
        if len(keep)<3:continue
        V=np.array([r[2] for r in keep]);md=np.median(V,0);dist=np.hypot(V[:,1]-md[1],V[:,2]-md[2])+np.abs(V[:,0]-md[0])*.3;good=dist<9
        if good.sum()<3 or good.mean()<.65:continue
        q=np.median(V[good],0)
        ch=float(np.hypot(q[1],q[2]));hue=math.degrees(math.atan2(q[2],q[1]))
        if ch<3 or q[2]<-1.5 or q[1]<-3 and ch<12 or q[0]<59 and 66<hue<140:continue   # bez informacji o barwie, zabarwiona szyba albo cień i drzewa
        out[b]=dict(lab=np.median(V[good],0).tolist(),n=int(good.sum()),of=len(keep),src=[r[1] for r in np.array(keep,dtype=object)[good]],box=[r[7] for r in np.array(keep,dtype=object)[good]],spread=float(np.median(dist)))
    print('zgodne w >=3 zdjęciach',len(out));json.dump({str(k):v for k,v in out.items()},open(KAT+'/kol5.json','w'))
    kol={}
    for k,v in sorted(out.items(),key=lambda q:q[1]['n']):
        l,a,b=v['lab'];c=cv2.cvtColor(np.uint8([[[min(255,l*2.55),a*1.12+128,b*1.12+128]]]),cv2.COLOR_LAB2RGB)[0,0];kol[B[k]['id']]=['#%02x%02x%02x'%tuple(int(q) for q in c),v['n']]
    json.dump(kol,open(KAT+'/kolory.json','w'))
