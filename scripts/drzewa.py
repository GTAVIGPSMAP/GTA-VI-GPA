# Drzewa GUGiK (drzewa-KOD.bin z narzedzia/drzewa.html) → kafle dane/drzewa/15/x/y.json
# użycie: drzewa.py KATALOG_WYJŚCIOWY plik.bin [plik.bin ...]
# kafel: {"d": base64}; drzewo = 6 bajtów: x, y w kaflu (uint16), wysokość co 0,2 m, promień korony co 0,1 m (uint8, 0 = nieznany)
import gzip,struct,json,math,sys,os,collections,base64
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from dachy import wgs
Z=15;T=collections.defaultdict(bytearray);n=0;box=[]
for f in sys.argv[2:]:
    d=gzip.open(f).read();assert d[:4]==b'DRZ1';k=struct.unpack_from('<I',d,4)[0];j=json.loads(d[8:8+k]);o=8+k
    if 'box' in j:a,b,c,e=j['box'];P=[wgs(a,b),wgs(c,b),wgs(a,e),wgs(c,e)];box.append([max(P[0][0],P[2][0]),max(P[0][1],P[1][1]),min(P[1][0],P[3][0]),min(P[2][1],P[3][1])])
    for i in range(j['n']):
        x,y,h,r=struct.unpack_from('<IIHH',d,o+i*12);x/=10;y/=10;h/=10;r/=10
        if h<2.5:continue
        if 'box' in j and not(a<=x<=c and b<=y<=e):continue
        lon,lat=wgs(x,y);u=(lon+180)/360*2**Z;v=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**Z
        T[int(u),int(v)]+=struct.pack('<HHBB',int((u%1)*65535),int((v%1)*65535),min(255,round(h*5)),min(255,round(r*10)));n+=1
S=collections.defaultdict(list);size=0
for (X,Y),b in T.items():
    os.makedirs(f'{sys.argv[1]}/{Z}/{X}',exist_ok=True);t=json.dumps({'d':base64.b64encode(bytes(b)).decode()});open(f'{sys.argv[1]}/{Z}/{X}/{Y}.json','w').write(t);S[X].append(Y);size+=len(t)
json.dump({'v':1,'z':Z,'zrodlo':'GUGiK, modele 3D drzew (2023)','pola':[[round(v,6) for v in b] for b in box],'k':{x:sorted(y) for x,y in S.items()}},open(f'{sys.argv[1]}/spis.json','w'),separators=(',',':'))
print('drzew',n,'kafli',len(T),'MB',round(size/1e6,2),'pola',box)
