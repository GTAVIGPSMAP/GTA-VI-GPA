#!/usr/bin/env python3
"""Składa kolory z wielu katalogów w dane/kolory.json. użycie: zloz.py KATALOG..."""
import json,sys,os,colorsys
k={}
for d in sys.argv[1:]:
    f=d+'/kolory.json'
    if not os.path.exists(f):continue
    for i,(c,n) in json.load(open(f)).items():
        if i not in k or k[i][1]<n:k[i]=[c,n]
json.dump({'v':1,'zrodlo':'Mapillary, CC BY-SA 4.0','k':{i:c[1:] for i,(c,n) in sorted(k.items())}},open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../dane/kolory.json'),'w'),separators=(',',':'));print(len(k),'budynków')
