#!/usr/bin/env python3
"""Nakłada nowsze budynki (np. gugik-2024 dla jednego powiatu) na kafle całego kraju. Stare kafle zostają bez zmian.

  python3 scripts/nakladka.py --nowe /tmp/n24 --stare kafle --wersja gugik-2024-1

W środku powiatu nowe dane zastępują stare w całości. Na jego granicy zostają stare budynki, których nowe dane nie obejmują.
Wynik: kafle/<wersja>/... i wpis `nowe` w kafle/manifest.json, z którego korzysta buildings/providers/geoportal.js.
"""
import argparse,json,os,re
def ring(b,o):
    x=y=0;r=[]
    for i in range(0,len(b[5])-2,2):x+=b[5][i];y+=b[5][i+1];r.append((o[0]*1e6+x,o[1]*1e6+y))
    return r
def centre(r):return sum(p[0] for p in r)/len(r),sum(p[1] for p in r)/len(r)
def inside(p,r):
    c=False
    for i in range(len(r)):
        a,b=r[i-1],r[i]
        if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:c=not c
    return c
def main():
    p=argparse.ArgumentParser();[p.add_argument('--'+k,required=True) for k in('nowe','stare','wersja')];a=p.parse_args()
    if not re.fullmatch(r'[\w.-]+',a.wersja):p.error('zła wersja')
    N=json.load(open(a.nowe+'/manifest.json'));S=json.load(open(a.stare+'/manifest.json'))
    has={(int(x),y) for x,l in N['kafle'].items() for y in l};old={(int(x),y) for x,l in S['kafle'].items() for y in l}
    read=lambda root,v,t:json.load(open(f'{root}/{v}/{t[0]}/{t[1]}.json'));new_rings={t:[(b,ring(b,j['o'])) for b in j['b']] for t in has for j in [read(a.nowe,N['wersja'],t)]}
    kept=inner=gone=added=0
    for t in sorted(has):
        j=read(a.nowe,N['wersja'],t);out=list(j['b']);full=all((t[0]+i,t[1]+k) in has or (t[0]+i,t[1]+k) not in old for i in(-1,0,1) for k in(-1,0,1))
        if t in old:
            o=read(a.stare,S['wersja'],t)
            if full:inner+=1;gone+=max(0,len(o['b'])-len(out))
            else:
                near=[q for i in(-1,0,1) for k in(-1,0,1) for q in new_rings.get((t[0]+i,t[1]+k),[])]
                boxes=[(min(p[0] for p in r),min(p[1] for p in r),max(p[0] for p in r),max(p[1] for p in r),r,centre(r)) for _,r in near]
                for b in o['b']:
                    r=ring(b,o['o']);c=centre(r)
                    if any(x0-300<=c[0]<=x1+300 and y0-300<=c[1]<=y1+300 and (inside(c,q) or inside(m,r)) for x0,y0,x1,y1,q,m in boxes):continue
                    out.append(b);kept+=1
        f=f'{a.stare}/{a.wersja}/{t[0]}/{t[1]}.json';os.makedirs(os.path.dirname(f),exist_ok=True)
        with open(f,'w') as h:json.dump({'v':1,'o':j['o'],'b':out},h,separators=(',',':'))
    kafle={};[kafle.setdefault(str(x),[]).append(y) for x,y in sorted(has)]
    S['nowe']={'wersja':a.wersja,'kafle':kafle}
    for x,y in has-old:S['kafle'].setdefault(str(x),[]).append(y);S['kafle'][str(x)].sort()
    json.dump(S,open(a.stare+'/manifest.json','w'),separators=(',',':'));print(f'{len(has)} kafli, w tym {inner} w całości nowych; z sąsiednich gmin zostało {kept} budynków')
if __name__=='__main__':main()
