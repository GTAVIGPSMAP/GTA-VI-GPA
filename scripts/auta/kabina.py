"""Same kabiny ciężarówek: przód w z=0, tył na +z, ziemia w y=0, szerokość ok. 2,46 m."""
import sys
from zrob import *
KAB=dict(
 nos=dict(rury=(1.27,2.8),s=.88,d=3.27,top=4.2,kolo=(1.03,.61),silver=1,zp=1.8,okno=[[(-.24,2.37),(-.15,2.95),(.46,2.95),(.53,2.37)]],przod=[(0,2.37),(1.15,2.37),(1.0,3.06),(0,3.06)],plate=.86,half=1.6,
  swiatla=[('p','gloss',0,.60,1.12,1.74,.006),('p','gloss',.86,1.22,1.24,1.47,.008),('p','swiatlo_przod',.89,1.09,1.27,1.44,.014),('p','swiatlo_kab',1.12,1.20,1.27,1.44,.014)]+[('p','chrom',0,.58,1.16+.09*i,1.19+.09*i,.014) for i in range(7)]),
 budowa=dict(s=.785,d=2.57,top=3.70,kolo=(1.78,.83),okno=[[(.6,2.97),(.55,3.53),(1.64,3.53),(1.79,2.84)]],przod=[(0,2.84),(.58,2.84),(.55,3.53),(0,3.53)],plate=1.22,half=1.6,ile=.08,swiatla=[('o','swiatlo_przod',1.06,1.86,.12),('p','swiatlo_kab',1.24,1.36,1.80,1.92,.012)]),
 wyprawa=dict(s=.80,d=2.4,top=4.115,ile=.12,kolo=(1.77,.83),zp=1.7,okno=[[(.285,2.93),(.285,3.73),(.91,3.73),(1.375,2.93)]],przod=[(.05,3.05),(1.31,3.05),(1.30,3.84),(.05,3.84)],plate=1.52,half=1.63,czarne=[[(0,1.97),(.1,1.97),(.1,2.08),(0,2.08)]],swiatla=[('p','swiatlo_przod',1.04,1.25,1.90,2.07,.01),('p','swiatlo_kab',1.22,1.33,1.53,1.62,.012)]),
 mala=dict(s=1.21,d=2.02,top=2.7,kolo=(1.2,.42),silver=1,okno=[[(.76,1.79),(.76,2.43),(1.56,2.43),(1.96,1.72),(1.96,1.62),(1.74,1.70),(1.5,1.79)]],przod=[(0,1.56),(.85,1.56),(.77,2.47),(0,2.47)],plate=.66,half=1.05,czysto=[[(0,1.12),(.2,1.12),(.2,1.45),(0,1.45)]],
  swiatla=[('o','chrom',.75,1.07,.135),('o','swiatlo_przod',.75,1.07,.105),('p','swiatlo_kab',.66,.77,.77,.85,.012)]),
 lekka=dict(s=.945,d=2.03,top=3.32,kolo=(1.37,.545),silver=1,okno=[[(.76,2.19),(.76,2.91),(1.79,2.91),(2.0,1.93),(1.97,1.88),(1.74,1.9),(1.6,2.12)]],przod=[(0,2.03),(1.18,2.03),(1.10,2.95),(0,2.95)],plate=.80,half=1.42),
 stary=dict(s=.795,d=2.56,top=3.95,kolo=(1.77,.72),okno=[[(.46,2.74),(.46,3.55),(1.31,3.55),(1.31,2.74)],[(1.36,2.74),(1.36,3.55),(1.56,3.55),(1.78,2.74)]],przod=[(.055,2.79),(1.40,2.79),(1.36,3.60),(.055,3.60)],plate=1.27,half=1.62),
 klasyk=dict(kol=(186,32,42),s=.965,d=2.05,top=3.05,kolo=(1.47,.625),okno=[[(.54,2.14),(.54,2.71),(.85,2.71),(.85,2.14)],[(1.01,2.14),(1.01,2.71),(1.78,2.71),(1.94,2.14)]],przod=[(.04,2.12),(1.07,2.12),(1.05,2.73),(.04,2.73)],plate=1.08,half=1.32),
 nowa=dict(ile=.2,s=.925,d=2.83,top=4.,kolo=(1.20,.525),silver=1,okno=[[(.96,2.83),(1.78,2.83),(1.97,2.06),(1.9,1.99),(.76,2.29),(.71,2.4)]],przod=[(0,1.77),(1.05,1.77),(1.07,2.82),(0,2.82)],czarne=[[(0,2.80),(1.13,2.83),(1.13,2.97),(0,2.97)],[(0,.36),(.66,.36),(.55,.47),(0,.47)]],plate=.60,half=1.36))
def plaszcz(P,N,UV,I,d):
    """równe cięcie płaszczyzną z=d (zostaje przód)"""
    A=np.hstack([P,N,UV]);z=P[:,2]<=d;c=z[I].sum(1);out=[I[c==3]];new=[];tri=[];n=len(A)
    for t in I[(c>0)&(c<3)]:
        pl=[]
        for i in range(3):
            a,b=t[i],t[(i+1)%3]
            if z[a]:pl.append(a)
            if z[a]!=z[b]:new.append(A[a]+(A[b]-A[a])*(d-P[a,2])/(P[b,2]-P[a,2]));pl.append(n+len(new)-1)
        for i in range(1,len(pl)-1):tri.append((pl[0],pl[i],pl[i+1]))
    A=np.vstack([A]+([np.array(new)] if new else []));return A[:,:3],A[:,3:6],A[:,6:],np.vstack(out+([np.array(tri)] if tri else []))
def okruchy(P,I,ile=.06,od=.7):
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
    _,inv=np.unique((P*2000).round().astype(int),axis=0,return_inverse=True);inv=inv.ravel();J=inv[I];n=inv.max()+1;_,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),shape=(n,n)),directed=False);k=l[J[:,0]]
    ar=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)/2;S=np.bincount(k,ar);zz=np.bincount(k,ar*P[I].mean(1)[:,2])/np.maximum(S,1e-9);return I[~((S<ile)&(zz>od))[k]]
def kabina(key,OUT):
    a=Auto(key);c=KAB[key];z0=a.P[:,2].min();P=a.P-[0,0,z0];N,UV,I,C,MR,S=a.N,a.UV,a.I,a.C,a.MR,a.S
    ctr=P[I].mean(1);ok=(P[I][:,:,2].min(1)<c['d'])&(ctr[:,1]<c['top'])&(np.abs(ctr[:,0])<c['half'])
    if key=='nowa':ok&=(ctr[:,1]>1.02)|(ctr[:,2]<1.78)
    P,N,UV,I=plaszcz(P,N,UV,I[ok],c['d']);zc,r=c['kolo'];P,N,UV,I=wytnij(P,N,UV,I,zc,r,r*1.06,.45);ctr=P[I].mean(1);keep=~((np.hypot(ctr[:,2]-zc,ctr[:,1]-r)<r*1.06)|(ctr[:,1]<.5)&(np.abs(ctr[:,0])<.75)&(ctr[:,2]>.5));I=okruchy(P,I[keep],c.get('ile',.06),.5);ctr=P[I].mean(1)
    fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-9
    door=(np.abs(fn[:,0])>.8)&(ctr[:,1]>c['top']*.45)&(ctr[:,1]<c['top']*.62)&(ctr[:,2]>.6);uv=(UV[I[door]].mean(1)*S).astype(int).clip(0,S-1);kol=np.median(C[uv[:,1],uv[:,0]],0);kol=np.array(c['kol'],float) if 'kol' in c else kol;L=C.mean(-1);mx,mn=C.max(-1),C.min(-1)
    if c.get('silver'):Mk=sm(L,kol.mean()*.66,kol.mean()*.80)*sm(40-(mx-mn),0,15)
    else:
        kd=kol-kol.mean();kd/=np.linalg.norm(kd);cd=C-L[...,None];cs=(cd@kd)/(np.linalg.norm(cd,axis=-1)+3);sat=(mx-mn)/(mx+12);ks=(kol.max()-kol.min())/(kol.max()+12);Mk=sm(cs,.82,.94)*sm(sat,ks*.35,ks*.6)
    Mk=sm(ni.gaussian_filter(Mk,1.2),.35,.62);pos=np.full((S,S,3),np.nan);nz=np.zeros((S,S,3))
    for t_,n_ in zip(I,fn):
        q=UV[t_]*S-.5;x0,x1=max(0,int(q[:,0].min())-2),min(S-1,int(q[:,0].max())+3);y0,y1=max(0,int(q[:,1].min())-2),min(S-1,int(q[:,1].max())+3);d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(d)<1e-6:continue
        gy,gx=np.mgrid[y0:y1+1,x0:x1+1];u=((q[1,1]-q[2,1])*(gx-q[2,0])+(q[2,0]-q[1,0])*(gy-q[2,1]))/d;v=((q[2,1]-q[0,1])*(gx-q[2,0])+(q[0,0]-q[2,0])*(gy-q[2,1]))/d;w=1-u-v;e=2.5/max(1,np.sqrt(abs(d)));inn=(u>=0)&(v>=0)&(w>=0);o=pos[y0:y1+1,x0:x1+1];k=(u>=-e)&(v>=-e)&(w>=-e)&(inn|np.isnan(o[...,0]));o[k]=(u[...,None]*P[t_[0]]+v[...,None]*P[t_[1]]+w[...,None]*P[t_[2]])[k];nz[y0:y1+1,x0:x1+1][k]=n_
    X,Y,Z=np.abs(pos[...,0]),pos[...,1],pos[...,2];has=~np.isnan(Y)
    def wiel(a_,b_,pts):
        im=np.zeros(a_.shape,bool)
        for i in range(len(pts)):
            (xa,ya),(xb,yb)=pts[i],pts[(i+1)%len(pts)]
            with np.errstate(all='ignore'):im^=((ya>b_)!=(yb>b_))&(a_<(xb-xa)*(b_-ya)/(yb-ya+1e-12)+xa)
        return im
    gl=np.zeros((S,S),bool)
    for q in c['okno']:gl|=has&wiel(2.4-Z,Y,q)&(np.abs(nz[...,0])>.4)
    gl|=has&wiel(X,Y,c['przod'])&(nz[...,2]<-.25)&(Z<c.get('zp',1.1))
    cz=np.zeros_like(gl)
    for q in c.get('czarne',[]):cz|=has&wiel(X,Y,q)&(nz[...,2]<-.05)&(Z<1.1)
    for q in c.get('czysto',[]):Mk=np.where(has&wiel(X,Y,q)&(nz[...,2]<-.3)&(Z<.6),1,Mk)
    gl=sm(ni.gaussian_filter(gl*1.,.8),.25,.75);Mk=np.where(cz,0,Mk)*(1-gl);w=Mk+1e-3;bl=lambda x,s_:ni.gaussian_filter(x*w,s_)/ni.gaussian_filter(w,s_);ln=np.clip(bl(L,.7)/np.maximum(bl(L,9),4),.35,1);ln=np.where(ln<.88,(ln/.88)**1.3,1)
    A=np.dstack([C*(1-Mk)[...,None]+(128*ln*Mk)[...,None],Mk*255]);A[...,:3]=A[...,:3]*(1-gl[...,None])+np.array([10,13,16])*gl[...,None];A[cz,:3]=11
    Q=np.zeros_like(MR);Q[...,1]=(np.maximum(MR[...,1],45)*(1-Mk)+85*Mk)*(1-gl)+12*gl;Q[...,2]=(np.minimum(MR[...,2],150)*(1-Mk)+90*Mk)*(1-gl);k_=np.clip(gl+cz+Mk*.5,0,1)[...,None];nt=np.array(a.NT).astype(float)*(1-k_)+np.array([128,128,255])*k_
    if 'rury' in c:
        ru=has&(X>c['rury'][0])&(Z>c['rury'][1]);Mk=np.where(ru,0,Mk);A[ru]=[200,204,208,0];Q[ru]=[0,40,255]
    vu=(UV*S).astype(int).clip(0,S-1);pm=ni.minimum_filter(np.clip(Mk+gl,0,1),3)[vu[:,1],vu[:,0]];vis=np.zeros(len(P),bool);vis[I]=True;skip=(pm<.5)|~vis|(np.abs(np.hypot(P[:,2]-zc,P[:,1]-r)-r*1.06)<.004);
    for q in c.get('czysto',[]): # wypukły znaczek: przód wyrównany do gładkiej powierzchni wokół niego
        lx,ly=np.array(q).max(0);y0_=np.array(q).min(0)[1];nr=vis&(P[:,2]<.6)&(np.abs(P[:,0])<lx+.12)&(P[:,1]>y0_-.06)&(P[:,1]<ly+.1)&(N[:,2]<-.2);sr=nr&(np.abs(P[:,0])<lx)&(P[:,1]>y0_)&(P[:,1]<ly);ok_=nr&~sr;f_=lambda v:np.stack([np.ones(len(v)),v[:,1],v[:,1]**2,v[:,0]**2],1);k0=np.linalg.lstsq(f_(P[ok_]),P[ok_][:,2],rcond=None)[0];P=P.copy();P[sr,2]=f_(P[sr])@k0;N=N.copy();N[sr]=N[ok_].mean(0)/np.linalg.norm(N[ok_].mean(0))
    P2,N2=gladz(P,N,I,3,skip)
    s=c['s'];P2=P2*s;off=np.array([0,0,-3.]);F=Mapa(P2+off,I,-1,2);parts={}
    def add(m,V,q):parts.setdefault(m,[]).append((V-off,q))
    def bok(m,s_):return m if m!='swiatlo_kab' else ('swiatlo_prawe' if s_>0 else 'swiatlo_lewe')
    def pas(m,x0,x1,yb,yt,out,nx=0,k=(1,-1)):
        nx=nx or max(3,int((x1-x0)/.025));x=np.linspace(x0,x1,nx+1);f=lambda g,x:g(x) if callable(g) else g+0*x;V=[]
        for xx,b,t in zip(x*s,f(yb,x)*s,f(yt,x)*s):
            for yy in np.linspace(b,t,4):V.append([xx,yy,-(float(F.z(xx,yy))+out)])
        V=np.array(V);q=np.array([[i*4+r_+o for o in tr] for i in range(nx) for r_ in range(3) for tr in((0,1,4),(1,5,4))])
        for s_ in k:add(bok(m,s_),V*[s_,1,1],q if s_>0 else q[:,::-1])
    if key=='lekka':
        pas('gloss',.84,1.27,1.22,lambda x:I_(x,[.84,1.27],[1.43,1.52]),.008);pas('chrom',.90,1.03,1.27,1.39,.014);pas('chrom',1.06,1.17,1.29,1.41,.014);pas('swiatlo_przod',.86,1.25,lambda x:I_(x,[.86,1.25],[1.405,1.485]),lambda x:I_(x,[.86,1.25],[1.425,1.505]),.016);pas('swiatlo_kab',1.19,1.255,1.26,1.40,.014)
    if key=='nowa':
        pas('gloss',.50,1.25,lambda x:I_(x,[.5,1.25],[.93,1.0]),lambda x:I_(x,[.5,1.25],[1.02,1.15]),.008);pas('swiatlo_przod',.52,1.22,lambda x:I_(x,[.52,1.22],[.99,1.115]),lambda x:I_(x,[.52,1.22],[1.008,1.138]),.016);[pas('chrom',b,b+.12,lambda x,b=b:I_(x,[.5,1.25],[.945,1.02]),lambda x,b=b:I_(x,[.5,1.25],[.98,1.075]),.013) for b in(.68,.84,1.0)];pas('gloss',0,.5,1.0,1.02,.006);pas('swiatlo_kab',1.14,1.235,lambda x:I_(x,[1.14,1.235],[.99,1.005]),lambda x:I_(x,[1.14,1.235],[1.035,1.06]),.014)
    if key=='stary':pas('swiatlo_przod',.96,1.20,1.18,1.36,.012);pas('swiatlo_kab',1.23,1.335,1.16,1.385,.012)
    if key=='klasyk':
        for xc,yc,r_,m_ in((.865,1.425,.098,'swiatlo_przod'),(.865,1.065,.075,'swiatlo_kab')):
            t=np.linspace(0,2*np.pi,25)[:-1];X_=np.r_[0,r_*np.cos(t)]+xc;Y_=np.r_[0,r_*np.sin(t)]+yc;Z_=max(float(F.z(x*s,y*s)) for x,y in zip(X_,Y_))+.008;V=np.stack([X_*s,Y_*s,np.full(25,-Z_)],1);V[0,2]-=.02;q=np.array([[0,1+(i+1)%24,1+i] for i in range(24)])
            for s_ in(1,-1):add(bok(m_,s_),V*[s_,1,1],q if s_<0 else q[:,::-1])
    def krazek(m_,xc,yc,r_,o_=.008):
        t=np.linspace(0,2*np.pi,25)[:-1];X_=np.r_[0,r_*np.cos(t)]+xc;Y_=np.r_[0,r_*np.sin(t)]+yc;Z_=max(float(F.z(x*s,y*s)) for x,y in zip(X_,Y_))+o_;V=np.stack([X_*s,Y_*s,np.full(25,-Z_)],1);V[0,2]-=.02;q=np.array([[0,1+(i+1)%24,1+i] for i in range(24)])
        for s_ in(1,-1):add(bok(m_,s_),V*[s_,1,1],q if s_<0 else q[:,::-1])
    for i,w_ in enumerate(c.get('swiatla',[])):
        if w_[0]=='o':krazek(*w_[1:],.006+.004*i)
        else:pas(w_[1],*w_[2:])
    pp=c['plate'];zf=max(float(F.z(x,pp*s+d)) for x in np.linspace(0,.26,6) for d in(-.05,0,.05))
    for m_,ex,ey,o in(('tablica',.26,.056,.014),('gloss',.273,.066,.01)):add(m_,np.array([[x,y,-(zf+o)] for x in(-ex,ex) for y in(pp*s-ey,pp*s+ey)]),np.array([[0,1,2],[1,3,2]]))
    zapisz(OUT,key,P2,N2,UV,I,A,Q,nt,parts,[],1);us=np.unique(I);print(key,'len %.2f top %.2f half %.2f os %.2f R %.3f'%(P2[us][:,2].max(),P2[us][:,1].max(),np.abs(P2[us][:,0]).max(),zc*s,r*s),kol)
if __name__=='__main__':
    for k in sys.argv[1:] or KAB:kabina(k,f'kab_{k}.glb')
