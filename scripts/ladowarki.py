#!/usr/bin/env python3
"""Ładowarki samochodów: OpenStreetMap (ODbL) i, gdy jest dostęp, państwowy rejestr EIPA (UDT) → kafle 10/x/y.json.

  python3 scripts/ladowarki.py plik.osm.pbf --out /tmp/l     (kolejne województwa)
  EIPA_LINK=... python3 scripts/ladowarki.py --spis --out /tmp/l
EIPA_LINK: dowolny link do pobierania z wiadomości po rejestracji na eipa.udt.gov.pl/reader/register (tylko w sekretach repozytorium).

Wiersz: ["ladowarka", lon, lat, {s:sieć, f:operator, kw, dc, c:[złącza], n:stanowiska, a,m,p,g, free, z}]
"""
import argparse,json,os,re,math,glob,collections,urllib.request
import paczkomaty as P
SIEC=[('tesla',r'tesla|supercharger'),('ionity',r'ionity'),('greenway',r'green ?way'),('orlen',r'orlen|lotos'),('powerdot',r'power ?dot'),('ekoen',r'eko ?en'),('evplus',r'\bev ?\+|\bev ?plus'),('goeauto',r'go ?\+ ?e ?auto'),('shell',r'shell'),('bp',r'\bbp\b|aral'),('elocity',r'elocity'),('tauron',r'tauron'),('pge',r'\bpge\b'),('enea',r'\benea\b'),('eon',r'e\.?on\b|innogy|stoen'),('polenergia',r'polenergia'),('lidl',r'lidl'),('kaufland',r'kaufland'),('noxo',r'noxo'),('eleport',r'eleport'),('zepto',r'zepto')]
def siec(*v):
    for x in v:
        x=(x or '').lower()
        if x:
            for s,r in SIEC:
                if re.search(r,x):return s
    return 'inna'
def firma(n):
    n=re.sub(r'[,.]?\s*\b(sp(ółka|\.)?\s*z\s*(o\.?\s*o\.?|ograniczoną odpowiedzialnością)|sp\.?\s*[jk]\.?|s\.?\s?a\.?|spółka akcyjna|sp z o o)(?=\W|$)\.?','',n or '',flags=re.I).strip(' .,-')
    if len(n)>5 and n.upper()==n and ' ' in n:n=' '.join(w if len(w)<4 else w.capitalize() for w in n.split())
    return n[:40]
def adres(u,nr):
    u=re.sub(r'^(ul\.?|ulica)\s+','',str(u or '').strip(),flags=re.I);nr=re.sub(r'(^|\s)(n/?a|b/?n|brak)(?=\s|$)','',str(nr or ''),flags=re.I).strip(' -/');return (u+' '+nr).strip()
def kw(v):
    m=[float(x.replace(',','.')) for x in re.findall(r'\d+(?:[.,]\d+)?',v or '')]
    if not m:return 0
    x=max(m);return x/1000 if x>1000 or re.search(r'\d\s*[wv]\b',(v or '').lower()) and not re.search(r'k\s*[wv]',(v or '').lower()) and x>400 else x if x<=1000 else 0
def moje(t):
    if t.get('access') in('no','private') or t.get('disused')=='yes' or t.get('motorcar')=='no' or t.get('bus') in('only','designated'):return False
    if re.fullmatch(r'usb.*',(t.get('name') or t.get('operator') or t.get('brand') or '').lower()) or any(k.startswith('socket:usb') and v not in('no','0') for k,v in t.items()) and not any(k.startswith(('socket:type2','socket:chademo')) for k in t):return False # do telefonów
    if t.get('bicycle') in('yes','designated') and t.get('motorcar')!='yes' and not any(k.startswith(('socket:type2','socket:chademo')) for k in t):return False
    return True
def opis(t):
    s=siec(t.get('brand'),t.get('network'),t.get('operator'),t.get('name'));o={'s':s};f=t.get('brand') or t.get('network') or t.get('operator') or t.get('name')
    if f:o['f']=f[:40]
    Z=[('ccs','socket:type2_combo'),('chademo','socket:chademo'),('tesla','socket:tesla_supercharger'),('tesla','socket:tesla_supercharger_ccs'),('type2','socket:type2'),('type2','socket:type2_cable')]
    c=[];moc=0;n=0
    for k,tag in Z:
        v=t.get(tag)
        if v and v not in('no','0'):
            if k not in c:c.append(k)
            moc=max(moc,kw(t.get(tag+':output')));n+=int(v) if v.isdigit() and int(v)<80 else 1
    if 'tesla' in c and 'ccs' not in c and t.get('socket:tesla_supercharger_ccs'):c.append('ccs')
    moc=moc or kw(t.get('charging_station:output')) or kw(t.get('output'))
    if s=='tesla' and not c:c=['ccs']
    if c:o['c']=c
    if moc:o['kw']=round(min(moc,400)) # więcej to zwykle moc całej stacji
    if 'ccs' in c or 'chademo' in c or 'tesla' in c or moc>43:o['dc']=1
    q=t.get('capacity','');o['n']=int(q) if q.isdigit() and 0<int(q)<100 else max(1,n) if c else 1
    if t.get('fee')=='no':o['free']=1
    if t.get('access')=='customers':o['kl']=1
    return o
MIASTO=lambda a,b:math.hypot((a[0]-b[0])*math.cos(math.radians(a[1]))*111320,(a[1]-b[1])*110574)
def eipa(link):
    """Pliki rejestru. Nazwa pliku w linku jest podmieniana, reszta (dostęp) zostaje i nigdy nie trafia do dziennika."""
    W=('dictionary','operator','pool','station','point','dynamic');m=re.search(r'/('+'|'.join(W)+r')(?=[/.?]|$)',link);assert m,'link nie wygląda na link do pobierania z EIPA'
    def get(n):
        try:
            with urllib.request.urlopen(urllib.request.Request(link[:m.start(1)]+n+link[m.end(1):],headers={'User-Agent':'Neonav'}),timeout=180) as r:return json.load(r)
        except Exception as e:raise SystemExit(f'EIPA {n}: {type(e).__name__} {getattr(e,"code","")}') from None
    return {n:get(n) for n in W}
def z_eipa(E):
    D=lambda n:E[n]['data'] if isinstance(E[n],dict) and 'data' in E[n] else E[n]
    slow={x['id']:(x.get('name') or '').upper() for x in E['dictionary'].get('connector_interface',[])};U=collections.Counter((c.get('unit'),'cena' if c.get('price') is not None else 'bez ceny') for x in D('dynamic') for c in x.get('prices') or []);print('ceny',U.most_common(12),'przykłady',[x.get('prices') for x in D('dynamic')[::2500]]);op={x['id']:x for x in D('operator')};pool={x['id']:x for x in D('pool')};cena={x.get('point_id'):x for x in D('dynamic')}
    def zl(i):
        v=slow.get(i,'');return 'ccs' if 'COMBO' in v or 'CCS' in v else 'chademo' if 'CHADEMO' in v else 'tesla' if 'TESLA' in v else 'type2' if 'T2' in v or 'TYPE-2' in v or 'TYPE2' in v else None
    G=collections.defaultdict(lambda:{'n':0,'kw':0,'c':set(),'zl':[]});st={}
    for s in D('station'):
        if s.get('type')=='E':st[s['id']]=s
    for p in D('point'):
        s=st.get(p.get('station_id'))
        if not s:continue
        g=G[s.get('pool_id')];g['n']+=1;g.setdefault('st',[]).append(s)
        for k in (p.get('connectors') or []):
            g['kw']=max(g['kw'],float(k.get('power') or 0))
            for i in k.get('interfaces') or []:
                if zl(i):g['c'].add(zl(i))
        for k in (p.get('charging_solutions') or []):g['kw']=max(g['kw'],float(k.get('power') or 0))
        for c in (cena.get(p['id'],{}).get('prices') or []):
            if (c.get('unit') or '').lower()=='kwh':
                try:g['zl'].append(float(str(c.get('price')).replace(',','.')))
                except ValueError:pass
    out=[]
    for i,g in G.items():
        b=pool.get(i)
        if not b:continue
        b={**b,'latitude':float(b.get('latitude') or 0),'longitude':float(b.get('longitude') or 0)}
        s=next((q for q in g['st'] if q.get('latitude')),None);lon,lat=float((s or b).get('longitude') or 0),float((s or b).get('latitude') or 0)
        if not lon or not lat or not(14<lon<24.3 and 48.9<lat<55):continue
        o0=op.get(b.get('operator_id'),{});nz=b.get('operator_name') or o0.get('short_name') or o0.get('name') or '';o={'s':siec(nz,b.get('name')),'f':firma(nz),'n':g['n'],'r':1}
        if g['c']:o['c']=sorted(g['c'])
        if g['kw']:o['kw']=round(min(g['kw'],400))
        if g['c']&{'ccs','chademo','tesla'} or g['kw']>43:o['dc']=1
        if b.get('street'):o['a']=adres(b['street'],b.get('house_number'))
        if b.get('city'):o['m']=b['city']
        h=b.get('operating_hours') or []
        if len(h)>=7 and all(x.get('from_time')=='00:00' and x.get('to_time') in('24:00','23:59','00:00') for x in h):o['g']='24/7'
        z=[x for x in g['zl'] if .3<x<9]
        if z:o['zl']=[min(z),max(z)]
        out.append(['ladowarka',round(lon,6),round(lat,6),o])
    return out
def opisz(N):
    C=collections.Counter(r[3]['s'] for r in N);print('sieci',dict(C));print('inne',collections.Counter(r[3]['f'] for r in N if r[3]['s']=='inna').most_common(45));print('moc',sum('kw' in r[3] for r in N),'złącza',sum('c' in r[3] for r in N),'cena',sum('zl' in r[3] for r in N),'dc',sum('dc' in r[3] for r in N),'moc>=150',sum(r[3].get('kw',0)>=150 for r in N));[print(r) for r in N[::max(1,len(N)//8)]]
def spis(out,szybko=None):
    R={}
    for f in glob.glob(f'{out}/tmp/*/*.json'):R.update(json.load(open(f)))
    rows=[]
    if szybko: # bez ponownego czytania mapy: stacje OSM z poprzedniego wydania
        f=f'{szybko}/osm.json';rows=json.load(open(f)) if os.path.exists(f) else [r for g in glob.glob(f'{szybko}/10/*/*.json') for r in json.load(open(g)) if not r[3].get('r')]
        assert len(rows)>1500,'za mało stacji z mapy'
    for i,r in sorted(R.items()):
        rows.append(r)
    G=collections.defaultdict(list);C=lambda r:(int(r[1]/.001),int(r[2]/.001));kept=[]
    for r in rows: # kilka urządzeń tej samej sieci obok siebie to jedna stacja
        x,y=C(r);q=next((k for a in(-1,0,1) for b in(-1,0,1) for k in G[(x+a,y+b)] if k[3]['s']==r[3]['s'] and (r[3]['s']!='inna' or k[3].get('f')==r[3].get('f')) and MIASTO(k[1:3],r[1:3])<35),None)
        if q:
            o=q[3];o['n']+=r[3]['n'];o['kw']=max(o.get('kw',0),r[3].get('kw',0)) or None;o['kw'] is None and o.pop('kw');c=sorted(set(o.get('c',[]))|set(r[3].get('c',[])));c and o.__setitem__('c',c);r[3].get('dc') and o.__setitem__('dc',1);o.setdefault('q',[q[1:3]]).append(r[1:3]);continue
        G[(x,y)].append(r);kept.append(r)
    print('OSM',len(R) or len(rows),'po złączeniu',len(kept));json.dump(kept,open(f'{out}/osm.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    link=os.environ.get('EIPA_LINK','').strip();zr='osm'
    if link:
        E=eipa(link);print('złącza',{x['id']:x.get('name') for x in E['dictionary'].get('connector_interface',[])},'rekordy',{k:len(v['data']) for k,v in E.items() if isinstance(v,dict) and 'data' in v});N=z_eipa(E);opisz(N);zr='osm+eipa';used=set();print('EIPA',len(N));assert len(N)>1500,'rejestr oddał za mało stacji'
        for r in N: # rejestr ma pierwszeństwo, z mapy zostaje sklep obok i dokładne stanowiska
            x,y=C(r);z=sorted(((MIASTO(k[1:3],r[1:3]),j,k) for a in(-1,0,1) for b in(-1,0,1) for j,k in enumerate(G[(x+a,y+b)]) if id(k) not in used),key=lambda t:t[0])
            m=next((k for d,_,k in z if d<25 or d<70 and k[3]['s']==r[3]['s']),None)
            if m:used.add(id(m));[r[3].setdefault(k,m[3][k]) for k in('p','q','a','m','z','free') if k in m[3]];r[3]['s']=m[3]['s'] if r[3]['s']=='inna' else r[3]['s']
        H=collections.defaultdict(list)
        for r in N:x,y=int(r[1]/.005),int(r[2]/.005);H[(x,y)].append(r)
        def podwojna(r): # rejestr stawia punkt czasem po drugiej stronie parkingu
            x,y=int(r[1]/.005),int(r[2]/.005);return any(MIASTO(q[1:3],r[1:3])<(350 if q[3]['s']==r[3]['s'] and r[3]['s']!='inna' else 120) for a in(-1,0,1) for b in(-1,0,1) for q in H[(x+a,y+b)])
        rest=[r for r in kept if id(r) not in used];one=[r for r in rest if not podwojna(r)];print('z samej mapy',len(one),'odrzucone jako podwójne',len(rest)-len(one));kept=N+one
    K=collections.defaultdict(list);S=collections.Counter()
    for r in kept:K[P.kafel(r[1],r[2],10)].append(r);o=r[3];S[o['s']]+=1;S['_dc' if o.get('dc') else '_ac' if o.get('c') or o.get('kw') else '_?']+=1;S['_150']+=o.get('kw',0)>=150
    os.makedirs(f'{out}/s',exist_ok=True);NS=collections.defaultdict(list)
    for r in kept:
        if r[3]['s']!='inna':NS[r[3]['s']].append(r)
    for k,v in NS.items():json.dump(v,open(f'{out}/s/{k}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':')) # cała sieć w jednym pliku: „najbliższy Supercharger”
    Z={}
    for (x,y),v in K.items():
        os.makedirs(f'{out}/10/{x}',exist_ok=True);json.dump(v,open(f'{out}/10/{x}/{y}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'));Z.setdefault(str(x),[]).append(y)
    import datetime;json.dump({'z':10,'k':{x:sorted(v) for x,v in Z.items()},'n':[],'s':sorted(NS),'ile':dict(S),'zrodlo':zr,'dzien':datetime.date.today().isoformat()},open(f'{out}/spis.json','w'),separators=(',',':'));print('RAZEM',len(kept),dict(S),zr)
if __name__=='__main__':
    A=argparse.ArgumentParser();A.add_argument('pbf',nargs='?');A.add_argument('--out',required=True);A.add_argument('--spis',action='store_true');A.add_argument('--szybko');a=A.parse_args()
    spis(a.out,a.szybko) if a.spis or a.szybko else P.main(a.pbf,a.out,'ladowarka',('charging_station',),moje,opis)
