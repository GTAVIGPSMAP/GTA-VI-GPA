import sys;ARG=sys.argv[1:];sys.argv=['b',ARG[0],ARG[1]]
from buduj import *
F2=np.where(D>1.2,np.maximum(F,D-.004),F)
def zat(x,y,f=None):return ni.map_coordinates(F2 if f is None else f,[np.ravel(py(np.asarray(y,float))),np.ravel(px(np.asarray(x,float)))],order=1,mode='nearest').reshape(np.shape(x))
# przód: ta sama mapa z drugiej strony, tylko na tablicę
fr=P[(P[:,2]<-1.9)&(np.abs(P[:,0])<.3)&(P[:,1]>.36)&(P[:,1]<.5)][:,2].min()
# ---- wygładzenie tyłu
z=P[:,2];d=zat(P[:,0],P[:,1],D);g=at(P[:,0],P[:,1]);s=(z>1.6)&(P[:,1]>.36)&(P[:,1]<1.06)&(np.abs(P[:,0])<.76)&(np.abs(z-d)<.03)&(np.abs(g-z)<.04)
gy,gx=np.gradient(F,res);nx=-zat(P[:,0],P[:,1],gx);ny=-zat(P[:,0],P[:,1],gy);n=np.stack([nx,ny,np.ones_like(nx)],1);n/=np.linalg.norm(n,axis=1,keepdims=True)
P2=P.copy();P2[s,2]=g[s];N2=Nn.copy();N2[s]=n[s];print('wygładzone',s.sum())
# ---- tekstury: tył w całości na lakier, spód na czarno
def fill(sel):
    m=Image.new('L',(S,S),0);dr=ImageDraw.Draw(m)
    for t in I[sel]:q=UV[t]*S;dr.polygon([tuple(p) for p in q],fill=255,outline=255)
    return np.array(m.filter(ImageFilter.MaxFilter(3)))/255.
c3=P[I].mean(1);fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-9
rear=(c3[:,2]>1.55)&(c3[:,1]>.33)&((c3[:,1]<1.03)|((c3[:,1]<1.1)&(c3[:,2]>1.85)))&(fn[:,1]>-.5);rear&=~((np.abs(c3[:,0])>.6)&(c3[:,2]<1.75)&(c3[:,1]<.74))
rm=fill(rear);under=fill((c3[:,1]<.36)&(fn[:,1]<-.6));M=np.maximum(M,rm);M[under>0]=0
L=C.mean(-1);ref=np.median(L[M>.9]);l=ni.gaussian_filter(L,1)/ref;low=ni.gaussian_filter(np.where(M>.5,L,ref),45)/ref;l=np.clip(l/np.maximum(low,.3),.55,1.25);l=np.where(rm>0,1,l)
A=np.dstack([C*(1-M[...,None])+(128*l*M)[...,None],M*255]);A[under>0,:3]=14;gl=(1-M)*(1-sm(MR[...,1],60,110))*(C.max(-1)<110);A[...,:3]=A[...,:3]*(1-gl[...,None])+np.array([12,15,18])*gl[...,None]
Q=np.zeros_like(MR);Q[...,1]=MR[...,1]*(1-M)+88*M;Q[...,1]=Q[...,1]*(1-gl)+14*gl;Q[...,2]=np.minimum(MR[...,2],90)*(1-M)+95*M;Q[...,2]*=1-gl;Q[under>0]=[0,235,0]
_,nt=img(j,B,2)
def enc(a,size,q=84):
    o=io.BytesIO();x=a if isinstance(a,Image.Image) else Image.fromarray(np.clip(a,0,255).astype('uint8'));x=x.convert('RGBA' if x.mode=='RGBA' else 'RGB').resize((size,size),Image.LANCZOS);x.save(o,'WEBP',quality=q,method=6,exact=True);return o.getvalue()
T=[enc(A,2048,82),enc(Q,1024,80),enc(nt,1024,80)];print('obrazki kB',[len(t)//1000 for t in T])
# ---- nakładki
parts={}
def add(m,V,I):parts.setdefault(m,[]).append((V,I))
def grid(m,k,x0,x1,yb,yt,out,nx=0,ny=3):
    nx=nx or max(3,int((x1-x0)/.02));u,t=np.meshgrid(np.linspace(0,1,nx+1),np.linspace(0,1,ny+1),indexing='ij');x=x0+(x1-x0)*u;b=yb(x) if callable(yb) else yb+0*x;e=yt(x) if callable(yt) else yt+0*x;y=b+(e-b)*t
    h=.01;sx=(zat(x+h,y,F)-zat(x-h,y,F))/(2*h);sy=(zat(x,y+h,F)-zat(x,y-h,F))/(2*h);nn=np.stack([-sx,-sy,np.ones_like(sx)],-1);nn/=np.linalg.norm(nn,axis=-1,keepdims=True)
    p=np.stack([x,y,zat(x,y)],-1)+nn*out;p[...,0]*=k;w=ny+1;q=[];
    for i in range(nx):
        for r in range(ny):a=i*w+r;q+=[[a,a+w,a+1],[a+1,a+w,a+w+1]]
    q=np.array(q);q=q if k>0 else q[:,::-1];add(m,p.reshape(-1,3),q)
both=lambda m,*a,**kw:[grid(m,k,*a,**kw) for k in(1,-1)]
bot=lambda x:np.interp(x,[.34,.44,.62,.79],[.868,.828,.805,.8]);top=lambda x:np.interp(x,[.34,.5,.79],[.915,.93,.93])
both('gloss',.0,.345,.882,.915,.006);both('gloss',.34,.795,bot,top,.006)
both('swiatlo_tyl',.0,.75,.899,.908,.012);both('swiatlo_tyl',.75,.782,lambda x:.815+0*x,lambda x:.908+0*x,.012,nx=3)
for i in range(4):both('swiatlo_stop',.44+i*.077,.44+i*.077+.058,lambda x,i=i:.862+0*x,lambda x:.888+0*x,.012,nx=4)
for k,n_ in((1,'swiatlo_prawe'),(-1,'swiatlo_lewe')):grid(n_,k,.46,.735,lambda x:np.interp(x,[.46,.6,.735],[.838,.823,.82]),lambda x:np.interp(x,[.46,.6,.735],[.852,.844,.843]),.012)
both('klosz',.46,.735,lambda x:np.interp(x,[.46,.6,.735],[.838,.823,.82]),lambda x:np.interp(x,[.46,.6,.735],[.852,.844,.843]),.0095)
pass
zg=lambda y:max(float(zat(x,y,F)) for x in np.linspace(0,.27,8));z0_,z1_=zg(.645),zg(.757)
V=np.array([[x,y,(z0_ if y<.7 else z1_)+.02] for x in(-.26,.26) for y in(.645,.757)]);add('tablica',V,np.array([[0,2,1],[1,2,3]]));V=np.array([[x,y,(z0_ if y<.7 else z1_)+.014] for x in(-.275,.275) for y in(.632,.77)]);add('gloss',V,np.array([[0,2,1],[1,2,3]]))
both('szpara',0,.6,.592,.598,.002);both('szpara',.596,.602,.592,.81,.002,nx=1,ny=12);both('szpara',.602,.8,.77,.776,.002)
both('czarny',0,.7,.335,.44,.006);both('chrom',0,.66,.442,.448,.01);both('odblask',.52,.7,.462,.48,.006);both('swiatlo_cofania',.5,.62,.4,.415,.01)
both('swiatlo_stop',0,.13,1.018,1.026,.006)
Df=np.full((Hh,W),-9.)
for t in I:
    q=P[t]*[1,1,-1]
    if q[:,2].max()<1.2:continue
    x,y,z=px(q[:,0]),py(q[:,1]),q[:,2];x0,x1,y0,y1=int(x.min()),int(np.ceil(x.max())),int(y.min()),int(np.ceil(y.max()));d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(d)<1e-9:continue
    gy_,gx_=np.mgrid[y0:y1+1,x0:x1+1];a=((y[1]-y[2])*(gx_-x[2])+(x[2]-x[1])*(gy_-y[2]))/d;b_=((y[2]-y[0])*(gx_-x[2])+(x[0]-x[2])*(gy_-y[2]))/d;e=1-a-b_;ok=(a>=-.01)&(b_>=-.01)&(e>=-.01)&(gx_>=0)&(gx_<W)&(gy_>=0)&(gy_<Hh);np.maximum.at(Df,(gy_[ok],gx_[ok]),(a*z[0]+b_*z[1]+e*z[2])[ok])
Df=np.maximum(Df,Df[:,::-1]);Df=ni.gaussian_filter(np.where(Df<1.2,Df[tuple(ni.distance_transform_edt(Df<1.2,return_distances=False,return_indices=True))],Df),2)
def drl(x0,x1,fy,h):
    for k in(1,-1):
        x=np.linspace(x0,x1,22);V=[]
        for xx in x:
            for yy in(fy(xx),fy(xx)+h):V.append([k*xx,yy,-(float(zat(xx,yy,Df))+.012)])
        q=np.array([[2*i_,2*i_+1,2*i_+2] if r==0 else [2*i_+1,2*i_+3,2*i_+2] for i_ in range(21) for r in(0,1)]);add('swiatlo_przod',np.array(V),q if k>0 else q[:,::-1])
drl(.47,.79,lambda x:np.interp(x,[.47,.6,.79],[.668,.655,.705]),.013)
MAT=dict(swiatlo_przod=((.7,.72,.75),0,.2),gloss=((.004,.004,.005),.2,.12),klosz=((.16,.06,.01),0,.25),swiatlo_tyl=((.2,.004,.006),0,.25),swiatlo_stop=((.17,.004,.006),0,.25),swiatlo_lewe=((.4,.2,.05),0,.3),swiatlo_prawe=((.4,.2,.05),0,.3),swiatlo_cofania=((.5,.52,.55),0,.2),chrom=((.6,.62,.64),1,.15),tablica=((.78,.79,.8),0,.5),szpara=((.003,.003,.003),0,.9),czarny=((.012,.012,.013),0,.7),odblask=((.25,.005,.008),0,.3),guma=((.01,.01,.01),0,.9))
G=dict(asset=dict(version='2.0',generator='nawigacja3d',copyright='CC0 1.0; bryła bazowa: mint.gg (CC0), tył i lampy własne'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],buffers=[{}],extensionsUsed=['EXT_texture_webp','KHR_materials_clearcoat','KHR_mesh_quantization'],extensionsRequired=['EXT_texture_webp','KHR_mesh_quantization']);b=bytearray()
def view(d,**k):
    while len(b)%4:b.append(0)
    G['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=len(d),**k));b.extend(d);return len(G['bufferViews'])-1
G['images']=[dict(bufferView=view(t),mimeType='image/webp') for t in T];G['samplers']=[dict(minFilter=9987,magFilter=9729)];G['textures']=[dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(3)]
G['materials']=[dict(name='lakier',extras=dict(paint=True,mask=True),pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=1)),normalTexture=dict(index=2,scale=.8),extensions=dict(KHR_materials_clearcoat=dict(clearcoatFactor=1,clearcoatRoughnessFactor=.05)))]+[dict(name=k,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[*v[0],1],metallicFactor=v[1],roughnessFactor=v[2])) for k,v in MAT.items()]
def acc_(x,ct,ty,tg,norm=False):
    i=view(x.tobytes(),target=tg,**(dict(byteStride=x.dtype.itemsize*x.shape[1]) if tg==34962 else {}));a=dict(bufferView=i,componentType=ct,count=len(x) if ty!='SCALAR' else x.size,type=ty);norm and a.update(normalized=True)
    if ty=='VEC3' and ct==5126:a.update(min=x.min(0).tolist(),max=x.max(0).tolist())
    G['accessors'].append(a);return len(G['accessors'])-1
def mesh(name,V,Nr,I,mat,uv=None,**node):
    q8=np.zeros((len(Nr),4),'i1');q8[:,:3]=np.round(Nr*127);i=view(q8.tobytes(),target=34962,byteStride=4);G['accessors'].append(dict(bufferView=i,componentType=5120,count=len(Nr),type='VEC3',normalized=True));na=len(G['accessors'])-1
    at_=dict(POSITION=acc_(V.astype('<f4'),5126,'VEC3',34962),NORMAL=na)
    if uv is not None:at_['TEXCOORD_0']=acc_(uv.astype('<f4'),5126,'VEC2',34962)
    G['meshes'].append(dict(primitives=[dict(attributes=at_,indices=acc_(I.astype('<u2').reshape(-1,1),5123,'SCALAR',34963),material=mat)]));G['nodes'].append(dict(name=name,mesh=len(G['meshes'])-1,**node));G['scenes'][0]['nodes'].append(len(G['nodes'])-1)
mesh('nadwozie',P2,N2,I,0,UV);names=[m['name'] for m in G['materials']]
# przednia tablica
V=np.array([[x,y,fr-.012] for x in(-.26,.26) for y in(.395,.507)]);add('tablica',V,np.array([[0,1,2],[1,3,2]]));V=V*[1.06,1,1]+[0,0,.004];V[:,1]=[.385,.517,.385,.517];add('gloss',V,np.array([[0,1,2],[1,3,2]]))
for m,L_ in parts.items():
    o=0;Vs=[];Is=[]
    for V,q in L_:Vs.append(V);Is.append(q+o);o+=len(V)
    V=np.concatenate(Vs);q=np.concatenate(Is);f=np.cross(V[q[:,1]]-V[q[:,0]],V[q[:,2]]-V[q[:,0]]);Nr=np.zeros_like(V)
    for r in range(3):np.add.at(Nr,q[:,r],f)
    Nr/=np.linalg.norm(Nr,axis=1,keepdims=True)+1e-12;mesh(m,V,Nr,q,names.index(m))
# koła: tylko miejsce i rozmiar, felgę i oponę daje aplikacja
for i,(x,zz) in enumerate(((-.785,-1.4805),(.785,-1.4805),(-.785,1.3409),(.785,1.3409))):
    a=np.linspace(0,2*np.pi,25)[:-1];V=np.array([[s_*.115,.372*np.cos(t),.372*np.sin(t)] for s_ in(-1,1) for t in a]);q=np.array([[r,(r+1)%24,r+24] for r in range(24)]);mesh('kolo%d'%i,V,V/np.linalg.norm(V,axis=1,keepdims=True),q,names.index('guma'),translation=[x,.374,zz])
while len(b)%4:b.append(0)
G['buffers'][0]['byteLength']=len(b);J=json.dumps(G).encode();J+=b' '*(-len(J)%4);open(OUT,'wb').write(struct.pack('<III',0x46546C67,2,28+len(J)+len(b))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(b),0x4E4942)+bytes(b));print(OUT,(len(J)+len(b))//1000,'kB')
