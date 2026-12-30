#!/usr/bin/env python3
"""Budynki GUGiK z otwartej bazy EUBUCCO -> kafle aplikacji. Zastępuje pobieranie z Geoportalu, który nie odpowiada serwerom GitHuba.

  python3 scripts/eubucco.py PL22.parquet --wersja eubucco-0.2 --out kafle

Bierzemy tylko obrysy i wysokości z rejestru państwowego (geometry_source i height_source = gov-poland).
Wartości oszacowane przez model (estimated) i obrysy ze zdjęć satelitarnych (msft) odrzucamy.
Wymaga pakietów: pyarrow, shapely, pyproj.
"""
import argparse,glob,json,os,sys
from collections import defaultdict
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from budynki import area,centre,corner,encode,in_poland,simplify,tile
import pyarrow.compute as pc,pyarrow.parquet as pq,shapely
from pyproj import Transformer
def main():
    p=argparse.ArgumentParser();p.add_argument('plik');p.add_argument('--wersja',required=True);p.add_argument('--out',required=True);a=p.parse_args()
    to=Transformer.from_crs(3035,4326,always_xy=True);tiles=defaultdict(list);n=bad=0;hs=[]
    f=pq.ParquetFile(a.plik)
    for batch in f.iter_batches(200000,columns=['id','height','geometry','geometry_source','height_source']):
        ok=pc.and_(pc.equal(pc.cast(batch['geometry_source'],'string'),'gov-poland'),pc.equal(pc.cast(batch['height_source'],'string'),'gov-poland'))
        batch=batch.filter(ok)
        for ident,h,g in zip(batch['id'].to_pylist(),batch['height'].to_pylist(),shapely.from_wkb(batch['geometry'].to_numpy(zero_copy_only=False))):
            h=float(h or 0)
            if g is None or not 1.8<h<260:bad+=1;continue
            for k,poly in enumerate(getattr(g,'geoms',[g])):
                ring=simplify([q[:2] for q in poly.exterior.coords[:-1]])
                if len(ring)<3 or abs(area(ring))<8:bad+=1;continue
                xs,ys=to.transform([q[0] for q in ring],[q[1] for q in ring]);ll=list(zip(xs,ys));c=centre(ll)
                if not in_poland(*c):bad+=1;continue
                t=tile(*c);tiles[t].append(encode(dict(id=(ident[-11:]+(str(k) if k else '')),ring=ll,h=h,levels=0,kind='',measured=1),corner(*t)));n+=1
                if n%50==0:hs.append(h)
    if not tiles:sys.exit('Nie powstał żaden kafel')
    size=0;kafle=defaultdict(list)
    for (x,y),b in tiles.items():
        path=f'{a.out}/{a.wersja}/{x}/{y}.json';os.makedirs(os.path.dirname(path),exist_ok=True)
        if os.path.exists(path):ids={v[0] for v in b};b+=[v for v in json.load(open(path))['b'] if v[0] not in ids]
        with open(path,'w') as o:json.dump({'v':1,'o':corner(x,y),'b':b},o,separators=(',',':'))
        size+=os.path.getsize(path)
    for q in glob.glob(f'{a.out}/{a.wersja}/*/*.json'):x,y=q.replace(os.sep,'/')[:-5].split('/')[-2:];kafle[x].append(int(y))
    with open(f'{a.out}/manifest.json','w') as o:json.dump({'v':1,'wersja':a.wersja,'zrodlo':'GUGiK (modele LoD1) przez EUBUCCO v0.2','kafle':{k:sorted(v) for k,v in sorted(kafle.items())}},o,separators=(',',':'))
    hs.sort();print(f'{n} budynków, {len(tiles)} kafli, {size/1e6:.1f} MB, pominięto {bad}; wysokości: mediana {hs[len(hs)//2]}, 90% {hs[len(hs)*9//10]}, 99% {hs[len(hs)*99//100]}, max {hs[-1]}')
if __name__=='__main__':main()
