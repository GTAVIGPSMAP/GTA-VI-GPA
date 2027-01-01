#!/usr/bin/env python3
"""Pomniki, fontanny, place zabaw, ławki i podobne obiekty z OpenStreetMap → kafle detale/14/x/y.json.

  python3 scripts/detale.py plik.osm.pbf --out /tmp/detale     (kolejne pliki dopisują się do tych samych kafli)

Kafel: [[rodzaj, lon, lat, tagi, obrys?]...]; obrys [[lon,lat]...] tylko dla obiektów, które go mają.
"""
import argparse,json,os,re,math,collections
import osmium
KEEP=re.compile(r'^(maxspeed|height|width|length|material|name|memorial|memorial:type|artwork_type|artwork_subject|direction|backrest|playground|surface|sport|religion|denomination|colour|natural|water|subject:\w+|seats|building|fountain|man_made|historic|shape|start_date)$')
def kind(t,node):
    h,a,l,m,o=t.get('historic'),t.get('amenity'),t.get('leisure'),t.get('man_made'),t.get('tourism')
    if t.get('location')in('underground','indoor') or t.get('indoor')=='yes' or 'building' in t and t['building']!='no' and h not in('monument','memorial'):return None
    if node and t.get('highway')=='speed_camera':return 'fotoradar'
    if a=='fountain':return 'fontanna'
    if l=='playground':return 'plac'
    if t.get('playground') and node:return 'zabawka'
    if h in('wayside_cross',) or m=='cross':return 'krzyz'
    if h=='wayside_shrine':return 'kapliczka'
    if h in('memorial','monument'):return None if re.search(r'plaque|stolperstein|blue_plaque|graveyard|tree|street_sign',t.get('memorial',t.get('memorial:type',''))) else 'pomnik'
    if o=='artwork':return None if re.search(r'mural|graffiti|painting|mosaic|azulejo|street_art',t.get('artwork_type','')) else 'pomnik'
    if h in('tank','aircraft','locomotive','cannon'):return h
    if node and a=='bench':return 'lawka'
    if node and a=='waste_basket':return 'kosz'
    if node and a=='bicycle_parking':return 'rowery'
    if node and t.get('barrier')=='bollard':return 'slupek'
    if node and m=='flagpole':return 'maszt'
    if node and a=='clock':return 'zegar'
    if node and a=='vending_machine' and 'parcel' in t.get('vending',''):return 'paczkomat'
    if node and a=='parcel_locker':return 'paczkomat'
    if node and (t.get('emergency')=='fire_hydrant') and t.get('fire_hydrant:type')=='pillar':return 'hydrant'
    if node and t.get('advertising')=='column':return 'slup_ogl'
    if not node and (t.get('natural')=='water' or t.get('leisure')=='swimming_pool' or t.get('landuse')=='basin'):return 'woda'
    return None
def tile(lon,lat,z=14):
    n=2**z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
class H(osmium.SimpleHandler):
    def __init__(s):super().__init__();s.T=collections.defaultdict(list);s.C=collections.Counter()
    def put(s,k,lon,lat,t,ring=None):
        o=[k,round(lon,6),round(lat,6),{a:b[:60] for a,b in t.items() if KEEP.match(a)}]
        if ring:o.append(ring)
        s.T[tile(lon,lat)].append(o);s.C[k]+=1
    def node(s,n):
        if not n.tags:return
        t=dict(n.tags);k=kind(t,True)
        if k:s.put(k,n.location.lon,n.location.lat,t)
    def way(s,w):
        if not w.tags:return
        t=dict(w.tags);k=kind(t,False)
        if not k:return
        try:P=[(q.lon,q.lat) for q in w.nodes]
        except osmium.InvalidLocationError:return
        if len(P)<2:return
        x=sum(p[0] for p in P)/len(P);y=sum(p[1] for p in P)/len(P);c=math.cos(math.radians(y))*111320
        a=abs(sum((p[0]-x)*(q[1]-y)-(q[0]-x)*(p[1]-y) for p,q in zip(P,P[1:])))/2*c*110574;closed=P[0]==P[-1]
        if k=='woda' and (not closed or a>60000 or a<12):return # duże wody rysuje już mapa
        s.put(k,x,y,t,[[round(p[0],6),round(p[1],6)] for p in P[:120]] if closed and len(P)>3 else None)
if __name__=='__main__':
    A=argparse.ArgumentParser();A.add_argument('pbf');A.add_argument('--out',required=True);a=A.parse_args();h=H();h.apply_file(a.pbf,locations=True,idx='flex_mem')
    for (x,y),L in h.T.items():
        d=f'{a.out}/14/{x}';os.makedirs(d,exist_ok=True);p=f'{d}/{y}.json'
        if os.path.exists(p):
            seen={json.dumps(q[:3]) for q in L};L=[q for q in json.load(open(p)) if json.dumps(q[:3]) not in seen]+L # kafel na granicy województw
        json.dump(L,open(p,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    K={x:sorted(int(f[:-5]) for f in os.listdir(f'{a.out}/14/{x}')) for x in os.listdir(f'{a.out}/14')}
    json.dump({'z':14,'k':K},open(f'{a.out}/spis.json','w'),separators=(',',':'));print(a.pbf,dict(h.C),'kafle',len(h.T),flush=True)
