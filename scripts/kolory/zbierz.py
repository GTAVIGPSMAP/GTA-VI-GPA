#!/usr/bin/env python3
"""Lista i pobranie zdjęć ulicznych (Mapillary przez własny serwer) dla prostokąta. Zdjęcia są tylko robocze: po odczycie koloru trzeba je usunąć.
użycie: zbierz.py KATALOG lon0 lon1 lat0 lat1   (w KATALOGU musi być bud.json z budynki.mjs)"""
import json,sys,os,subprocess,datetime,collections,concurrent.futures as cf
D=sys.argv[1];x0,x1,y0,y1=map(float,sys.argv[2:6]);os.makedirs(D+'/img',exist_ok=True);SERWER='https://zgloszenia.pwiciel98.workers.dev/zdjecia/'
Q=[];y=y0
while y<=y1:
    x=x0
    while x<=x1:Q.append((x,y));x+=.0032
    y+=.0021
def lista(c):
    for _ in range(2):
        r=subprocess.run(['curl','-s','-m','25','-H','Origin: https://gtavigpsmap.github.io',f'{SERWER}{c[0]:.4f}/{c[1]:.4f}'],capture_output=True,text=True).stdout
        try:return json.loads(r)['photos']
        except Exception:pass
    return []
P={}
with cf.ThreadPoolExecutor(5) as ex:
    for l in ex.map(lista,Q):
        for p in l:P[p['full'].split('?')[0]]=p
L=[p for p in P.values() if not p['pano'] and p['angle'] is not None and p['t']>1451606400000] # od 2016 r.
for i,p in enumerate(L):p['i']=i
json.dump(L,open(D+'/list.json','w'));os.chdir(D);sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));sys.argv=['x',D]
from geom import B,m,hit,inside
# pobieramy tylko zdjęcia, na których może być widać wysoki budynek, i najwyżej 9 na budynek
use=set();cnt=collections.Counter()
for p in sorted(L,key=lambda p:-p['t']):
    c=m(p['ll'])
    if inside(c):continue
    s=collections.Counter()
    for t in range(-24,25,2):
        k=hit(c,p['angle']+t,65)
        if k and k[0]>5 and k[2]>.28 and B[k[1]]['h']>=6 and B[k[1]]['a']>=90:s[k[1]]+=1
    s=[b for b,n in s.items() if n>=2]
    if any(cnt[b]<9 for b in s):
        use.add(p['i'])
        for b in s:cnt[b]+=1
def pobierz(p):subprocess.run(['curl','-s','-m','40','-o',f"img/{p['i']:04d}.jpg",p['full']])
with cf.ThreadPoolExecutor(12) as ex:list(ex.map(pobierz,[p for p in L if p['i'] in use]))
json.dump([p for p in L if p['i'] in use],open('list.json','w'));print('zapytań',len(Q),'zdjęć',len(P),'pobrane',len(use))
