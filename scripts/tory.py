#!/usr/bin/env python3
"""Tory kolejowe i tramwajowe z OpenStreetMap → kafle tory/14/x/y.json (cała Polska), a dla regionów z pozycjami na żywo
także sieć ulic i torów do układania tras kursów (siec/<region>.json.gz, czyta ją scripts/trasy.py).

  python3 scripts/tory.py plik.osm.pbf --out /tmp/tory [--siec slaskie]

Kafel: [[rodzaj, cechy, [[lon,lat]...]]...]; rodzaj: 't' tramwaj, 'k' kolej, 'w' wąskotorowa, 'm' słup trakcyjny (jeden punkt), 'p' peron.
Dane: © OpenStreetMap contributors, ODbL.
"""
import argparse,gzip,json,os,math,collections
try:import osmium
except ImportError:osmium=None
RAIL={'tram':'t','rail':'k','light_rail':'k','narrow_gauge':'w'}
ROAD={'motorway':1,'motorway_link':1,'trunk':1,'trunk_link':1,'primary':1,'primary_link':1,'secondary':1,'secondary_link':1,'tertiary':1,'tertiary_link':1,'unclassified':1.05,'residential':1.1,'living_street':1.3,'service':1.35,'busway':.9,'pedestrian':2.5,'track':3}
def tile(lon,lat,z=14):
    n=2**z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def road(t):
    """[koszt, kierunek] dla autobusu albo None; kierunek: 0 w obie strony, 1 zgodnie, -1 przeciwnie."""
    h=t.get('highway','');k=ROAD.get(h)
    if not k or t.get('area')=='yes':return None
    bus=t.get('bus',t.get('psv',''))
    if bus in('no',) or t.get('motor_vehicle')=='no' and bus not in('yes','designated','official') and h!='busway' and t.get('access')!='yes':return None
    if h=='pedestrian' and bus in('yes','designated','official'):k=1.1
    one=t.get('oneway','');d=1 if one in('yes','1','true') or t.get('junction')in('roundabout','circular') or h=='motorway' and one!='no' else -1 if one=='-1' else 0
    if 'no' in(t.get('oneway:bus'),t.get('oneway:psv')) or 'opposite' in t.get('busway','')or 'opposite' in t.get('busway:left',''):d=0
    return [k,d]
def rail(t):
    k=RAIL.get(t.get('railway',''))
    return k and [k,{a:v for a,v in(('b',t.get('bridge','no')!='no' and 1),('u',t.get('tunnel','no')!='no' and 1),('e',t.get('electrified')in('contact_line','yes') and 1),('s',t.get('service')and 1),('l',t.get('layer')),('g',t.get('surface')=='grass' or t.get('tram:surface')=='grass'),('o',t.get('oneway')in('yes','1') and 1))if v}]
class H((osmium.SimpleHandler if osmium else object)):
    def __init__(s,net):super().__init__();s.T=collections.defaultdict(list);s.net=[] if net else None;s.C=collections.Counter()
    def put(s,o):
        for c in {tile(*p) for p in o[2]}|{tile(a[0]+(b[0]-a[0])*i/4,a[1]+(b[1]-a[1])*i/4) for a,b in zip(o[2],o[2][1:]) for i in(1,2,3)}:s.T[c].append(o)
        s.C[o[0]]+=1
    def node(s,n):
        if n.tags and n.tags.get('power')=='catenary_mast':s.put(['m',{},[[round(n.location.lon,6),round(n.location.lat,6)]]])
    def way(s,w):
        if not w.tags:return
        t=dict(w.tags);r=rail(t);q=s.net is not None and road(t);p=(t.get('railway')=='platform' or t.get('public_transport')=='platform' and (t.get('train')=='yes' or t.get('tram')=='yes'))
        if not(r or q or p):return
        try:P=[[round(x.lon,6),round(x.lat,6)] for x in w.nodes]
        except osmium.InvalidLocationError:return
        if len(P)<2:return
        if r:
            s.put([r[0],r[1],P])
            if s.net is not None:s.net.append([r[0],1.4 if r[1].get('s') else 1,0,P]) # po torach jeździ się w obie strony
        elif p:s.put(['p',{'a':1} if P[0]==P[-1] else {},P])
        if q:s.net.append(['d',*q,P])
if __name__=='__main__':
    A=argparse.ArgumentParser();A.add_argument('pbf');A.add_argument('--out',required=True);A.add_argument('--siec');a=A.parse_args();h=H(a.siec);h.apply_file(a.pbf,locations=True,idx='flex_mem')
    for (x,y),L in h.T.items():
        d=f'{a.out}/14/{x}';os.makedirs(d,exist_ok=True);p=f'{d}/{y}.json'
        if os.path.exists(p):
            seen={json.dumps(q) for q in L};L=[q for q in json.load(open(p)) if json.dumps(q) not in seen]+L # granica województw
        json.dump(L,open(p,'w'),separators=(',',':'))
    K={x:sorted(int(f[:-5]) for f in os.listdir(f'{a.out}/14/{x}')) for x in os.listdir(f'{a.out}/14')}
    json.dump({'z':14,'k':K},open(f'{a.out}/spis.json','w'),separators=(',',':'))
    if a.siec:
        os.makedirs(a.out+'/siec',exist_ok=True)
        with gzip.open(f'{a.out}/siec/{a.siec}.json.gz','wt',compresslevel=9) as f:json.dump(h.net,f,separators=(',',':'))
    print(a.pbf,dict(h.C),'kafle',len(h.T),'sieć',len(h.net or []),flush=True)
