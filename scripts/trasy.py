#!/usr/bin/env python3
"""Układa trasy kursów na prawdziwych ulicach i torach (OpenStreetMap).

Rozkłady podają przebieg jako punkty nawet co kilkaset metrów, więc prosta między nimi przecina budynki.
Dopasowanie: ciąg najbardziej prawdopodobnych odcinków sieci (Viterbi) i najkrótsza droga między nimi.
Sieć: siec/<region>.json.gz z gałęzi polska-tory (scripts/tory.py): [rodzaj, koszt, kierunek, punkty].
"""
import collections,gzip,hashlib,heapq,json,math,multiprocessing,os
VERSION='1'
KX,KY=71400.0,111200.0 # metry na stopień w okolicy 50° N; do porównań wystarcza
CELL=90.0
class Net:
    """Graf odcinków między skrzyżowaniami. Krawędź skierowana: (początek, koniec, długość, koszt, punkty)."""
    def __init__(s,ways,free=False):
        # free: kolej i tramwaj; jadą w obie strony, a zwrot w miejscu jest na końcówkach
        use=collections.Counter()
        for _,_,_,P in ways:
            for i,p in enumerate(P):use[tuple(p)]+=2 if i in(0,len(P)-1) else 1
        s.E=[];s.out=collections.defaultdict(list);s.grid=collections.defaultdict(list);s.free=free;s.memo={};s.size=0;seen=set()
        for _,k,d,P in ways:
            P=[tuple(p) for p in P];a=0
            for i in range(1,len(P)):
                if use[P[i]]>1 or i==len(P)-1:
                    part=P[a:i+1];a=i;key=(part[0],part[-1],len(part),part[len(part)//2])
                    if key in seen:continue
                    seen.add(key)
                    if d>=0:s.edge(part,k)
                    if d<=0:s.edge(part[::-1],k)
    def edge(s,P,k):
        Q=[(x*KX,y*KY) for x,y in P];C=[0.0]
        for a,b in zip(Q,Q[1:]):C.append(C[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
        if C[-1]<.01:return
        i=len(s.E);s.E.append((P[0],P[-1],C[-1],k,P,Q,C));s.out[P[0]].append(i)
        for j,(a,b) in enumerate(zip(Q,Q[1:])):
            n=int(max(abs(b[0]-a[0]),abs(b[1]-a[1]))//CELL)+1
            for c in {(int((a[0]+(b[0]-a[0])*t/n)//CELL),int((a[1]+(b[1]-a[1])*t/n)//CELL)) for t in range(n+1)}:s.grid[c].append((i,j))
    def near(s,p,r,limit=8):
        x,y=p[0]*KX,p[1]*KY;best={};m=int(r//CELL)+1;cx,cy=int(x//CELL),int(y//CELL)
        for i in range(cx-m,cx+m+1):
            for j in range(cy-m,cy+m+1):
                for e,k in s.grid.get((i,j),()):
                    Q=s.E[e][5];a,b=Q[k],Q[k+1];dx,dy=b[0]-a[0],b[1]-a[1];l=dx*dx+dy*dy
                    t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/l)) if l else 0;d=math.hypot(a[0]+dx*t-x,a[1]+dy*t-y)
                    if d<=r and(e not in best or d<best[e][0]):best[e]=(d,e,s.E[e][6][k]+math.sqrt(l)*t)
        return sorted(best.values())[:limit]
    def bend(s,e,f):
        """Czy z krawędzi e da się wjechać w f bez zawracania na rozjeździe."""
        A,B=s.E[e][5],s.E[f][5];a,b=A[-2],A[-1];c,d=B[0],B[1];return (b[0]-a[0])*(d[0]-c[0])+(b[1]-a[1])*(d[1]-c[1])>.25*math.hypot(b[0]-a[0],b[1]-a[1])*math.hypot(d[0]-c[0],d[1]-c[1])
    def reach(s,node,limit,via=None):
        """Najkrótsze drogi z węzła (koszt, długość, poprzednia krawędź); wynik pamiętamy, bo trasy się powtarzają."""
        key=(node,via) if s.free else node;old=s.memo.get(key)
        if old and old[0]>=limit:return old[1]
        D={node:(0.0,0.0,None)};H=[(0.0,0.0,node)];done=set()
        while H:
            c,l,n=heapq.heappop(H)
            if n in done:continue
            done.add(n)
            was=D[n][2] if D[n][2] is not None else via
            for e in s.out.get(n,()):
                if s.free and was is not None and not s.bend(was,e):continue
                E=s.E[e];nc,nl=c+E[2]*E[3],l+E[2]
                if nl<=limit and(E[1] not in D or nc<D[E[1]][0]):D[E[1]]=(nc,nl,e);heapq.heappush(H,(nc,nl,E[1]))
        if s.size>3000000:s.memo.clear();s.size=0
        s.size+=len(D)
        s.memo[key]=(limit,D);return D
    def path(s,D,node,to):
        out=[]
        while to!=node:e=D[to][2];out.append(e);to=s.E[e][0]
        return out[::-1]
def cut(net,e,a,b):
    """Punkty krawędzi między odległościami a i b (w stopniach)."""
    P,Q,C=net.E[e][4:7]
    def at(d):
        i=1
        while i<len(C)-1 and C[i]<d:i+=1
        t=max(0,min(1,(d-C[i-1])/((C[i]-C[i-1]) or 1)));return (P[i-1][0]+(P[i][0]-P[i-1][0])*t,P[i-1][1]+(P[i][1]-P[i-1][1])*t)
    return [at(a)]+[P[i] for i in range(len(C)) if a<C[i]<b]+[at(b)]
def dist(a,b):return math.hypot((a[0]-b[0])*KX,(a[1]-b[1])*KY)
def match(net,line,radius=32,sigma=7.0,beta=14.0):
    """Zwraca (punkty, udział długości bez dopasowania)."""
    pts=[line[0]]
    for p in line[1:]:
        if dist(pts[-1],p)>=18:pts.append(p)
    if dist(pts[-1],line[-1])>1 and len(pts)>1:pts[-1]=line[-1]
    obs=[(p,net.near(p,radius)) for p in pts];obs=[(p,c) for p,c in obs if c]
    if len(obs)<2:return [tuple(p) for p in line],1.0
    runs=[];cost=[(d/sigma)**2/2 for d,_,_ in obs[0][1]];back=[[(None,None)]*len(cost)];start=0
    def finish(end,cost,back):
        i=min(range(len(cost)),key=cost.__getitem__);chain=[]
        for k in range(end,start-1,-1):
            prev,how=back[k-start][i];chain.append((k,obs[k][1][i],how))
            if prev is None:break
            i=prev
        runs.append(chain[::-1])
    for k in range(1,len(obs)):
        (p,A),(q,B)=obs[k-1],obs[k];g=dist(p,q);limit=300*2**max(0,math.ceil(math.log2((g*1.6+230)/300)));new=[];bk=[]
        for d,e,x in B:
            E=net.E[e];best=(math.inf,None,None)
            for i,(_,f,y) in enumerate(A):
                if cost[i]==math.inf:continue
                F=net.E[f]
                if e==f and x>=y-3:l=c=max(0,x-y);c*=E[3];how=()
                else:
                    D=net.reach(F[1],limit,f);r=D.get(E[0])
                    if not r:continue
                    if net.free and not(E[0]==F[1] and E[1]==F[0]) and not net.bend(f if r[2] is None else r[2],e):continue
                    l=F[2]-y+r[1]+x;c=(F[2]-y)*F[3]+r[0]+x*E[3];how=(F[1],E[0],limit,f)
                    # zawrócenie w miejscu: tylko na końcówkach tramwajów i pociągów, autobus prawie nigdy
                    if E[0]==F[1] and E[1]==F[0] and abs(E[2]-F[2])<.5:c+=120 if net.free else 250
                v=cost[i]+abs(l-g)/beta+max(0,c-l)/90
                if v<best[0]:best=(v,i,how)
            new.append(best[0]+(d/sigma)**2/2);bk.append((best[1],best[2]))
        if min(new)==math.inf:
            finish(k-1,cost,back);start=k;cost=[(d/sigma)**2/2 for d,_,_ in B];back=[[(None,None)]*len(B)]
        else:cost=new;back.append(bk)
    finish(len(obs)-1,cost,back)
    out=[];lost=0.0
    for R in runs:
        part=[];(k,(d,e,x),_)=R[0];last=(e,x)
        if len(R)==1:part=[cut(net,e,x,x)[0]]
        for k,(d,e,x),how in R[1:]:
            f,y=last
            if how==():part+=cut(net,e,min(x,y),x)
            else:
                part+=cut(net,f,y,net.E[f][2])
                D=net.reach(how[0],how[2],how[3])
                for m in net.path(D,*how[:2]):part+=net.E[m][4]
                part+=cut(net,e,0,x)
            last=(e,x)
        if out and part:lost+=dist(out[-1],part[0])
        out+=part
    # początek i koniec bez sieci w pobliżu
    for end,q in((0,line[0]),(-1,line[-1])):
        g=dist(out[end],q)
        if g>45:lost+=g;out.insert(0,tuple(q)) if end==0 else out.append(tuple(q))
    clean=[out[0]]
    for p in out[1:]:
        if dist(p,clean[-1])>.3:clean.append(p)
    total=sum(dist(a,b) for a,b in zip(clean,clean[1:])) or 1
    return clean,lost/total
def thin(P,tol):
    """Douglas-Peucker w metrach."""
    if len(P)<3:return P
    keep={0,len(P)-1};todo=[(0,len(P)-1)]
    while todo:
        a,b=todo.pop();ax,ay,bx,by=P[a][0]*KX,P[a][1]*KY,P[b][0]*KX,P[b][1]*KY;dx,dy=bx-ax,by-ay;l=dx*dx+dy*dy;w,at=0,None
        for i in range(a+1,b):
            x,y=P[i][0]*KX-ax,P[i][1]*KY-ay;t=max(0,min(1,(x*dx+y*dy)/l)) if l else 0;d=math.hypot(x-dx*t,y-dy*t)
            if d>w:w,at=d,i
        if w>tol:keep.add(at);todo+=[(a,at),(at,b)]
    return [P[i] for i in sorted(keep)]
NETS={'d':('d',),'t':('t',),'k':('k','w')}
_net={}
def load(folder,mode,lines):
    """Tylko sieć w pasie ok. 600 m wokół układanych tras: całe województwo nie mieści się w pamięci."""
    ways=[];B=.008;zone=set()
    for P in lines:
        for a,b in zip(P,P[1:]):
            n=int(max(abs(a[0]-b[0]),abs(a[1]-b[1]))/B)+1
            for i in range(n+1):
                x,y=int((a[0]+(b[0]-a[0])*i/n)//B),int((a[1]+(b[1]-a[1])*i/n)//B);zone.update((x+u,y+v) for u in(-1,0,1) for v in(-1,0,1))
    for f in sorted(os.listdir(folder)):
        if f.endswith('.json.gz'):
            with gzip.open(os.path.join(folder,f),'rt') as h:ways+=[w for w in json.load(h) if w[0] in NETS[mode] and any((int(p[0]//B),int(p[1]//B)) in zone for p in w[3])]
    return Net(ways,mode!='d')
def work(job):
    key,mode,line=job
    try:
        P,lost=match(_net[mode],line,**({'radius':150,'sigma':35.0,'beta':60.0} if mode=='k' else {'radius':30,'sigma':6.0} if mode=='t' else {}))
        return key,[[round(x,6),round(y,6)] for x,y in thin(P,.8 if mode=='d' else .4)],round(lost,3)
    except Exception as e:return key,None,repr(e)
def name(mode,line):return hashlib.sha1((VERSION+mode+json.dumps([[round(v,5) for v in p] for p in line])).encode()).hexdigest()[:16]
def match_all(shapes,folder,store,feed=''):
    """shapes: {id:(rodzaj,punkty)}; cache: {skrót:[punkty,strata]}. Zwraca {id:punkty} dla tras, które udało się ułożyć."""
    cache=store.setdefault(feed,{});keys={k:name(m,P) for k,(m,P) in shapes.items() if len(P)>1};jobs={}
    for k,h in keys.items():
        if h not in cache:jobs[h]=(h,*shapes[k])
    print(f'trasy: {len(keys)}, nowych {len(jobs)}',flush=True)
    for mode in NETS:
        J=[j for j in jobs.values() if j[1]==mode]
        if not J:continue
        _net[mode]=load(folder,mode,[j[2] for j in J]);print(mode,'krawędzi',len(_net[mode].E),'tras',len(J),flush=True)
        # trasy tej samej linii leżą obok siebie, więc dzielimy na duże porcje: pamięć dróg działa lepiej
        with multiprocessing.get_context('fork').Pool(int(os.environ.get('TRASY_PROC') or os.cpu_count())) as pool:
            for h,P,lost in pool.imap_unordered(work,J,chunksize=24):
                if P is None:print('błąd',h,lost)
                else:cache[h]=[P,lost]
        del _net[mode]
    for h in set(cache)-set(keys.values()):del cache[h] # nieużywane już trasy
    good={k:cache[h][0] for k,h in keys.items() if h in cache and cache[h][1]<.25}
    bad=[round(cache[h][1],2) for h in keys.values() if h in cache and cache[h][1]>=.02]
    print(f'ułożone {len(good)} z {len(keys)}; z luką ponad 2%: {len(bad)}, pominięte {len(keys)-len(good)}',flush=True)
    return good
