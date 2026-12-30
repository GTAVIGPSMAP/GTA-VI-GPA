#!/usr/bin/env python3
"""Przerabia dane GUGiK (Geoportal) na małe kafle dla mapy. Tylko biblioteka standardowa Pythona.

  python3 scripts/budynki.py --lod1 2405.zip --bdot 2405_GPKG.zip --wersja 2026-12 --out data/budynki

--lod1  model 3D budynków LoD1 powiatu (CityGML: .zip, .gml albo folder): obrys i wysokość z lidaru
--bdot  BDOT10k powiatu (GeoPackage: .zip albo .gpkg), opcjonalnie: rodzaj budynku i liczba kondygnacji
Kolejny powiat z tą samą --wersja dokłada się do istniejących kafli.
"""
import argparse,glob,json,math,os,re,shutil,sqlite3,struct,sys,tempfile,zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict
Z=15
KINDS=['','house','apartments','retail','industrial','garage','church','hospital','school','office','farm','public']

# ---------- PL-1992 (EPSG:2180) -> WGS84 ----------
A=6378137.0;F=1/298.257222101;K0=.9993;E2=F*(2-F);N=F/(2-F)
_A1=A/(1+N)*(1+N**2/4+N**4/64)
_B=[N/2-2*N**2/3+37*N**3/96,N**2/48+N**3/15,17*N**3/480]
_AL=[N/2-2*N**2/3+5*N**3/16,13*N**2/48-3*N**3/5,61*N**3/240]
_E=math.sqrt(E2)
def to_wgs(east,north):
    xi=(north+5300000)/(K0*_A1);eta=(east-500000)/(K0*_A1)
    x=xi-sum(b*math.sin(2*j*xi)*math.cosh(2*j*eta) for j,b in enumerate(_B,1))
    e=eta-sum(b*math.cos(2*j*xi)*math.sinh(2*j*eta) for j,b in enumerate(_B,1))
    tc=math.sin(x)/math.hypot(math.sinh(e),math.cos(x));t=tc
    for _ in range(6):
        s=math.sinh(_E*math.atanh(_E*t/math.sqrt(1+t*t)))
        ti=t*math.sqrt(1+s*s)-s*math.sqrt(1+t*t)
        t+=(tc-ti)/math.sqrt(1+ti*ti)*(1+(1-E2)*t*t)/((1-E2)*math.sqrt(1+t*t))
    return 19+math.degrees(math.atan2(math.sinh(e),math.cos(x))),math.degrees(math.atan(t))
def to_1992(lon,lat):
    p=math.radians(lat);l=math.radians(lon-19)
    t=math.sinh(math.atanh(math.sin(p))-_E*math.atanh(_E*math.sin(p)))
    x=math.atan2(t,math.cos(l));e=math.atanh(math.sin(l)/math.sqrt(1+t*t))
    return (500000+K0*_A1*(e+sum(a*math.cos(2*j*x)*math.sinh(2*j*e) for j,a in enumerate(_AL,1))),
            -5300000+K0*_A1*(x+sum(a*math.sin(2*j*x)*math.cosh(2*j*e) for j,a in enumerate(_AL,1))))

# ---------- geometria ----------
def area(r):return sum(r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1] for i in range(len(r)))/2
def centre(r):return sum(p[0] for p in r)/len(r),sum(p[1] for p in r)/len(r)
def simplify(r,tol=.25):
    """Usuwa zdublowane i współliniowe punkty (metry)."""
    r=[p for i,p in enumerate(r) if math.dist(p,r[i-1])>.05]
    go=True
    while go and len(r)>4:
        go=False
        for i in range(len(r)):
            a,b,c=r[i-1],r[i],r[(i+1)%len(r)];l=math.dist(a,c)
            if l and abs((c[0]-a[0])*(a[1]-b[1])-(a[0]-b[0])*(c[1]-a[1]))/l<tol:
                del r[i];go=True;break
    return r

# ---------- odczyt ----------
def unpack(path,ext,tmp):
    """Pliki o danym rozszerzeniu z pliku, folderu albo archiwum (także zip w zipie)."""
    if os.path.isdir(path):
        out=[]
        for f in sorted(glob.glob(os.path.join(path,'**','*'),recursive=True)):
            if os.path.isfile(f) and f.lower().endswith((ext,'.zip')):out+=unpack(f,ext,tmp)
        return out
    if path.lower().endswith(ext):return [path]
    if not zipfile.is_zipfile(path):sys.exit(f'{path}: to nie jest {ext} ani archiwum zip')
    d=tempfile.mkdtemp(dir=tmp)
    with zipfile.ZipFile(path) as z:
        for n in z.namelist():
            if n.lower().endswith((ext,'.zip')):z.extract(n,d)
    return unpack(d,ext,tmp)
local=lambda t:t.rsplit('}',1)[-1]
def read_lod1(path):
    """(id, obrys [(E,N)...], wysokość) dla każdego budynku CityGML LoD1."""
    for _,b in ET.iterparse(path):
        if local(b.tag)!='Building':continue
        polys=[];northing_first=None;ident=next((v for k,v in b.attrib.items() if local(k)=='id'),'')
        for a in b.iter():
            if local(a.tag)=='stringAttribute' and a.get('name')=='buildingId':ident=''.join(a.itertext()).strip() or ident
            srs=a.get('srsName')
            if srs and northing_first is None:northing_first=bool(re.search(r'urn:|/def/crs/',srs))
            if local(a.tag)!='LinearRing':continue
            v=[float(x) for c in a if local(c.tag) in('posList','pos') for x in (c.text or '').split()]
            polys.append([tuple(v[i:i+3]) for i in range(0,len(v)-2,3)])
        yield_=None
        if polys:
            zs=[p[2] for r in polys for p in r];lo,hi=min(zs),max(zs)
            # podstawa: pozioma ściana na najniższym poziomie, największa
            base=[r[:-1] if r[0]==r[-1] else r for r in polys if r and max(p[2] for p in r)-min(p[2] for p in r)<.05 and abs(r[0][2]-lo)<.05]
            if base:
                r=max(base,key=lambda q:abs(area(q)));yield_=(ident,[(p[0],p[1]) for p in r],hi-lo,northing_first)
        b.clear()
        if yield_:yield yield_
def wkb_rings(blob):
    """Zewnętrzne obrysy z geometrii GeoPackage."""
    flags=blob[3];at=8+{0:0,1:32,2:48,3:48,4:64}[(flags>>1)&7]
    def geom(o):
        e='<' if blob[o] else '>';t,=struct.unpack_from(e+'I',blob,o+1);o+=5
        dims=2+(bool(t&0x80000000) or t%10000//1000 in(1,3))+(bool(t&0x40000000) or t%10000//1000 in(2,3));t=(t&0xffff)%1000
        n,=struct.unpack_from(e+'I',blob,o);o+=4;out=[]
        if t in(3,10):
            for i in range(n):
                if t==10:sub,o=geom(o);ring=sub[0] if sub else []
                else:
                    m,=struct.unpack_from(e+'I',blob,o);o+=4;v=struct.unpack_from(f'{e}{m*dims}d',blob,o);o+=8*m*dims
                    ring=[(v[k],v[k+1]) for k in range(0,len(v),dims)]
                if i==0:out.append(ring)
        elif t==2:
            v=struct.unpack_from(f'{e}{n*dims}d',blob,o);o+=8*n*dims;out.append([(v[k],v[k+1]) for k in range(0,len(v),dims)])
        elif t in(6,12):
            for _ in range(n):sub,o=geom(o);out+=sub
        else:raise ValueError(f'nieobsługiwany typ geometrii {t}')
        return out,o
    return geom(at)[0]
def kind_of(text):
    t=(text or '').lower()
    for rx,k in [('jednorodzin|dom letnisk|rekreacj',1),('wielo|o dwóch mieszkaniach|zbiorow.*zamieszk|mieszkaln',2),('garaż|garaz|podręczn|podreczn',5),('sakraln|kult|kośc|kosc|kaplic|cerkiew',6),('szpital|medyczn|zdrow',7),('szkoł|szkol|oświat|edukac|przedszk|nauk|badawcz',8),('handl|usług|uslug|sklep|gastronom|stacj',3),('przemysł|przemysl|magazyn|produkc|zbiornik|silos|elektr',4),('biur',9),('gospodarcz|gospodarstw|rolnic|inwentarsk',10),('kultur|sport|muze|bibliot|publiczn|hotel|transport|łączn',11)]:
        if re.search(rx,t):return KINDS[k]
    return ''
def read_bdot(path):
    db=sqlite3.connect(f'file:{path}?mode=ro',uri=True);q=lambda n:'"'+n.replace('"','""')+'"'
    for table,geom in db.execute('select table_name,column_name from gpkg_geometry_columns').fetchall():
        if 'BUBD_A' not in table.upper() and 'BUBD_A' not in os.path.basename(path).upper():continue
        cols=[c[1] for c in db.execute(f'pragma table_info({q(table)})')]
        find=lambda rx:next((c for c in cols if re.search(rx,c,re.I)),None)
        ident,levels=find(r'^(lokalnyId|idIIP.*lokaln)|lokaln'),find('kondygn')
        funcs=[c for c in cols if re.search('funkcj',c,re.I)]
        print(f'  BDOT {table}: id={ident} kondygnacje={levels} funkcja={funcs}',file=sys.stderr)
        pick=[geom,ident,levels]+funcs
        for row in db.execute('select '+','.join(q(c) if c else 'null' for c in pick)+f' from {q(table)}'):
            if not row[0]:continue
            kind=next((k for k in (kind_of(str(f)) for f in reversed(row[3:]) if f) if k),'')
            try:n=int(float(row[2] or 0))
            except ValueError:n=0
            for r in wkb_rings(row[0]):yield str(row[1] or ''),r[:-1],n,kind

# ---------- kafle ----------
def tile(lon,lat):
    n=2**Z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def corner(x,y):
    n=2**Z;return round(x/n*360-180,6),round(math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n)))),6)
def encode(b,o):
    c=[];px=py=0
    for lon,lat in b['ring']:
        x,y=round((lon-o[0])*1e6),round((lat-o[1])*1e6);c+=[x-px,y-py];px,py=x,y
    c+=[c[0]-px,c[1]-py] # domknięcie
    return [b['id'],round(b['h']*10),b['levels'],KINDS.index(b['kind']),b['measured'],c]
def in_poland(lon,lat):return 14<lon<24.3 and 48.9<lat<55
def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--lod1');p.add_argument('--bdot');p.add_argument('--wersja',required=True);p.add_argument('--out',default='data/budynki')
    p.add_argument('--srodek',help='lon,lat środka powiatu, np. 18.67,50.22: pilnuje kolejności osi')
    a=p.parse_args()
    if not(a.lod1 or a.bdot):p.error('podaj --lod1 i/lub --bdot')
    if not re.fullmatch(r'[\w.-]+',a.wersja):p.error('--wersja: tylko litery, cyfry, kropka, myślnik')
    near=tuple(map(float,a.srodek.split(','))) if a.srodek else None
    tmp=tempfile.mkdtemp();info={};items=[]
    try:
        if a.bdot:
            for f in unpack(a.bdot,'.gpkg',tmp):
                for ident,ring,n,kind in read_bdot(f):info[ident or f'b{len(info)}']=(ring,n,kind)
        done=set()
        if a.lod1:
            for f in unpack(a.lod1,'.gml',tmp):
                rows=list(read_lod1(f))
                if not rows:continue
                swap=bool(rows[0][3])
                if near: # która kolejność osi trafia bliżej powiatu
                    c=centre(rows[0][1]);d=[math.dist(to_wgs(*q),near) for q in(c,c[::-1])];swap=d[1]<d[0]
                for ident,ring,h,_ in rows:
                    if ident in done:continue
                    done.add(ident);extra=info.get(ident)
                    items.append((ident,[q[::-1] for q in ring] if swap else ring,h,extra[1] if extra else 0,extra[2] if extra else '',1))
        # budynki, których nie ma w LoD1: wysokość z kondygnacji
        for ident,(ring,n,kind) in info.items():
            if ident not in done:items.append((ident,ring,n*3.0,n,kind,0))
    finally:shutil.rmtree(tmp,ignore_errors=True)
    tiles=defaultdict(list);skipped=0
    for i,(ident,ring,h,n,kind,measured) in enumerate(items):
        ring=simplify(ring)
        if len(ring)<3 or abs(area(ring))<8 or measured and not 1.8<h<260:skipped+=1;continue
        ll=[to_wgs(*q) for q in ring]
        if not in_poland(*centre(ll)):skipped+=1;continue
        # początek numeru: końcówka bywa wspólna dla tysięcy budynków z jednej bazy
        b=dict(id=re.sub(r'\W','',ident)[:20] or str(i),ring=ll,h=h,levels=min(n,99),kind=kind,measured=measured)
        # budynek na granicy trafia do kafla ze środkiem obrysu
        tiles[tile(*centre(ll))].append(b)
    if not tiles:sys.exit('Nie powstał żaden kafel. Sprawdź plik i --srodek (kolejność osi).')
    size=0
    for (x,y),bs in tiles.items():
        path=f'{a.out}/{a.wersja}/{x}/{y}.json';o=corner(x,y);new=[encode(b,o) for b in bs]
        if os.path.exists(path): # sąsiedni powiat na tym samym kaflu
            ids={b[0] for b in new};new+=[b for b in json.load(open(path))['b'] if b[0] not in ids]
        os.makedirs(os.path.dirname(path),exist_ok=True)
        with open(path,'w') as f:json.dump({'v':1,'o':o,'b':new},f,separators=(',',':'))
        size+=os.path.getsize(path)
    kafle=defaultdict(list)
    for f in glob.glob(f'{a.out}/{a.wersja}/*/*.json'):
        x,y=f.replace(os.sep,'/')[:-5].split('/')[-2:];kafle[x].append(int(y))
    with open(f'{a.out}/manifest.json','w') as f:json.dump({'v':1,'wersja':a.wersja,'zrodlo':'GUGiK, geoportal.gov.pl','kafle':{k:sorted(v) for k,v in sorted(kafle.items())}},f,separators=(',',':'))
    print(f'{sum(map(len,tiles.values()))} budynków, {len(tiles)} kafli, {size/1e6:.1f} MB, pominięto {skipped}')
if __name__=='__main__':main()
