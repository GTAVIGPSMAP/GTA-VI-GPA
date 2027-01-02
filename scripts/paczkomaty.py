#!/usr/bin/env python3
"""Automaty paczkowe z OpenStreetMap (ODbL) → kafle 12/x/y.json i spis po numerach n/ABC.json.

  python3 scripts/paczkomaty.py plik.osm.pbf --out /tmp/p      (kolejne województwa dopisują się)
  python3 scripts/paczkomaty.py --spis --out /tmp/p            (na końcu: spisy i podsumowanie)

Wiersz: ["paczkomat", lon, lat, {sieć, numer, adres, przy, godziny, ...}, kierunek?]
Adres: z tagów automatu, a gdy ich brak, najbliższy numer domu do 90 m. „przy”: sklep albo stacja z nazwą do 40 m.
"""
import argparse,json,os,re,math,collections,glob
SIEC=[('inpost',r'inpost|paczkomat|appkomat'),('allegro',r'allegro|one ?box'),('dhl',r'\bdhl'),('dpd',r'\bdpd'),('orlen',r'orlen|ruch'),('pocztex',r'pocztex|poczta polska|envelo'),('gls',r'\bgls'),('ups',r'\bups\b'),('fedex',r'fedex'),('aliexpress',r'aliexpress|cainiao')]
def siec(t):
    for k in('brand','network','operator','name','description'): # marka jest pewniejsza niż nazwa
        v=(t.get(k) or '').lower()
        if v:
            for s,r in SIEC:
                if re.search(r,v):return s
    return 'inna'
def automat(t):
    if t.get('disused')=='yes' or t.get('access')=='no':return False
    return t.get('amenity')=='parcel_locker' or t.get('amenity')=='vending_machine' and re.search(r'parcel_(pickup|mail_in)|parcel',t.get('vending',''))
def numer(t,s):
    r=(t.get('ref') or t.get('ref:inpost') or '').strip().upper()
    if not r:
        m=re.search(r'\b([A-Z]{3}\d{1,4}[A-Z]{0,4})\b',(t.get('name') or '').upper())
        if m and s=='inpost':r=m.group(1)
    return r if re.fullmatch(r'[A-Z0-9][A-Z0-9 ./_-]{1,23}',r) else ''
def kafel(lon,lat,z=12):
    n=2**z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def opis(t):
    k=siec(t);o={'s':k};r=numer(t,k)
    if r:o['n']=r
    if k=='inna' and (t.get('brand') or t.get('operator') or t.get('name')):o['f']=(t.get('brand') or t.get('operator') or t.get('name'))[:40]
    return o
def main(pbf,out,nazwa='paczkomat',rodzaje=('parcel_locker','vending_machine'),automat=automat,opis=opis):
    import osmium
    L={};G=collections.defaultdict(list);S=.0015;C=lambda x,y:(int(x/S),int(y/S))
    def dist(a,b):return math.hypot((a[0]-b[0])*math.cos(math.radians(a[1]))*111320,(a[1]-b[1])*110574)
    def srodek(w):
        P=[(q.lon,q.lat) for q in w.nodes if q.location.valid()]
        if not P:return None,P
        Q=P[:-1] if len(P)>2 and P[0]==P[-1] else P;return (sum(p[0] for p in Q)/len(Q),sum(p[1] for p in Q)/len(Q)),P
    class A(osmium.SimpleHandler):
        def add(s,i,p,t,P=None):
            o=opis(t)
            if t.get('opening_hours'):o['g']=t['opening_hours'][:60]
            if t.get('indoor')=='yes' or t.get('location')=='indoor':o['w']=1
            if t.get('colour'):o['k']=t['colour'][:20]
            if t.get('addr:street') or t.get('addr:place'):o['a']=((t.get('addr:street') or t['addr:place'])+' '+(t.get('addr:housenumber') or '')).strip()
            if t.get('addr:city'):o['m']=t['addr:city']
            d=None
            if P and len(P)>3: # bryła z mapy: długość i kierunek dłuższego boku
                c=math.cos(math.radians(p[1]))*111320;e=max(zip(P,P[1:]),key=lambda q:dist(*q));l=dist(*e)
                if l<16:o['l']=round(l,1);d=round(math.degrees(math.atan2((e[1][0]-e[0][0])*c,(e[1][1]-e[0][1])*110574))%180)
            elif re.fullmatch(r'\d{1,3}(\.\d+)?',t.get('direction','')):o['z']=round(float(t['direction']))%360 # w tę stronę patrzą drzwiczki
            if d is not None:o['o']=d
            L[i]=[p,o,[1e9,None],[1e9,None]]
        def node(s,n):
            if n.tags and n.tags.get('amenity') in rodzaje:
                t=dict(n.tags)
                if automat(t):s.add('n%d'%n.id,(n.location.lon,n.location.lat),t)
        def way(s,w):
            if w.tags.get('amenity') in rodzaje:
                t=dict(w.tags)
                if automat(t):
                    p,P=srodek(w)
                    if p:s.add('w%d'%w.id,p,t,P)
        def area(s,a): # obszar złożony (relacja): zwykłe drogi obsługuje już way()
            if a.from_way() or a.tags.get('amenity') not in rodzaje:return
            t=dict(a.tags)
            if not automat(t):return
            P=[(q.lon,q.lat) for r in a.outer_rings() for q in r]
            if P:Q=P[:-1] or P;s.add('r%d'%a.orig_id(),(sum(p[0] for p in Q)/len(Q),sum(p[1] for p in Q)/len(Q)),t)
    A().apply_file(pbf,locations=True,idx='flex_mem')
    for i,(p,*_) in L.items():G[C(*p)].append(i)
    class B(osmium.SimpleHandler):
        def look(s,p,t):
            x,y=C(*p);near=[i for a in(-1,0,1) for b in(-1,0,1) for i in G.get((x+a,y+b),())]
            if not near:return
            ulica=t.get('addr:street') or t.get('addr:place');nr=t.get('addr:housenumber')
            nazwa=(t.get('brand') or t.get('name')) if t.get('shop') or t.get('amenity') in('fuel','pharmacy','post_office','place_of_worship','school','restaurant','fast_food') or t.get('leisure')=='fitness_centre' else None
            for i in near:
                q=L[i];d=dist(q[0],p)
                if nr and ulica and d<90 and d<q[2][0]:q[2]=[d,(ulica+' '+nr,t.get('addr:city') or t.get('addr:place'))]
                if nazwa and d<45 and d<q[3][0]:q[3]=[d,nazwa[:40]]
        def node(s,n):
            if n.tags and ('addr:housenumber' in n.tags or 'shop' in n.tags or 'amenity' in n.tags):s.look((n.location.lon,n.location.lat),n.tags)
        def way(s,w):
            if w.tags and ('addr:housenumber' in w.tags or 'shop' in w.tags or 'amenity' in w.tags):
                P=[q.location for q in w.nodes if q.location.valid()]
                if P and any((int(q.lon/S)+a,int(q.lat/S)+b) in G for q in P[:1] for a in(-1,0,1) for b in(-1,0,1)):
                    p,_=srodek(w);s.look(p,w.tags)
    B().apply_file(pbf,locations=True,idx='flex_mem')
    T=collections.defaultdict(dict)
    for i,(p,o,a,sh) in L.items():
        if a[1]:
            o.setdefault('a',a[1][0])
            if a[1][1]:o.setdefault('m',a[1][1])
        if sh[1]:o['p']=sh[1]
        T[kafel(*p)][i]=[nazwa,round(p[0],6),round(p[1],6),o]
    for (x,y),M in T.items():
        d=f'{out}/tmp/{x}';os.makedirs(d,exist_ok=True);f=f'{d}/{y}.json';old=json.load(open(f)) if os.path.exists(f) else {}
        for i,r in M.items(): # na granicy województw zostaje pełniejszy opis
            if i not in old or len(r[3])>len(old[i][3]):old[i]=r
        json.dump(old,open(f,'w'),ensure_ascii=False)
    print(os.path.basename(pbf),len(L),flush=True)
def spis(out):
    K={};N=collections.defaultdict(list);C=collections.Counter();R=collections.Counter();A=0
    for f in glob.glob(f'{out}/tmp/*/*.json'):
        x,y=f[:-5].split('/')[-2:];rows=[];seen=[]
        for i,r in sorted(json.load(open(f)).items()):
            # ten sam automat narysowany dwa razy (punkt i bryła)
            if any(s[3]['s']==r[3]['s'] and math.hypot((s[1]-r[1])*69000,(s[2]-r[2])*110574)<6 and (s[3].get('n')==r[3].get('n') or not s[3].get('n') or not r[3].get('n')) for s in rows):continue
            rows.append(r);C[r[3]['s']]+=1;A+='a' in r[3]
            if r[3].get('n'):R[r[3]['s']]+=1;N[re.sub(r'[^A-Z0-9]','',r[3]['n'])[:3]].append(r)
        os.makedirs(f'{out}/12/{x}',exist_ok=True);json.dump(rows,open(f'{out}/12/{x}/{y}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'));K.setdefault(x,[]).append(int(y))
    os.makedirs(f'{out}/n',exist_ok=True)
    for k,v in N.items():json.dump(v,open(f'{out}/n/{k}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    json.dump({'z':12,'k':{x:sorted(v) for x,v in K.items()},'n':sorted(N),'ile':dict(C),'dzien':__import__('datetime').date.today().isoformat()},open(f'{out}/spis.json','w'),separators=(',',':'))
    print('RAZEM',sum(C.values()),dict(C),'z numerem',dict(R),'z adresem',A)
if __name__=='__main__':
    P=argparse.ArgumentParser();P.add_argument('pbf',nargs='?');P.add_argument('--out',required=True);P.add_argument('--spis',action='store_true');a=P.parse_args();spis(a.out) if a.spis else main(a.pbf,a.out)
