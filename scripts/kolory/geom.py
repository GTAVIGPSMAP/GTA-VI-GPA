import json,math,numpy as np,cv2
import sys
D=sys.argv[1];L=json.load(open(D+'/list.json'));B=json.load(open(D+'/bud.json'));X0,Y0=B[0]['ring'][0];KX=math.cos(math.radians(Y0))*111320;KY=111000
m=lambda p:((p[0]-X0)*KX,(p[1]-Y0)*KY)
A=[];E=[];O=[]
for k,b in enumerate(B):
    q=np.array([m(v) for v in b['ring']]);b['q']=q;x,y=q[:,0],q[:,1];b['a']=abs(np.dot(x[:-1],y[1:])-np.dot(x[1:],y[:-1]))/2
    if b['h']<3 and b['a']<60:continue
    for i in range(len(q)-1):A.append(q[i]);E.append(q[i+1]-q[i]);O.append(k)
A=np.array(A);E=np.array(E);O=np.array(O)
def hit(c,a,r=90):
    d=np.array([math.sin(math.radians(a)),math.cos(math.radians(a))]);w=A-np.array(c);den=d[0]*E[:,1]-d[1]*E[:,0]
    with np.errstate(all='ignore'):
        t=(w[:,0]*E[:,1]-w[:,1]*E[:,0])/den;s=(w[:,0]*d[1]-w[:,1]*d[0])/den
    ok=(t>.5)&(t<r)&(s>=0)&(s<=1)
    if not ok.any():return None
    i=np.where(ok)[0][np.argmin(t[ok])];n=np.array([E[i,1],-E[i,0]])/np.hypot(*E[i]);return float(t[i]),int(O[i]),abs(float(n@d))
def inside(c):
    x,y=c;n={}
    a,b=A,A+E;cr=((b[:,1]>y)!=(a[:,1]>y))
    with np.errstate(all='ignore'):xx=E[:,0]*(y-a[:,1])/E[:,1]+a[:,0]
    c2=O[cr&(x<xx)];u,k=np.unique(c2,return_counts=True);return bool((k%2==1).any())
