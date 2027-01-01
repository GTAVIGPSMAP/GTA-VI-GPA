# Dachy GUGiK LoD2 (dachy-KOD.bin z narzedzia/dachy.html) → kafle dane/dachy/14/x/y.json
# użycie: dachy.py KATALOG_WYJŚCIOWY plik.bin [plik.bin ...]
import gzip,struct,json,math,sys,os,collections
def wgs(E,N): # PUWG 1992 (EPSG:2180) → WGS84, szereg Krügera
    a=6378137.0;f=1/298.257222101;n=f/(2-f);A=a/(1+n)*(1+n*n/4+n**4/64);x=(N+5300000)/.9993;y=(E-500000)/.9993
    xi=x/A;et=y/A;b=(n/2-2/3*n*n+37/96*n**3,n*n/48+n**3/15,17/480*n**3);X=xi-sum(c*math.sin(2*(k+1)*xi)*math.cosh(2*(k+1)*et) for k,c in enumerate(b));Y=et-sum(c*math.cos(2*(k+1)*xi)*math.sinh(2*(k+1)*et) for k,c in enumerate(b))
    c=math.asin(math.sin(X)/math.cosh(Y));d=(2*n-2/3*n*n-2*n**3,7/3*n*n-8/5*n**3,56/15*n**3);la=c+sum(v*math.sin(2*(k+1)*c) for k,v in enumerate(d))
    return 19+math.degrees(math.atan2(math.sinh(Y),math.cos(X))),math.degrees(la)
def read(p):
    d=gzip.open(p).read();assert d[:4]==b'DAC1';n=struct.unpack_from('<I',d,4)[0];j=json.loads(d[8:8+n]);o=8+n
    for _ in range(j['n']):
        a,b,g,k=struct.unpack_from('<iiiH',d,o);o+=14;R=[]
        for _ in range(k):
            m=struct.unpack_from('<H',d,o)[0];o+=2;q=struct.unpack_from('<%dh'%(3*m),d,o);o+=6*m;R.append([q[i:i+3] for i in range(0,3*m,3)])
        yield a/100,b/100,R
def simple(P): # usuwa punkty powtórzone i leżące na prostej (w 3D, do 4 cm)
    P=[p for i,p in enumerate(P) if max(abs(p[c]-P[i-1][c]) for c in range(3))>3];ch=True
    while ch and len(P)>3:
        ch=False
        for i in range(len(P)):
            a,b,c=P[i-1],P[i],P[(i+1)%len(P)];u=[c[k]-a[k] for k in range(3)];v=[b[k]-a[k] for k in range(3)];l=sum(x*x for x in u)
            if not l:del P[i];ch=True;break
            t=sum(x*y for x,y in zip(u,v))/l
            if 0<t<1 and math.dist(v,[x*t for x in u])<4:del P[i];ch=True;break
    return P
if __name__=='__main__':
    out=sys.argv[1];T=collections.defaultdict(list);n=0
    for f in sys.argv[2:]:
        for E,N,R in read(f):
            lon,lat=wgs(E,N);(lo2,la2)=wgs(E,N+100);turn=math.atan2((lo2-lon)*math.cos(math.radians(lat)),la2-lat);c,s=math.cos(turn),math.sin(turn) # północ siatki ≠ północ
            Q=[]
            for P in R:
                P=simple(P)
                if len(P)<3:continue
                Q.append([v for x,y,z in P for v in (round((x*c+y*s)/10),round((-x*s+y*c)/10),round(z/10))]) # dm: na wschód, na północ, w górę
            if not Q:continue
            k=2**14;X=int((lon+180)/360*k);Y=int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*k);T[X,Y].append([round(lon*1e6),round(lat*1e6),Q]);n+=1
    S=collections.defaultdict(list);size=0
    for (X,Y),L in T.items():
        os.makedirs(f'{out}/14/{X}',exist_ok=True);t=json.dumps({'d':L},separators=(',',':'));open(f'{out}/14/{X}/{Y}.json','w').write(t);S[X].append(Y);size+=len(t)
    json.dump({'v':1,'z':14,'zrodlo':'GUGiK, modele 3D budynków LoD2 (2017), CC BY 4.0','k':{x:sorted(y) for x,y in S.items()}},open(f'{out}/spis.json','w'),separators=(',',':'))
    print('budynków',n,'kafli',len(T),'MB',round(size/1e6,2),'największy',max(map(len,T.values())))
