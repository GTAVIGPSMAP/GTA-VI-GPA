# Szerokość i nawierzchnia jezdni z BDOT10k (klasa OT_SKJZ_L, GUGiK) dopasowane do dróg OSM → kafle dane/szerokosci/12/x/y.json
# Kafel: {"id drogi OSM": szerokość w dm * 10 + nawierzchnia}; nawierzchnia: 0 nieznana, 1 asfalt, 2 kostka betonowa, 3 kostka kamienna i bruk, 4 beton, 5 płyty, 6 żwir i tłuczeń
# użycie: szerokosci.py KATALOG_OSM KATALOG_WYJŚCIOWY plik.bin [plik.bin ...]; Polska liczy się pasami, żeby zmieścić się w 7 GB pamięci
#   plik.bin (gzip): „SZE1”, długość JSON, JSON {mats}, liczby zmiennej długości: szerokość [dm], materiał, poziom, liczba punktów, różnice E i N [dm] w PUWG 1992
import sys,os,json,math,struct,gzip,glob,collections
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from dachy import wgs
LAT=50.2;KX=math.cos(math.radians(LAT))*111320;KY=111200;CELL=40
SKIP={'footway','path','cycleway','steps','pedestrian','bridleway','corridor','construction','proposed','platform','motorway','raceway','elevator'}
def surface(m):
    m=m.lower()
    return 1 if 'bitum' in m else 2 if 'prefabryk' in m else 3 if 'kamienna' in m or 'bruk' in m or 'klinkier' in m else 4 if m=='beton' else 5 if 'płyty' in m else 6 if 'żwir' in m or 'tłucze' in m else 0
def read(path): # plik może być zlepkiem paczek gzip, po jednej na powiat; „unit” to jednostka współrzędnych w metrach
    import zlib
    raw=open(path,'rb').read()
    while raw:
        z=zlib.decompressobj(31);d=z.decompress(raw);raw=z.unused_data;yield from one(d)
def one(d):
    assert d[:4]==b'SZE1';n=struct.unpack_from('<I',d,4)[0];j=json.loads(d[8:8+n]);o=8+n;end=len(d);unit=j.get('unit',.1)
    def g():
        nonlocal o;v=s=0
        while True:
            c=d[o];o+=1;v|=(c&127)<<s;s+=7
            if c<128:return -(v+1)//2 if v&1 else v//2
    A=B=0
    while o<end:
        w=g()
        if not w:A+=g();B+=g();continue # koniec powiatu w starszym pliku: powrót do zera
        m,l,k=g(),g(),g();P=[]
        for _ in range(k):A+=g();B+=g();P.append((A*unit,B*unit))
        yield w,surface(j['mats'][m]),l,P
def xy(lon,lat):return lon*KX,lat*KY
STEP=1/2**14*360*48 # szerokość pasa mapy liczonego naraz: 48 kolumn kafli z14
def split(job): # paczki GUGiK → pliki tymczasowe, po jednym na pas
    path,tmp=job;F={};n=0
    for w,m,l,P in read(path):
        n+=1;Q=[wgs(*p) for p in P];a,b=min(q[0] for q in Q),max(q[0] for q in Q)
        for k in range(int((a-.01)/STEP),int((b+.01)/STEP)+1):
            if k not in F:F[k]=open(f'{tmp}/{k}-{os.path.basename(path)}','wb')
            F[k].write(struct.pack('<hbbH',w,m,l,len(Q))+struct.pack('<%dd'%(2*len(Q)),*[v for q in Q for v in q]))
    for f in F.values():f.close()
    return n
def index(files):
    G=collections.defaultdict(list)
    for path in files:
        d=open(path,'rb').read();o=0
        while o<len(d):
            w,m,l,k=struct.unpack_from('<hbbH',d,o);o+=6;v=struct.unpack_from('<%dd'%(2*k),d,o);o+=16*k;Q=[xy(v[i],v[i+1]) for i in range(0,2*k,2)]
            for a,b in zip(Q,Q[1:]):
                L=math.hypot(b[0]-a[0],b[1]-a[1])
                if L<.05:continue
                s=(a[0],a[1],(b[0]-a[0])/L,(b[1]-a[1])/L,L,w,m,l)
                for c in {(int((a[0]+(b[0]-a[0])*t/k2)//CELL),int((a[1]+(b[1]-a[1])*t/k2)//CELL)) for k2 in (max(1,int(L/12)),) for t in range(k2+1)}:G[c].append(s)
    return G
def match(G,geo,level=0):
    """Środkowa szerokość wzdłuż drogi; None, gdy za mało drogi ma odpowiednik."""
    Q=[xy(*p) for p in geo];S=[];n=0
    for a,b in zip(Q,Q[1:]):
        L=math.hypot(b[0]-a[0],b[1]-a[1])
        if L<.3:continue
        u=((b[0]-a[0])/L,(b[1]-a[1])/L);k=max(1,round(L/8))
        for i in range(k):
            t=(i+.5)/k*L;p=(a[0]+u[0]*t,a[1]+u[1]*t);n+=1;best=None;cx,cy=int(p[0]//CELL),int(p[1]//CELL)
            for x in (cx-1,cx,cx+1):
                for y in (cy-1,cy,cy+1):
                    for s in G.get((x,y),()):
                        if abs(s[2]*u[0]+s[3]*u[1])<.92 or (level>0)!=(s[7]>0) and s[7]!=0:continue
                        dx,dy=p[0]-s[0],p[1]-s[1];v=min(s[4],max(0,dx*s[2]+dy*s[3]));d=math.hypot(dx-s[2]*v,dy-s[3]*v)
                        if d<min(5,1.5+s[5]/20) and (best is None or d<best[0]):best=(d,s[5],s[6])
            if best:S.append(best[1:])
    if not n or len(S)<n*.6:return None
    W=sorted(s[0] for s in S);w=W[len(W)//2]
    if sum(abs(x-w)<=max(8,w*.2) for x in W)<len(W)*.6:return None # szerokość skacze: lepiej nic nie mówić
    return w,collections.Counter(s[1] for s in S).most_common(1)[0][0]
def tile(lon,lat,z=12):
    n=2**z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def work(f):
    R=[]
    for e in json.load(open(f))['e']:
        t=e[2];h=t.get('highway')
        if e[0]!='w' or not h or h in SKIP or t.get('area')=='yes' or t.get('tunnel'):continue
        near=any((int(x//CELL),int(y//CELL)) in G for x,y in (xy(*p) for p in e[3]));r=match(G,e[3],1 if t.get('bridge') else 0) if near else None;diff=None
        if r and 'width' in t:
            try:diff=round(abs(r[0]-float(t['width'])*10))
            except ValueError:pass
        R.append((e[1],h,near,r,diff,{tile(*p) for p in e[3]}))
    return R
if __name__=='__main__':
    import multiprocessing as mp,tempfile,gc
    osm,out,*src=sys.argv[1:];tmp=tempfile.mkdtemp();mp=mp.get_context('fork')
    with mp.Pool() as pool:print('odcinki BDOT10k',sum(pool.imap_unordered(split,[(f,tmp) for f in src])),flush=True)
    T=collections.defaultdict(dict);C=collections.Counter();D=collections.defaultdict(list);seen=set();X=sorted(int(x) for x in os.listdir(osm+'/okolica/14'))
    for k in sorted({int((x/2**14*360-180)/STEP) for x in X}):
        G=index(glob.glob(f'{tmp}/{k}-*'));L=[f for x in X if int((x/2**14*360-180)/STEP)==k for f in glob.glob(f'{osm}/okolica/14/{x}/*.json')]
        with mp.Pool() as pool:
            for part in pool.imap_unordered(work,L,chunksize=8):
                for i,h,near,r,diff,tiles in part:
                    if i not in seen:
                        seen.add(i)
                        if near:C[h,'razem']+=1;C[h,'dopasowane']+=bool(r)
                        if r:D[h].append(r[0])
                        if diff is not None:D['różnica do OSM [dm]'].append(diff)
                    if r:
                        for t in tiles:T[t][i]=r[0]*10+r[1]
        print('pas',k,'kafle',len(L),'drogi',len(seen),flush=True);G=None;gc.collect()
    K=collections.defaultdict(list);B=0
    for (x,y),v in T.items():
        p=f'{out}/12/{x}';os.makedirs(p,exist_ok=True);s=json.dumps(v,separators=(',',':'));open(f'{p}/{y}.json','w').write(s);K[x].append(y);B+=len(s)
    json.dump({'z':12,'k':{x:sorted(y) for x,y in sorted(K.items())}},open(out+'/spis.json','w'),separators=(',',':'))
    for h in sorted({k[0] for k in C}):
        a,b=C[h,'razem'],C[h,'dopasowane'];d=sorted(D[h]);print(f'{h:16}{a:8}{b:8} {100*b//max(1,a)}%  środkowa {d[len(d)//2]/10 if d else 0} m')
    d=sorted(D['różnica do OSM [dm]']);print('zgodność z width z OSM: dróg',len(d),'środkowa różnica',d[len(d)//2]/10 if d else '-','m; kafle',len(T),B//1000,'KB')
