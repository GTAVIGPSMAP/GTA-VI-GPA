#!/usr/bin/env python3
"""Przystanki autobusowe GZM i to, czy są zadaszone → dane/przystanki-gzm.json: [[lon,lat,1|0]...].
  python3 scripts/przystanki.py TransportGZM-GTFS.zip dane/przystanki-gzm.json
Źródło: otwarte dane ZTM/GZM (stops.txt, stops_ext.txt, stops_attributes_ext.txt), CC BY 4.0."""
import csv,io,json,sys,zipfile
z=zipfile.ZipFile(sys.argv[1]);R=lambda n:csv.DictReader(io.TextIOWrapper(z.open(n),'utf-8-sig'),skipinitialspace=True)
roof={r['stop_type_id'] for r in R('stops_attributes_ext.txt') if 'zadaszony' in r['stop_attr_name']};skip={r['stop_type_id'] for r in R('stops_attributes_ext.txt') if r['stop_attr_name'] in('Przystanek techniczny','Przystanek graniczny')}
ext={r['stop_id']:(set(r['stop_attribute_ids'].split('_')),set(r['stop_vehicle_type_ids'].split('_'))) for r in R('stops_ext.txt')};out=[]
for r in R('stops.txt'):
    a,v=ext.get(r['stop_id'],(set(),set()))
    if a&skip or v and not v&{'1','3'}:continue
    out.append([round(float(r['stop_lon']),5),round(float(r['stop_lat']),5),1 if a&roof else 0])
json.dump(sorted(out),open(sys.argv[2],'w'),separators=(',',':'));print(len(out),sum(o[2] for o in out))
