"""Wpisuje do mapbox.html listę plików kodu, żeby przeglądarka pobrała je naraz, a nie etapami. Uruchamiać przed wydaniem."""
import os,re,sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.chdir(ROOT)
def needs(f):
    s=open(f,encoding='utf-8').read();return [(os.path.normpath(os.path.join(os.path.dirname(f),m)),v) for m,v in re.findall(r"^\s*(?:import|export)[^;\n]*?from\s*'(\.[^'?]+)(\?v=\d+)?'",s,re.M)]
def graph(start):
    seen={};queue=[start]
    while queue:
        for f,v in needs(queue.pop(0)):
            if f not in seen:seen[f]=v;queue.append(f)
    return seen
def block():
    return ''.join(f'<link rel="modulepreload" href="./{f}{v}">' for f,v in [('vendor/three-0.159.0.module.min.js',''),*graph('mapbox.html').items()])
if __name__=='__main__':
    s=open('mapbox.html',encoding='utf-8').read();n=re.sub(r'<!--kod-->.*?<!--/kod-->',lambda m:'<!--kod-->'+block()+'<!--/kod-->',s,flags=re.S);assert '<!--kod-->' in s
    if '--sprawdz' in sys.argv:sys.exit(n!=s)
    open('mapbox.html','w',encoding='utf-8').write(n);print(n.count('modulepreload'),'plików')
