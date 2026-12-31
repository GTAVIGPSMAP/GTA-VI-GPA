import sys
from bryla import *
I_=np.interp
# liczby w układzie bryły przed skalowaniem: sx, sy zwężają i obniżają auto do prawdziwych proporcji
def szyby(*W):
    """kilka szyb w jednym wielokącie (mostki się znoszą)"""
    o=list(W[0])+[W[0][0]]
    for w in W[1:]:o+=list(w)+[w[0],W[0][0]]
    return o
CFG=dict(
 rejs=dict(sx=.97,sy=1,lamp=('pas',.34,.80,.80,.925),plate=.70,boot=(.6,.595),black=.44,bot=.33,glass=[(1.07,.70),(1.38,.56)],win=2,fplate=.45,drl=[(.47,.668),(.60,.655),(.79,.705)],belt=1.02),
 turkus=dict(relingi=1,sx=.93,sy=.93,lamp=('belki',.46,.86,1.03,1.21),plate=.95,boot=(.68,.70),black=.60,bot=.37,glass=[(1.30,.70),(1.55,.60)],fplate=.67,drl=[(.47,.975),(.66,.992),(.84,1.02)],belt=1.24),
 gran=dict(relingi=1,sx=.90,sy=.86,lamp=('pion',.80,.945,.98,1.40),plate=1.12,boot=(.74,.87),black=.74,bot=.50,glass=[(1.50,.80),(1.93,.68)],fplate=.80,drl=[(.61,1.235),(.75,1.24),(.90,1.25)],belt=1.45),
 skok=dict(warga=.305,dziury=[[(0,.625),(.36,.635),(.52,.74),(.46,.815),(0,.82)],[(.50,.72),(.62,.715),(.86,.725),(.92,.88),(.56,.805)],[(0,.30),(.60,.31),(.48,.495),(0,.495)],[(.63,.50),(.80,.505),(.89,.39),(.70,.39)]],prog=.33,okno=[(-1.36,1.38),(-1.1,1.5),(-.4,1.57),(.1,1.55),(.36,1.42),(.70,1.135),(.3,1.12),(-.4,1.155),(-1.1,1.21)],przednia=((1.135,.80),(1.545,.64)),force=.80,rgl=40,sx=.92,sy=.90,lamp=('strzala',.36,.85,.93,1.085),plate=.82,boot=(.62,.62),black=.40,bot=.30,glass=[(1.12,.72),(1.47,.58)],fplate=.565,drl=[(.52,.79),(.70,.835),(.89,.88)],belt=1.10),
 szlak=dict(relingi=1,sx=.92,sy=.96,lamp=('linia',.50,.95,.93,1.02),plate=.80,boot=(.70,.60),black=.40,bot=.25,glass=[(1.10,.73),(1.34,.66)],fplate=.55,drl=[(0,.722),(.5,.722),(.72,.745),(.93,.785)],belt=1.05,silver=1),
 luk=dict(drzwi=2,sx=.95,sy=.99,lamp=('luk',.40,.84,.79,.93),plate=.66,boot=(.62,.55),black=.34,bot=.20,glass=[(1.08,.62),(1.33,.52)],win=2,fplate=.50,drl=[(.0,.655),(.5,.652),(.70,.672),(.87,.715)],belt=.97),
 sedan=dict(sx=.95,sy=.97,lamp=('hak',.44,.80,.80,1.0),plate=.755,boot=(.62,.60),black=.37,bot=.28,glass=[(1.17,.61),(1.43,.55)],win=2,fplate=.475,drl=[(.46,.69),(.60,.652),(.82,.71)],belt=1.07),
 pickup=dict(sx=.89,sy=.96,lamp=('klamra',.80,1.0,.93,1.35),plate=.695,boot=(.79,.83),black=.80,bot=.50,glass=[(1.52,.80),(1.82,.72)],fplate=.95,drl=[(0,1.145),(.86,1.15)],belt=1.40,silver=1),
 van2=dict(sx=.80,sy=.75,lamp=('pion',1.03,1.20,.95,1.65),plate=.85,boot=(1.0,.62),black=.50,bot=.32,glass=None,fplate=.88,drl=[(.62,1.245),(1.07,1.255)],belt=1.67,silver=1,wszystko=1,force=.3,rgl=0,drzwi=2,
  okno=[(.50,1.67),(.50,2.53),(1.2,2.53),(1.9,1.67)],przednia=((1.73,1.06),(2.62,.98)),warga=0,dziury=[[(.60,1.10),(.62,1.27),(1.07,1.28),(1.09,1.12),(.95,1.09)]],czarne=[[(0,.47),(.72,.47),(.72,.68),(0,.68)],[(0,1.195),(.62,1.195),(.62,1.25),(0,1.25)]]),
 retroh=dict(okno=szyby([(-1.43,.985),(-1.17,1.385),(-.555,1.40),(-.555,.97)],[(-.46,.97),(-.46,1.40),(.14,1.385),(.57,.965)]),przednia=((.98,.73),(1.43,.60)),sx=.97,sy=.95,lamp=('retro',.62,.755,.615,.86),plate=.71,boot=(.60,.615),black=.575,bot=.24,glass=[(1.0,.655),(1.375,.565)],fplate=.45,reflektor=[(.42,.63,.62,.745)],belt=.98,silver=1,drzwi=2,czarne=[[(0,.60),(.05,.60),(.05,.735),(0,.735)]]),
 retrok=dict(okno=szyby([(-1.96,.985),(-1.61,1.355),(-.75,1.365),(-1.0,.98)],[(-.87,.98),(-.70,1.365),(-.11,1.365),(-.11,.975)],[(.0,.975),(.0,1.365),(.38,1.36),(.76,.975)]),przednia=((.98,.78),(1.40,.63)),relingi=1,sx=.93,sy=.97,lamp=('retro',.69,.785,.61,.90),plate=.69,boot=(.62,.60),black=.585,bot=.37,glass=[(1.03,.64),(1.375,.59)],fplate=.50,reflektor=[(.42,.555,.645,.755),(.60,.735,.645,.755)],belt=1.0),
 rodzina=dict(okno=[(-1.98,1.225),(-1.73,1.54),(-1.4,1.645),(0,1.62),(.5,1.48),(1.13,1.11),(0,1.165)],przednia=((1.195,.77),(1.635,.65)),sx=.97,sy=.97,lamp=('pion',.68,.815,.86,1.16),plate=.915,boot=(.68,.68),black=.36,bot=.28,glass=[(1.24,.68),(1.58,.60)],fplate=.60,drl=[(.50,.80),(.66,.785),(.82,.80)],belt=1.17),
 zryw=dict(warga=.185,dziury=[[(.44,.655),(.52,.605),(.62,.595),(.80,.625),(.85,.70),(.62,.70),(.50,.665)],[(0,.205),(.47,.205),(.42,.415),(0,.415)],[(.52,.44),(.80,.475),(.82,.25),(.63,.25),(.57,.35)]],prog=.23,okno=[(-1.16,1.07),(-.9,1.165),(-.45,1.235),(0,1.205),(.3,1.055),(.43,.975),(0,.965),(-.6,.97),(-1.08,1.02)],przednia=((.96,.76),(1.255,.60)),force=.74,rgl=40,drzwi=2,sx=1,sy=.98,lamp=('petla',.38,.78,.80,.95),plate=.62,boot=(.6,.52),black=.40,bot=.21,glass=[(1.05,.58),(1.27,.50)],win=2,fplate=.56,drl=[(.48,.622),(.62,.61),(.80,.64)],belt=.94))
def gladz(P,N,I,moc,skip,zr=9):
    """wygładzenie blachy: położenie i normalne z otoczenia o podobnym kierunku, więc ostre krawędzie zostają"""
    key=np.round(P*2000).astype(int);u,ix=np.unique(key,axis=0,return_inverse=True);ix=ix.ravel();n=len(u);p=np.zeros((n,3));np.add.at(p,ix,P);c=np.bincount(ix)[:,None];p/=c
    def norm(p):
        f=np.cross(p[ix[I[:,1]]]-p[ix[I[:,0]]],p[ix[I[:,2]]]-p[ix[I[:,0]]]);m=np.zeros((n,3))
        for r in range(3):np.add.at(m,ix[I[:,r]],f)
        return m/(np.linalg.norm(m,axis=1,keepdims=True)+1e-12)
    m=norm(p);sk=np.zeros(n,bool);np.logical_or.at(sk,ix,skip)
    for it in range(moc):
        r=.075;tyl=(p[:,2]>zr)&(m[:,2]>.25);bok=np.abs(m[:,0])>.6;SK=np.ones((n,3));SK[tyl]=[.3,1.25,1.];SK[bok]=[1,1.2,.45];T=cKDTree(p);nb=T.query_ball_point(p,np.where(tyl,.2,np.where(bok,.15,r)));q=p.copy();m2=m.copy()
        for i in range(n):
            if sk[i]:continue
            j=np.array(nb[i]);d=p[j]-p[i];w=np.exp(-((d*SK[i])**2).sum(1)/(2*(r*.5)**2))*np.clip((m[j]@m[i]-.75)/.25,0,1)**2
            if w.sum()<1e-6:continue
            h=d@m[i];q[i]=p[i]+m[i]*np.clip((w*h).sum()/w.sum(),-.006,.006)*.8;v=(w[:,None]*m[j]).sum(0);m2[i]=v/(np.linalg.norm(v)+1e-12)
        p=q;m=norm(p);m=np.where(sk[:,None],m,m*.35+m2*.65);m/=np.linalg.norm(m,axis=1,keepdims=True)+1e-12
    for it in range(3):
        T=cKDTree(p*[.12,1,1]);q=p.copy()
        for i in np.where(~sk&(p[:,2]>zr-.25)&(np.abs(p[:,0])<p[:,0].max()*.8)&(m[:,2]>-.2))[0]:
            j=np.array(T.query_ball_point(p[i]*[.12,1,1],.028));d=p[j]-p[i];w=np.exp(-(d[:,0]/.1)**2-(d[:,1]**2+d[:,2]**2)/(2*.012**2));W_=w.sum()
            if len(j)<5:continue
            xm=(w*d[:,0]).sum()/W_;vx=(w*(d[:,0]-xm)**2).sum()+1e-6
            for a_ in(1,2):ym=(w*d[:,a_]).sum()/W_;b_=(w*(d[:,0]-xm)*(d[:,a_]-ym)).sum()/vx;q[i,a_]=p[i,a_]+np.clip(ym-b_*xm,-.012,.012)*.8
        p=q
    m=np.where(sk[:,None],m,norm(p))
    # normalne: jeszcze szerzej, bo to one tworzą fale w odbiciach
    T=cKDTree(p);nb=T.query_ball_point(p,.13)
    for it in range(3):
        m2=m.copy()
        for i in range(n):
            if sk[i]:continue
            j=np.array(nb[i]);w=np.exp(-((p[j]-p[i])**2).sum(1)/(2*.06**2))*np.clip((m[j]@m[i]-.86)/.14,0,1)**2;v=(w[:,None]*m[j]).sum(0);m2[i]=v/(np.linalg.norm(v)+1e-12)
        m=m2
    out=m[ix];bad=(out*N).sum(1)<.2;out[bad]=N[bad];P2=np.where(skip[:,None],P,p[ix]);return P2,np.where(skip[:,None],N,out)
def wytnij(P,N,UV,I,zc,yc,Rc,xi):
    V=[tuple(np.concatenate(t)) for t in zip(P,N,UV)];V=[np.array(v) for v in V];out=[];ed={}
    ins=lambda v:np.hypot(v[2]-zc,v[1]-yc)<Rc
    near=(np.hypot(P[I][:,:,2]-zc,P[I][:,:,1]-yc).min(1)<Rc+.12)&(np.abs(P[I][:,:,0]).max(1)>xi)
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in ed:V.append((V[a]+V[b])/2);ed[k]=len(V)-1
        return ed[k]
    def rek(t,d):
        a,b,c=t;L=[np.linalg.norm(V[a][:3]-V[b][:3]),np.linalg.norm(V[b][:3]-V[c][:3]),np.linalg.norm(V[c][:3]-V[a][:3])]
        if d and max(L)>.035:
            i=int(np.argmax(L));p,q,r=[(a,b,c),(b,c,a),(c,a,b)][i];m=mid(p,q);return rek((p,m,r),d-1)+rek((m,q,r),d-1)
        return [t]
    cx={}
    def ciecie(a,b):
        k=(min(a,b),max(a,b))
        if k not in cx:
            l,h=0.,1.;A,B_=V[k[0]],V[k[1]];ia=ins(A)
            for _ in range(14):
                m=(l+h)/2
                if ins(A+(B_-A)*m)==ia:l=m
                else:h=m
            V.append(A+(B_-A)*l);cx[k]=len(V)-1
        return cx[k]
    for t,n in zip(I,near):
        if not n:out.append(tuple(t));continue
        for q in rek(tuple(t),7):
            if max(abs(V[i][0]) for i in q)<xi:out.append(q);continue
            w=[ins(V[i]) for i in q]
            if all(w):continue
            if not any(w):out.append(q);continue
            poly=[]
            for i in range(3):
                a,b=q[i],q[(i+1)%3]
                if not w[i]:poly.append(a)
                if w[i]!=w[(i+1)%3]:poly.append(ciecie(a,b))
            for i in range(1,len(poly)-1):out.append((poly[0],poly[i],poly[i+1]))
    V=np.array(V);n=V[:,3:6];return V[:,:3],n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9),V[:,6:],np.array(out)
class Mapa:
    """odległość powierzchni od tyłu (d=1) albo przodu (d=-1) dla punktu x,y"""
    res=.004
    def __init__(s,P,I,d,blur=4):
        W,H=int(2.8/s.res),int(4.2/s.res);D=np.full((H,W),-9.)
        for t in I:
            q=P[t]*[1,1,d]
            if q[:,2].max()<.6:continue
            x,y,z=(q[:,0]+1.4)/s.res,q[:,1]/s.res,q[:,2];e=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
            if abs(e)<1e-9:continue
            x0,x1,y0,y1=max(0,int(x.min())),min(W-1,int(x.max())+1),max(0,int(y.min())),min(H-1,int(y.max())+1)
            if x1<x0 or y1<y0:continue
            gy,gx=np.mgrid[y0:y1+1,x0:x1+1];a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/e;b=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/e;c=1-a-b;ok=(a>=-.01)&(b>=-.01)&(c>=-.01)
            np.maximum.at(D,(gy[ok],gx[ok]),(a*z[0]+b*z[1]+c*z[2])[ok])
        D=np.maximum(D,D[:,::-1]);bad=D<.6;D=D[tuple(ni.distance_transform_edt(bad,return_distances=False,return_indices=True))];s.D=D;s.F=np.maximum(ni.gaussian_filter(D,blur),D-.004);s.G=ni.gaussian_filter(D,blur+3);s.d=d
    def z(s,x,y,m=None):x,y=np.broadcast_arrays(np.asarray(x,float),np.asarray(y,float));return ni.map_coordinates(s.F if m is None else m,[y.ravel()/s.res,(np.abs(x).ravel()+1.4)/s.res],order=1,mode='nearest').reshape(x.shape)
def zbuduj(key,OUT):
    a=Auto(key);c=CFG[key];P,N,UV,I,C,MR,S=a.P,a.N,a.UV,a.I,a.C,a.MR,a.S;H=P[:,1].max()
    # ---- koła: promień z szerokości opony tuż nad ziemią
    e=np.concatenate([P[I[:,[0,1]]],P[I[:,[1,2]]],P[I[:,[2,0]]]]);t=np.linspace(0,1,9)[None,:,None];pt=(e[:,:1]*(1-t)+e[:,1:]*t).reshape(-1,3);K=[]
    for (zc,_,xi,xo) in a.K:
        q=pt[(np.abs(pt[:,2]-zc)<.55)&(np.abs(pt[:,0])>xi-.02)&(np.abs(pt[:,0])<xo+.03)];Rs=[];Zs=[]
        for y0 in np.arange(.05,min(.18,c['bot']-.03),.02):
            b=q[np.abs(q[:,1]-y0)<.006][:,2]
            if len(b)>5:l,h=b.min(),b.max();w=(h-l)/2;Rs.append((w*w+y0*y0)/(2*y0));Zs.append((l+h)/2)
        K.append((float(np.median(Zs)),float(np.median(Rs)),xi,xo))
    R=np.mean([k[1] for k in K]);R=min(R,.42*1.1);print(key,'R',[round(k[1],3) for k in K],'oś',[round(k[0],3) for k in K])
    for zc,r,xi,xo in K:P,N,UV,I=wytnij(P,N,UV,I,zc,r,r*1.075,xi-.06)
    ctr=P[I].mean(1);fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-9
    # ---- lakier: kolor z drzwi
    door=(np.abs(fn[:,0])>.8)&(np.abs(ctr[:,2])<.75)&(ctr[:,1]>H*.36)&(ctr[:,1]<c['belt']*.92);uv=(UV[I[door]].mean(1)*S).astype(int).clip(0,S-1);kol=np.median(C[uv[:,1],uv[:,0]],0);L=C.mean(-1);mx,mn=C.max(-1),C.min(-1);print('lakier',kol,'szorstkość',np.median(MR[uv[:,1],uv[:,0],1]))
    if c.get('silver'):Mk=sm(L,kol.mean()*.62,kol.mean()*.78)
    else:
        kd=kol-kol.mean();kd/=np.linalg.norm(kd);cd=C-L[...,None];cs=(cd@kd)/(np.linalg.norm(cd,axis=-1)+3);sat=(mx-mn)/(mx+12);ks=(kol.max()-kol.min())/(kol.max()+12);Mk=sm(cs,.72,.9)*sm(sat,ks*.22,ks*.45)
    def fill(sel,grow=3):
        m=Image.new('L',(S,S),0);dr=ImageDraw.Draw(m)
        for t_ in I[sel]:dr.polygon([tuple(p) for p in UV[t_]*S],fill=255,outline=255)
        return np.array(m.filter(ImageFilter.MaxFilter(grow)))/255.
    Mk=sm(ni.gaussian_filter(Mk,1.6),.35,.62)                      # ostry brzeg zamiast rozmytego
    zr=K[1][0]+K[1][1]+.03;szyba=c['glass'] is not None;g=c['glass'] or [(H*.97,.6),(H*.99,.6)];yb=c['black']
    rear=(ctr[:,2]>zr)&(ctr[:,1]>yb-.02)&(ctr[:,1]<g[0][0]+.02)|(ctr[:,2]>zr-.35)&(fn[:,2]>.22)&(ctr[:,1]>yb)|(ctr[:,2]>K[1][0]-.1)&(fn[:,2]>.3)&(ctr[:,1]>c['belt']*.8)&(np.abs(ctr[:,0])<a.half*.9)
    if c.get('win')==2:rear|=(ctr[:,2]>.55)&(ctr[:,1]>c['belt'])&(fn[:,2]>.12)&(np.abs(ctr[:,0])<g[0][1]+.08)
    rm=fill(rear);Mk=np.maximum(Mk,rm);low=fill((ctr[:,1]<c['bot']+.04)&(fn[:,1]<-.5));Mk[low>0]=0
    if c.get('force'):
        up=fn[:,1];blacha=((up>.55)&(ctr[:,2]<K[0][0]+.45)&(ctr[:,1]>c['force'])&(ctr[:,1]<c['belt']))|((up>.72)&(ctr[:,1]>H*.9)&(ctr[:,2]>-.3))|((np.abs(fn[:,0])>.5)&(ctr[:,1]>c['bot']+.06)&(ctr[:,1]<c['belt']*.965)&(ctr[:,2]>K[0][0]+K[0][1]*.2))|((np.abs(fn[:,0])>.6)&(ctr[:,1]>.45)&(ctr[:,1]<c['belt']*.9))
        if c.get('wszystko'):blacha=np.ones(len(I),bool)
        rgh=ni.gaussian_filter(MR[...,1],1);Mk=np.maximum(Mk,fill(blacha));Mk=np.maximum(Mk,fill((ctr[:,1]>c['belt']*.96)&~rear)*sm(rgh,c['rgl'],c['rgl']+14)*(mx>45));Mk=sm(ni.gaussian_filter(Mk,1),.4,.6);Mk[low>0]=0
    cab=fill((ctr[:,1]>c['belt'])&~rear,1);gl=(1-Mk)*np.maximum(cab*(mx<235)*((mx-mn)<60),(1-sm(MR[...,1],55,100))*(mx<120));gl=sm(ni.gaussian_filter(gl,1),.3,.6)*(rm<.5)
    # jasność lakieru: zostają tylko wąskie, ciemne szczeliny drzwi, bez plam
    w=Mk+1e-3;bl=lambda x,s_:ni.gaussian_filter(x*w,s_)/ni.gaussian_filter(w,s_);ln=np.clip(bl(L,.7)/np.maximum(bl(L,9),4),.35,1);ln=np.where(ln<.82,(ln/.82)**1.3,1);ln=np.where(rm>0,1,ln)
    A=np.dstack([C*(1-Mk)[...,None]+(128*ln*Mk)[...,None],Mk*255]);A[low>0,:3]=14;A[...,:3]=A[...,:3]*(1-gl[...,None])+np.array([10,13,16])*gl[...,None]
    Q=np.zeros_like(MR);Q[...,1]=np.maximum(MR[...,1],45)*(1-Mk)+80*Mk;Q[...,1]=Q[...,1]*(1-gl)+12*gl;Q[...,2]=(np.minimum(MR[...,2],150)*(1-Mk)+100*Mk)*(1-gl);Q[low>0]=[0,235,0]
    nt=np.array(a.NT).astype(float) if a.NT else np.full(C.shape,[128,128,255.]);k_=np.clip(Mk+gl,0,1)[...,None];nt=nt*(1-k_)+np.array([128,128,255])*k_
    pos=np.full((S,S,3),np.nan);nz_=np.zeros((S,S,3))
    for t_,n_ in zip(I,fn):
        q=UV[t_]*S-.5;x0_,x1_=max(0,int(q[:,0].min())-2),min(S-1,int(q[:,0].max())+3);y0_,y1_=max(0,int(q[:,1].min())-2),min(S-1,int(q[:,1].max())+3);d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(d)<1e-6:continue
        gy_,gx_=np.mgrid[y0_:y1_+1,x0_:x1_+1];u=((q[1,1]-q[2,1])*(gx_-q[2,0])+(q[2,0]-q[1,0])*(gy_-q[2,1]))/d;v=((q[2,1]-q[0,1])*(gx_-q[2,0])+(q[0,0]-q[2,0])*(gy_-q[2,1]))/d;w3=1-u-v;e_=2.5/max(1,np.sqrt(abs(d)));ok=(u>=-e_)&(v>=-e_)&(w3>=-e_)
        inn=(u>=0)&(v>=0)&(w3>=0);o_=pos[y0_:y1_+1,x0_:x1_+1];ok&=inn|np.isnan(o_[...,0]);o_[ok]=(u[...,None]*P[t_[0]]+v[...,None]*P[t_[1]]+w3[...,None]*P[t_[2]])[ok];nz_[y0_:y1_+1,x0_:x1_+1][ok]=n_
    X_,Y_,Z_=np.abs(pos[...,0]),pos[...,1],pos[...,2];has=~np.isnan(Y_);Y0=np.nan_to_num(Y_,nan=-1)
    def wiel(px_,py2,pts):
        im=np.zeros(px_.shape,bool);n=len(pts)
        for i in range(n):
            (xa,ya),(xb,yb2)=pts[i],pts[(i+1)%n]
            with np.errstate(all='ignore'):im^=((ya>py2)!=(yb2>py2))&(px_<(xb-xa)*(py2-ya)/(yb2-ya+1e-12)+xa)
        return im
    ustaw=[]
    if c.get('okno'):
        cb=has&(Y0>c['belt']*.90);side_=wiel(-Z_,Y_,c['okno'])&(np.abs(nz_[...,0])>.35);wb,wt=c['przednia'];ps=[(-wb[1],wb[0]),(wb[1],wb[0]),(wt[1],wt[0]),(-wt[1],wt[0])];przod=wiel(X_,Y_,ps)&(nz_[...,2]<-.05)&(Z_<.35)&(nz_[...,1]>.2)
        g_=(side_|przod)&cb;ustaw.append((cb,~g_,g_))
    if c.get('dziury'):
        fr_=has&(Z_<K[0][0]+K[0][1]*.35)&(Y0>c.get('warga',0))&(Y0<c['belt']*.97)&(nz_[...,1]>-.75);d_=np.zeros_like(fr_)
        for q_ in c['dziury']:d_|=wiel(X_,Y_,q_)&(nz_[...,2]<.1)
        fr_&=~d_;ustaw.append((fr_,fr_,None))
    kl=has&(np.abs(nz_[...,0])>.45)&(Y0>c['belt']*.80)&(Y0<c['belt']*.945)&(Z_>K[0][0]+.1)&(Z_<K[1][0]+.35);ustaw.append((kl,kl,None))
    for w2,lak,gg in ustaw:
        Mk=np.where(w2,lak*1.,Mk);gl=np.where(w2,0. if gg is None else gg*1.,gl);ln=np.where(w2,1,ln) if False else ln
    czern=has&(np.abs(nz_[...,0])>.2)&(Y0<c.get('prog',0))&(Z_>K[0][0]+.2)&(Z_<K[1][0]-.2)
    czp=np.zeros_like(has)
    for q_ in c.get('czarne',[]):czp|=has&wiel(X_,Y_,q_)&(nz_[...,2]<-.2)&(Z_<0)
    czern|=czp
    if c.get('relingi'):
        zb_=((Z_+3)/.05);r_=np.array([P[(np.abs(P[:,0])<.35)&(np.abs(P[:,2]-(i*.05-3))<.06)][:,1].max(initial=0) for i in range(121)]);rl=has&(X_>.4)&(Y0>H*.8)&(Y0>r_[np.nan_to_num(zb_,nan=0).astype(int).clip(0,120)]-.0);czern|=rl&(X_<a.half*.75)
    Mk=np.where(czern,0,Mk);gl=np.where(czern,0,gl);Mk=np.where(has,sm(ni.gaussian_filter(Mk,.8),.25,.75),Mk);gl=np.where(has,sm(ni.gaussian_filter(gl,.8),.25,.75),gl)*(1-Mk)
    w=Mk+1e-3;ln=np.where(kl,1,ln);A=np.dstack([C*(1-Mk)[...,None]+(128*ln*Mk)[...,None],Mk*255]);A[low>0,:3]=14;A[czern,:3]=11;A[...,:3]=A[...,:3]*(1-gl[...,None])+np.array([10,13,16])*gl[...,None]
    Q=np.zeros_like(MR);Q[...,1]=np.maximum(MR[...,1],45)*(1-Mk)+80*Mk;Q[...,1]=Q[...,1]*(1-gl)+12*gl;Q[...,2]=(np.minimum(MR[...,2],150)*(1-Mk)+100*Mk)*(1-gl);Q[low>0]=[0,235,0];Q[czern]=[0,150,0]
    k_=np.clip(Mk+gl+czern,0,1)[...,None];nt=(np.array(a.NT).astype(float) if a.NT else np.full(C.shape,[128,128,255.]))*(1-k_)+np.array([128,128,255])*k_
    # ---- wygładzenie blachy; detale przodu i lusterka bez zmian
    vis=np.zeros(len(P),bool);vis[I]=True;vu=(UV*S).astype(int).clip(0,S-1);pm=ni.minimum_filter(Mk+gl,3)[vu[:,1],vu[:,0]];skip=(pm<.5)&(P[:,2]<K[0][0])|(np.abs(P[:,0])>a.half*.93)&(P[:,2]<0)|~vis
    for zc,r,xi,xo in K:skip|=(np.abs(np.hypot(P[:,2]-zc,P[:,1]-r)-r*1.075)<.004)&(np.abs(P[:,0])>xi-.07)
    P2,N2=gladz(P,N,I,6,skip,zr)
    # ---- przeskalowanie
    sx,sy=c['sx'],c['sy'];P2=P2*[sx,sy,1];N2=N2/[sx,sy,1];N2/=np.linalg.norm(N2,axis=1,keepdims=True)
    T=Mapa(P2,I,1);F=Mapa(P2,I,-1,2);parts={}
    def add(m,V,q):parts.setdefault(m,[]).append((V,q))
    fy=lambda f,x:f(x) if callable(f) else f+0*x
    def pas(m,x0,x1,yb_,yt_,out,mp=T,ny=3,nx=0,k=(1,-1)):
        """płat na powierzchni auta; x, y w liczbach sprzed skalowania"""
        nx=nx or max(3,int((x1-x0)/.02));u,t_=np.meshgrid(np.linspace(0,1,nx+1),np.linspace(0,1,ny+1),indexing='ij');x=x0+(x1-x0)*u;b=fy(yb_,x);e_=fy(yt_,x);y=(b+(e_-b)*t_)*sy;x=x*sx;h=.012
        gx=(mp.z(x+h,y,mp.G)-mp.z(x-h,y,mp.G))/(2*h);gy=(mp.z(x,y+h,mp.G)-mp.z(x,y-h,mp.G))/(2*h);n_=np.stack([-gx,-gy,np.ones_like(gx)],-1);n_/=np.linalg.norm(n_,axis=-1,keepdims=True)
        p=np.stack([x,y,mp.z(x,y)],-1)+n_*out;w_=ny+1;q=np.array([[i*w_+r+o for o in tr] for i in range(nx) for r in range(ny) for tr in((0,w_,1),(1,w_,w_+1))])
        for s_ in k:
            v=p.copy();v[...,0]*=s_;v[...,2]*=mp.d;add(m,v.reshape(-1,3),q if s_*mp.d>0 else q[:,::-1])
    # ---- tylna szyba
    (gy0,gx0),(gy1,gx1)=g
    yy=np.linspace(gy0,gy1,2);n_=26;xs=np.linspace(0,1,n_+1);V=[]
    for r,y in enumerate(np.linspace(gy0,gy1,15)):
        hw=I_(y,[gy0,gy1],[gx0,gx1]);rr=min((y-gy0),(gy1-y))/.05;hw-=.03*(1-min(1,rr))**2
        for u in np.linspace(-1,1,n_+1):
            x_,y_=u*hw*sx,y*sy;h=.015;gx=(T.z(x_+h,y_,T.G)-T.z(x_-h,y_,T.G))/(2*h)*(1 if x_>=0 else 1);gyy=(T.z(x_,y_+h,T.G)-T.z(x_,y_-h,T.G))/(2*h);nn=np.array([-float(gx),-float(gyy),1.]);nn/=np.linalg.norm(nn);V.append(np.array([x_,y_,float(T.z(x_,y_))])+nn*.007)
    if szyba:q=np.array([[r*(n_+1)+i+o for o in tr] for r in range(14) for i in range(n_) for tr in((0,1,n_+1),(1,n_+2,n_+1))]);add('szyba',np.array(V),q)
    # ---- lampy, każde auto inne
    st,x0,x1,y0,y1=c['lamp'];h=y1-y0;mid=(y0+y1)/2;w_=x1-x0;sg=lambda xa,xb,ya,yb2:[pas('swiatlo_prawe',xa,xb,ya,yb2,.0125,k=(1,)),pas('swiatlo_lewe',xa,xb,ya,yb2,.0125,k=(-1,)),pas('klosz',xa,xb,ya,yb2,.0095)]
    TL=lambda *z,**k:pas('swiatlo_tyl',*z,.012,**k);ST=lambda *z,**k:pas('swiatlo_stop',*z,.012,**k);GL=lambda *z,**k:pas('gloss',*z,.006,**k)
    if st=='pas':
        GL(0,x0+.005,y0+.66*h,y0+.92*h);GL(x0,x1-.005,lambda x:I_(x,[x0,x0+.1,x0+.28,x1],[y0+.54*h,y0+.22*h,y0+.04*h,y0]),lambda x:I_(x,[x0,x0+.16,x1],[y0+.92*h,y1,y1]))
        TL(0,x1-.05,y0+.79*h,y0+.865*h);TL(x1-.05,x1-.018,y0+.12*h,y0+.865*h,nx=3)
        for i in range(4):ST(x0+.1+i*.077,x0+.158+i*.077,y0+.5*h,y0+.7*h,nx=4)
        sg(x0+.12,x1-.065,lambda x:I_(x,[x0+.12,x0+.26,x1],[y0+.3*h,y0+.18*h,y0+.16*h]),lambda x:I_(x,[x0+.12,x0+.26,x1],[y0+.42*h,y0+.35*h,y0+.34*h]))
    if st=='belki':
        lo=lambda x:I_(x,[x0,x0+.12,x1],[y0+.42*h,y0+.1*h,y0]);up=lambda x:I_(x,[x0,x1],[y1-.12*h,y1]);GL(x0,x1,lo,up)
        for i in range(3):yy_=y0+(.80-.27*i)*h;TL(x0+.03+.045*i,x1-.02,lambda x,b=yy_:b+.05*(x-x0)*h/.2,lambda x,b=yy_:b+.05*(x-x0)*h/.2+.085*h)
        ST(x0+.09,x1-.03,y0+.62*h,y0+.74*h);sg(x0+.12,x1-.03,y0+.38*h,y0+.5*h)
        GL(0,x0,y1-.27*h,y1-.13*h);TL(0,x0+.03,y1-.215*h,y1-.18*h)
    if st=='pion':
        GL(x0,x1,y0,y1,ny=8)
        for i in range(4):b=y0+h*(.05+.235*i);(ST if i in(1,3) else TL)(x0+.02,x1-.015,b+.02*h,b+.18*h,ny=4)
        TL(x0+.008,x0+.018,y0+.03*h,y1-.03*h,nx=2,ny=10);sg(x0+.02,x1-.015,y0+.07*h,y0+.23*h)
        parts['swiatlo_tyl']=[p_ for i,p_ in enumerate(parts['swiatlo_tyl']) if i not in(0,1)]
    if st=='strzala':
        lo=lambda x:I_(x,[x0,x0+.2,x1],[mid-.02*h,y0+.12*h,y0]);up=lambda x:I_(x,[x0,x0+.2,x1],[mid+.1*h,y1-.06*h,y1]);GL(x0,x1,lo,up)
        TL(x0+.03,x1-.02,lambda x:up(x)-.17*h,lambda x:up(x)-.08*h);TL(x1-.045,x1-.02,lambda x:lo(x)+.1*h,lambda x:up(x)-.17*h,nx=2)
        for i in range(4):b=x0+.17+i*.07;ST(b,b+.045,lambda x:lo(x)+.42*h,lambda x:up(x)-.25*h,nx=3)
        sg(x0+.15,x1-.06,lambda x:lo(x)+.12*h,lambda x:lo(x)+.28*h)
    if st=='linia':
        f=lambda x:I_(x,[0,.5,.8,x1],[y1-.35*h,y1-.35*h,y1-.28*h,y1-.12*h]);GL(0,x1,lambda x:f(x)-.24*h,lambda x:f(x)+.24*h);TL(0,x1-.01,lambda x:f(x)-.02*h,lambda x:f(x)+.14*h)
        TL(x1-.03,x1-.01,y0+.1*h,lambda x:f(x),nx=2);GL(x1-.05,x1+.0,y0+.02*h,lambda x:f(x)-.2*h,nx=3);ST(.12,x0,lambda x:f(x)-.18*h,lambda x:f(x)-.06*h);sg(x0,x1-.05,lambda x:f(x)-.2*h,lambda x:f(x)-.05*h)
    if st=='luk':
        f=lambda x:y1-.18*h-.5*h*(1-(x/x1)**2)*.9+.0*x;GL(0,x1,lambda x:f(x)-.16*h-.16*h*(x/x1),lambda x:f(x)+.16*h);TL(0,x1-.012,lambda x:f(x)+.02*h,lambda x:f(x)+.10*h)
        ST(.0,.14,lambda x:f(x)-.12*h,lambda x:f(x)-.04*h);ST(x0+.02,x1-.02,lambda x:f(x)-.1*h,lambda x:f(x)-.03*h);sg(x0+.02,x1-.02,lambda x:f(x)-.25*h,lambda x:f(x)-.13*h)
    if st=='petla':
        lo=lambda x:y0+.10*h+0*x;up=lambda x:y1-.06*h+0*x;GL(x0,x1,lambda x:lo(x)-.05*h+.25*h*np.clip((x0+.06-x)/.06,0,1)+.12*h*np.clip((x-x1+.05)/.05,0,1),lambda x:up(x)+.04*h-.25*h*np.clip((x0+.06-x)/.06,0,1))
        TL(x0+.05,x1-.03,lambda x:up(x)-.12*h,lambda x:up(x)-.03*h);TL(x0+.05,x1-.045,lambda x:lo(x)+.03*h,lambda x:lo(x)+.12*h);TL(x1-.045,x1-.027,lambda x:lo(x)+.08*h,lambda x:up(x)-.05*h,nx=2,ny=5);TL(x0+.035,x0+.053,lambda x:lo(x)+.12*h,lambda x:up(x)-.12*h,nx=2,ny=5)
        ST(x0+.08,x1-.08,mid+.02*h,mid+.17*h);sg(x0+.08,x1-.08,mid-.2*h,mid-.06*h)
    if st=='retro':
        GL(x0-.012,x1+.008,y0-.012,y1+.012,ny=8);sg(x0,x1,y0+.70*h,y1);TL(x0,x1,y0+.36*h,y0+.67*h,ny=4);ST(x0,x1,y0+.18*h,y0+.33*h);pas('swiatlo_cofania',x0,x1,y0,y0+.15*h,.012)
    if st=='hak':
        lo=lambda x:I_(x,[x0,x0+.14,x1],[mid+.02*h,y0+.1*h,y0]);up=lambda x:I_(x,[x0,x0+.1,x1],[mid+.22*h,y1-.05*h,y1]);GL(x0,x1,lo,up)
        TL(x0+.05,x1-.015,lambda x:lo(x)+.07*h,lambda x:lo(x)+.17*h);TL(x1-.04,x1-.015,lambda x:lo(x)+.17*h,lambda x:up(x)-.08*h,nx=2,ny=6)
        ST(x0+.1,x1-.06,lambda x:up(x)-.24*h,lambda x:up(x)-.1*h);sg(x0+.13,x1-.06,lambda x:lo(x)+.27*h,lambda x:lo(x)+.42*h)
    if st=='klamra':
        GL(x0,x1,y0,y1,ny=8);TL(x1-.045,x1-.015,y0+.03*h,y1-.03*h,nx=2,ny=10);TL(x0+.02,x1-.045,y1-.09*h,y1-.03*h);TL(x0+.02,x1-.045,y0+.03*h,y0+.09*h)
        ST(x0+.025,x1-.065,mid+.06*h,y1-.16*h,ny=5);sg(x0+.025,x1-.065,y0+.16*h,mid-.02*h);GL(0,x0,y1-.12*h,y1-.05*h);TL(0,x0,y1-.095*h,y1-.075*h)
    # ---- klapa, tablica, zderzak
    bx,by=c['boot'];side=min(a.half*.97,T.D.shape[1]);bw=min(.78,x1+.0);pas('szpara',0,bx,by-.003,by+.003,.002);pas('szpara',bx-.003,bx+.003,by-.003,y0+(.05*h if st!='pion' else .0),.002,nx=1,ny=14)
    bt=c['bot'];hw=x1-.08;pas('czarny',0,hw,bt+.005,yb,.006,ny=6);pas('chrom',0,hw-.05,yb,yb+.007,.009);pas('odblask',hw-.24,hw-.04,yb+.03,yb+.052,.006);pas('swiatlo_cofania',hw-.26,hw-.14,yb-.06,yb-.04,.010)
    if key in('zryw',):[pas('chrom',b,b+.09,bt+.06,bt+.115,.012,nx=5) for b in(.42,.54)];[pas('gloss',b+.01,b+.08,bt+.068,bt+.107,.015,nx=5) for b in(.42,.54)]
    if key=='van2':pas('szpara',0,.004,by,H*.93,.002,nx=1,ny=40);pas('szpara',bx-.003,bx+.003,y1,H*.93,.002,nx=1,ny=20);pas('szpara',0,bx,H*.93-.004,H*.93+.004,.002);[pas('gloss',.04,.075,1.35,1.62,.02,nx=2)]
    pas('swiatlo_stop',0,.13,g[1][0]+.012 if c.get('win')!=2 else g[0][0]-.03,g[1][0]+.02 if c.get('win')!=2 else g[0][0]-.022,.008)
    py_=c['plate']*sy;zg=lambda y:max(float(T.z(x,y)) for x in np.linspace(0,.27,8));za,zb=zg(py_-.056),zg(py_+.056)
    for m_,ex,ey,o in(('tablica',.26,.056,.018),('gloss',.273,.069,.013)):add(m_,np.array([[x,y,(za if y<py_ else zb)+o] for x in(-ex,ex) for y in(py_-ey,py_+ey)]),np.array([[0,2,1],[1,2,3]]))
    fp=c['fplate']*sy;zf=max(float(F.z(x,y)) for x in np.linspace(0,.26,6) for y in(fp-.05,fp,fp+.05))
    for m_,ex,ey,o in(('tablica',.26,.056,.012),('gloss',.273,.066,.008)):add(m_,np.array([[x,y,-(zf+o)] for x in(-ex,ex) for y in(fp-ey,fp+ey)]),np.array([[0,1,2],[1,3,2]]))
    if key=='rejs':
        lo=lambda x:I_(x,[.44,.6,.83],[.672,.652,.70]);up=lambda x:I_(x,[.44,.6,.83],[.70,.762,.80]);pas('gloss',.44,.83,lo,up,.004,mp=F)
        for b in(.56,.665):pas('chrom',b,b+.07,.695+.03*(b>.6),.735+.03*(b>.6),.008,mp=F,nx=5)
    for q_ in c.get('reflektor',[]):pas('swiatlo_przod',*q_,.008,mp=F,ny=3)
    if c.get('drl'):dx,dy=zip(*c['drl']);pas('swiatlo_przod',dx[0],dx[-1],lambda x:I_(x,dx,dy)-.006,lambda x:I_(x,dx,dy)+.007,.008,mp=F,ny=1)
    B=Mapa(np.stack([P2[:,2],P2[:,1],np.abs(P2[:,0])],1)[:, [0,1,2]]*[.45,1,1]+[0,0,0],I,1,3);B.D=None
    def bok(m,pts,wd,out):
        """wąska linia po boku auta przez punkty (z, y)"""
        q=np.array(pts,float)*[1,sy];d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];t=np.linspace(0,d[-1],max(3,int(d[-1]/.02)));c_=np.stack([np.interp(t,d,q[:,0]),np.interp(t,d,q[:,1])],1);tg=np.gradient(c_,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True)+1e-9;nn=np.stack([-tg[:,1],tg[:,0]],1);L_=c_+nn*wd/2;R_=c_-nn*wd/2;v=np.empty((len(t)*2,2));v[::2]=L_;v[1::2]=R_
        x_=ni.map_coordinates(B.F,[v[:,1]/B.res,(v[:,0]*.45+1.4)/B.res],order=1,mode='nearest')+out;V=np.stack([x_,v[:,1],v[:,0]],1);q_=np.array([[2*i+o for o in tr] for i in range(len(t)-1) for tr in((0,1,2),(1,3,2))])
        for s_ in(1,-1):add(m,V*[s_,1,1],q_)
    yd,yg=c['bot']+.10,c['belt']*.955;zf,zt=K[0][0]+K[0][1]*1.3,K[1][0]-K[1][1]*1.18;two=c.get('drzwi')==2;zb=zt-.05 if two else (zf+zt)/2+.12
    bok('szpara',[(zf+.03,yg),(zf,yg-.25),(zf+.02,yd+.03),(zf+.05,yd)],.007,.0015);bok('szpara',[(zf+.05,yd),(zt-.05 if not two else zb-.05,yd)],.006,.0015);bok('szpara',[(zb+.02,yg),(zb,yd)],.007,.0015)
    if not two:bok('szpara',[(zt+.22,yg),(zt+.17,yg-.12),(zt+.02,yd+.16),(zt-.05,yd)],.007,.0015)
    yk=c['belt']*.885
    for z_ in ([zb-.24] if two else [zb-.24,zt-.06]):bok('gloss',[(z_,yk),(z_+.2,yk+.004)],.034,.004);bok('chrom',[(z_+.015,yk+.002),(z_+.185,yk+.005)],.018,.017)
    for zc,r,xi,xo in K:
        an=np.linspace(-.1,np.pi+.1,40);rr=r*1.075+.006;pts=[(zc+rr*np.cos(t_),r+rr*np.sin(t_)) for t_ in an];pts=[q_ for q_ in pts if q_[1]>c['bot']+.02];bok('czarny',pts,.022,.004)
    # ---- nadkola
    Rk=R*(1+sy)/2*1.03;kola=[]
    for zc,r,xi,xo in K:
        for s_ in(-1,1):
            kola.append((s_*(xi+xo)/2*sx,zc,min((xo-xi)*sx,.26)));an=np.linspace(-.35,np.pi+.35,26);rr=r*1.05;xx=[(xi-.12)*sx,(xo-.07)*sx];V=np.array([[s_*x,max(.12,(r+rr*np.sin(t_))*sy),zc+rr*np.cos(t_)] for t_ in an for x in xx]);q=np.array([[2*i+o for o in tr] for i in range(25) for tr in((0,1,2),(1,3,2))]);add('nadkole',V,q)
            None
            V=np.array([[s_*xx[0],r*sy,zc]]+[[s_*xx[0],max(.12,(r+rr*np.sin(t_))*sy),zc+rr*np.cos(t_)] for t_ in an]);add('nadkole',V,np.array([[0,i+1,i+2] for i in range(25)]))
    zapisz(OUT,key,P2,N2,UV,I,A,Q,nt,parts,kola,Rk)
    return a
def zapisz(OUT,key,P,N,UV,I,A,Q,nt,parts,kola,R):
    def enc(x,size,q):
        o=io.BytesIO();x=Image.fromarray(np.clip(x,0,255).astype('uint8')).resize((size,size),Image.LANCZOS);x.save(o,'WEBP',quality=q,method=6,exact=True);return o.getvalue()
    T=[enc(A,2048,78),enc(Q,1024,78),enc(nt,1024,80)];us=np.unique(I);re=np.full(len(P),-1);re[us]=np.arange(len(us));P,N,UV,I=P[us],N[us],UV[us],re[I]
    MAT=dict(gloss=((.004,.004,.005),.2,.12),szyba=((.006,.008,.01),0,.05),klosz=((.16,.06,.01),0,.25),swiatlo_tyl=((.2,.004,.006),0,.25),swiatlo_stop=((.17,.004,.006),0,.25),swiatlo_lewe=((.4,.2,.05),0,.3),swiatlo_prawe=((.4,.2,.05),0,.3),swiatlo_cofania=((.5,.52,.55),0,.2),swiatlo_przod=((.7,.72,.75),0,.2),swiatlo_kab=((.4,.2,.05),0,.3),chrom=((.6,.62,.64),1,.15),tablica=((.78,.79,.8),0,.5),szpara=((.003,.003,.003),0,.9),czarny=((.012,.012,.013),0,.7),nadkole=((.004,.004,.004),0,1),odblask=((.25,.005,.008),0,.3),guma=((.01,.01,.01),0,.9))
    G=dict(asset=dict(version='2.0',generator='nawigacja3d',copyright=f'CC0 1.0; bryła bazowa: mint.gg/{AUTA[key][0]} (CC0), tył, lampy i koła własne'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],buffers=[{}],extensionsUsed=['EXT_texture_webp','KHR_materials_clearcoat','KHR_mesh_quantization'],extensionsRequired=['EXT_texture_webp','KHR_mesh_quantization']);b=bytearray()
    def view(d,**k):
        while len(b)%4:b.append(0)
        G['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=len(d),**k));b.extend(d);return len(G['bufferViews'])-1
    G['images']=[dict(bufferView=view(t),mimeType='image/webp') for t in T];G['samplers']=[dict(minFilter=9987,magFilter=9729)];G['textures']=[dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(3)]
    G['materials']=[dict(name='lakier',extras=dict(paint=True,mask=True),pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=1)),normalTexture=dict(index=2,scale=.8),extensions=dict(KHR_materials_clearcoat=dict(clearcoatFactor=1,clearcoatRoughnessFactor=.17)))]+[dict(name=k,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[*v[0],1],metallicFactor=v[1],roughnessFactor=v[2])) for k,v in MAT.items()];names=[m['name'] for m in G['materials']]
    def ac(x,ct,ty,**k):
        i=view(x.tobytes(),target=34963 if ty=='SCALAR' else 34962,**({} if ty=='SCALAR' else dict(byteStride=x.dtype.itemsize*x.shape[1])));q=dict(bufferView=i,componentType=ct,count=len(x),type=ty,**k)
        if ty=='VEC3' and ct==5126:q.update(min=x.min(0).tolist(),max=x.max(0).tolist())
        G['accessors'].append(q);return len(G['accessors'])-1
    def mesh(name,V,Nr,q,mat,uv=None,**node):
        V=V.astype('<f4');n8=np.zeros((len(Nr),4),'i1');n8[:,:3]=np.round(Nr*127);at=dict(POSITION=ac(V,5126,'VEC3'),NORMAL=ac(n8,5120,'VEC3',normalized=True))
        if uv is not None:at['TEXCOORD_0']=ac(uv.astype('<f4'),5126,'VEC2')
        G['meshes'].append(dict(primitives=[dict(attributes=at,indices=ac(q.astype('<u2').reshape(-1,1),5123,'SCALAR'),material=mat)]));G['nodes'].append(dict(name=name,mesh=len(G['meshes'])-1,**node));G['scenes'][0]['nodes'].append(len(G['nodes'])-1)
    mesh('nadwozie',P,N,I,0,UV)
    for m,L_ in parts.items():
        o=0;Vs=[];Is=[]
        for V,q in L_:Vs.append(V);Is.append(q+o);o+=len(V)
        V=np.concatenate(Vs);q=np.concatenate(Is);f=np.cross(V[q[:,1]]-V[q[:,0]],V[q[:,2]]-V[q[:,0]]);Nr=np.zeros_like(V)
        for r in range(3):np.add.at(Nr,q[:,r],f)
        Nr/=np.linalg.norm(Nr,axis=1,keepdims=True)+1e-12;mesh(m,V,Nr,q,names.index(m))
    for i,(x,zz,w) in enumerate(kola):
        an=np.linspace(0,2*np.pi,25)[:-1];V=np.array([[s_*w/2,R*np.cos(t),R*np.sin(t)] for s_ in(-1,1) for t in an]);mesh('kolo%d'%i,V,V/np.linalg.norm(V,axis=1,keepdims=True),np.array([[r,(r+1)%24,r+24] for r in range(24)]),names.index('guma'),translation=[x,R,zz])
    while len(b)%4:b.append(0)
    G['buffers'][0]['byteLength']=len(b);J=json.dumps(G).encode();J+=b' '*(-len(J)%4);open(OUT,'wb').write(struct.pack('<III',0x46546C67,2,28+len(J)+len(b))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(b),0x4E4942)+bytes(b));print(OUT,(len(J)+len(b))//1000,'kB',len(I))
if __name__=='__main__':
    for k in sys.argv[1:] or CFG:zbuduj(k,f'{k}.glb')
