#!/usr/bin/env python3
"""Tnie wyciąg OpenStreetMap (np. województwo z Geofabrik) na małe kafle dla aplikacji. Zastępuje publicznego Overpassa.

  python3 scripts/osm_kafle.py slaskie.osm.pbf --id slaskie --nazwa "Śląskie" --wersja 2026-12 --out kafle

.pbf wymaga pakietu `osmium` (pip install osmium). Małe pliki .osm (XML) działają bez niczego.
Kolejny region z tą samą --wersja dokłada się do istniejących kafli. Dane: © OpenStreetMap, licencja ODbL.
"""
import argparse,json,math,os,re
from collections import defaultdict
Z={'okolica':14,'punkty':11}
ROAD=re.compile(r'^(motorway|trunk|primary|secondary|tertiary|(motorway|trunk|primary|secondary|tertiary)_link|unclassified|residential|living_street|service|track|footway|pedestrian|cycleway|path)$')
SHOPS=re.compile(r'^(restaurant|fast_food|cafe|bar|pub|bank|post_office|cinema|theatre|car_wash|ice_cream|car_rental|place_of_worship|parking|fuel|pharmacy|hospital|clinic|parking_space)$')
POI=re.compile(r'^(fuel|fast_food|charging_station|toilets|restaurant|cafe)$')
TRUCK=re.compile(r'^(max(height|width|weight|weightrating|length|axleload)(:physical|:hgv)?|hgv:conditional)$')
DROP=re.compile(r'^(source|created_by|note|fixme|check_date|survey|import|ref:|contact:|wikidata|wikipedia|operator:|payment:|addr:(city|postcode|country|place|suburb)|.*:wikidata|.*:wikipedia|.*:simc|.*sym_ul)')
def layers(kind,t):
    """Do których warstw trafia obiekt; te same reguły, których aplikacja używała w zapytaniach."""
    out=[]
    a,h,s=t.get('amenity',''),t.get('highway',''),t.get('shop','')
    named='name' in t
    if kind=='n':
        near=h in('traffic_signals','bus_stop','street_lamp','crossing','stop','give_way') or t.get('natural')=='tree' or 'traffic_sign' in t
    else:
        near=bool(ROAD.match(h)) or 'building' in t and t['building']!='no' or t.get('natural')=='tree_row' or t.get('leisure')=='pitch' \
            or t.get('barrier') in('guard_rail','fence','kerb','hedge','wall','retaining_wall','noise_barrier') or t.get('landuse') in('retail','commercial','industrial') \
            or 'area:highway' in t or t.get('railway') in('rail','light_rail','tram') and t.get('bridge','no')!='no'
    if near or SHOPS.match(a) or s or named and ('office' in t or 'craft' in t or t.get('tourism')=='hotel' or t.get('leisure')=='fitness_centre'):out.append('okolica')
    if POI.match(a) or a in('parking','parking_entrance') and t.get('access') not in('no','private') or s in('supermarket','convenience','mall') or h in('rest_area','services','speed_camera') or t.get('railway')=='level_crossing' or t.get('barrier')=='toll_booth' or kind=='n' and t.get('traffic_calming') in('bump','hump','table','cushion','yes') \
        or kind!='n' and h and (t.get('hgv') in('no','private','destination','delivery') or any(TRUCK.match(k) for k in t)):out.append('punkty')
    return out
def tile(lon,lat,z):
    n=2**z;r=math.radians(max(-85,min(85,lat)))
    return int((lon+180)/360*n),int((1-math.asinh(math.tan(r))/math.pi)/2*n)
class Tiles:
    def __init__(self):self.t={k:defaultdict(list) for k in Z};self.box=[180,90,-180,-90]
    def add(self,kind,i,tags,geo):
        tags={k:v for k,v in tags.items() if not DROP.match(k)};want=layers(kind,tags)
        if not want:return
        pts=[geo] if kind=='n' else geo
        if kind!='n' and len(pts)<2:return
        r=lambda p:[round(p[0],6),round(p[1],6)]
        for p in pts:self.box=[min(self.box[0],p[0]),min(self.box[1],p[1]),max(self.box[2],p[0]),max(self.box[3],p[1])]
        self.put(want,kind,i,pts,json.dumps([kind,i,tags,r(geo) if kind=='n' else [r(p) for p in geo]],ensure_ascii=False,separators=(',',':')))
    def enforcement(self,i,tags,members):
        """Pomiar prędkości: ['e',id,tagi,[[rola,lon,lat],...]]; miejsca ustawienia i kierunek są w rolach."""
        if members:self.put(['punkty'],'e',i,[(x,y) for _,x,y in members],json.dumps(['e',i,{k:v for k,v in tags.items() if not DROP.match(k)},[[a,round(x,6),round(y,6)] for a,x,y in members]],ensure_ascii=False,separators=(',',':')))
    def put(self,want,kind,i,pts,item): # gotowy tekst zamiast obiektów: kilka razy mniej pamięci
        for layer in want:
            z=Z[layer];seen=set()
            for k,p in enumerate(pts):
                seen.add(tile(*p,z))
                if k and kind!='e': # długi prosty odcinek może przeciąć kafel, w którym nie ma żadnego punktu
                    q=pts[k-1];m=int(max(abs(p[0]-q[0])*2**z/360,abs(p[1]-q[1])*2**z/200)*4)
                    for j in range(1,m):seen.add(tile(q[0]+(p[0]-q[0])*j/m,q[1]+(p[1]-q[1])*j/m,z))
            for c in seen:self.t[layer][c].append((kind,i,item))
    def write(self,out,version,rid,name):
        path=os.path.join(out,'manifest.json');m={'v':1,'wersja':version,'z':Z,'okolica':{},'punkty':{},'regiony':[],'bbox':self.box}
        if os.path.exists(path):
            old=json.load(open(path,encoding='utf8'))
            if old.get('wersja')==version:
                m=old;b=m['bbox'];m['bbox']=[min(b[0],self.box[0]),min(b[1],self.box[1]),max(b[2],self.box[2]),max(b[3],self.box[3])]
        size=0
        for layer,tiles in self.t.items():
            for (x,y),items in tiles.items():
                f=os.path.join(out,layer,str(Z[layer]),str(x),f'{y}.json');os.makedirs(os.path.dirname(f),exist_ok=True)
                if y in m[layer].get(str(x),[]): # kafel na granicy województw: łączymy
                    prev=json.load(open(f,encoding='utf8'))['e'];ids={(e[0],e[1]) for e in items};items=items+[(e[0],e[1],json.dumps(e,ensure_ascii=False,separators=(',',':'))) for e in prev if (e[0],e[1]) not in ids]
                s='{"e":['+','.join(e[2] for e in items)+']}';size+=len(s.encode())
                with open(f,'w',encoding='utf8') as h:h.write(s)
                ys=m[layer].setdefault(str(x),[])
                if y not in ys:ys.append(y);ys.sort()
        m['regiony']=[r for r in m['regiony'] if r['id']!=rid]+[{'id':rid,'nazwa':name,'bbox':[round(v,5) for v in self.box],'bajty':size}]
        json.dump(m,open(path,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'));return size
def rings(ways):
    """Zewnętrzne obrysy relacji złożone z kawałków."""
    parts=[w[:] for w in ways if len(w)>1];out=[]
    while parts:
        r=parts.pop(0);joined=True
        while joined and r[0]!=r[-1]:
            joined=False
            for i,p in enumerate(parts):
                if p[-1]==r[-1]:p=p[::-1]
                if p[0]==r[-1]:r+=p[1:];parts.pop(i);joined=True;break
        out.append(r)
    return out
def read_xml(path,t):
    import xml.etree.ElementTree as ET
    nodes,ways={},{};root=ET.parse(path).getroot();tags=lambda e:{x.get('k'):x.get('v') for x in e.findall('tag')}
    for n in root.findall('node'):p=(float(n.get('lon')),float(n.get('lat')));nodes[n.get('id')]=p;t.add('n',int(n.get('id')),tags(n),p)
    for w in root.findall('way'):g=[nodes[x.get('ref')] for x in w.findall('nd') if x.get('ref') in nodes];ways[w.get('id')]=g;t.add('w',int(w.get('id')),tags(w),g)
    for r in root.findall('relation'):
        g=tags(r)
        if g.get('type')=='multipolygon':
            for ring in rings([ways[m.get('ref')] for m in r.findall('member') if m.get('type')=='way' and m.get('role')!='inner' and m.get('ref') in ways]):t.add('r',int(r.get('id')),g,ring)
        elif g.get('type')=='enforcement':t.enforcement(int(r.get('id')),g,[(m.get('role'),*nodes[m.get('ref')]) for m in r.findall('member') if m.get('type')=='node' and m.get('ref') in nodes])
def read_pbf(path,t):
    import osmium
    rel,want,at=[],set(),{}
    class R(osmium.SimpleHandler):
        def relation(self,r):
            if r.tags.get('type')=='enforcement':
                m=[(x.role,x.ref) for x in r.members if x.type=='n'];rel.append((r.id,dict(r.tags),m));want.update(x[1] for x in m)
    R().apply_file(path)
    class H(osmium.SimpleHandler):
        def node(self,n):
            if n.id in want:at[n.id]=(n.location.lon,n.location.lat)
            if len(n.tags):t.add('n',n.id,dict(n.tags),(n.location.lon,n.location.lat))
        def way(self,w):
            if len(w.tags):
                try:t.add('w',w.id,dict(w.tags),[(n.lon,n.lat) for n in w.nodes])
                except osmium.InvalidLocationError:pass
        def area(self,a):
            if a.from_way():return
            for o in a.outer_rings():t.add('r',a.orig_id(),dict(a.tags),[(n.lon,n.lat) for n in o])
    H().apply_file(path,locations=True)
    for i,tags,m in rel:t.enforcement(i,tags,[(a,*at[k]) for a,k in m if k in at])
    print('pomiary prędkości (relacje):',len(rel))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('plik');[p.add_argument('--'+k,required=True) for k in('id','nazwa','wersja','out')];a=p.parse_args()
    t=Tiles();(read_pbf if a.plik.endswith('.pbf') else read_xml)(a.plik,t);size=t.write(a.out,a.wersja,a.id,a.nazwa)
    print(f"{a.nazwa}: {sum(len(v) for v in t.t.values())} kafli, {size/1e6:.1f} MB")
