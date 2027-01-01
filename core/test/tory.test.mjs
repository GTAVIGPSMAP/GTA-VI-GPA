// tory: nasyp przy wiadukcie, przejazd na ziemi, szyny w jezdni, słupy poza torami; serwerowe układanie tras na ulicach
import test from 'node:test';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {dense,trackHeights,drawTracks,trackPoints} from '../../tory.js';
const mesher=()=>({n:0,dy:0,boxes:[],quad(...q){this.n++;for(const p of q.slice(0,4))assert.ok(p.every(Number.isFinite))},box(x,z){this.boxes.push([x,z])},prism(){this.n++}});
test('tor wspina się na wiadukt i schodzi do ziemi na przejeździe',()=>{
  const D=dense([[0,0],[400,0]],5),t=[{D}];trackHeights(t,[[[400,0],5]],p=>Math.abs(p[0]-300)<4);
  assert.ok(D.at(-1)[3]>4.9);assert.ok(D[0][3]<.01);assert.ok(D.find(p=>Math.abs(p[0]-300)<2.6)[3]<.2);assert.ok(D.find(p=>Math.abs(p[0]-350)<6)[3]>1);
  for(let i=1;i<D.length;i++)assert.ok(Math.abs(D[i][3]-D[i-1][3])<=.56);
});
test('dwa tory tramwajowe: słupy na zewnątrz, w jezdni bez podsypki',()=>{
  const big=mesher(),small=mesher(),XZ=(a,b)=>[a,b],list=[['t',{},[[0,0],[200,0]]],['t',{},[[0,3],[200,3]]]];
  const s=drawTracks(list,{XZ,big,small:()=>small,street:()=>false,house:()=>false});
  assert.equal(s.tory,2);assert.ok(s.slupy>6);assert.ok(s.podklady>300);for(const [,z] of small.boxes)assert.ok(z<.1||z>2.9,'słup między torami '+z);
  assert.ok(s.near([50,.4]).d<3);assert.equal(s.near([50,60]),null);
  const q=drawTracks(list,{XZ,big:mesher(),small:()=>mesher(),street:()=>true,house:()=>false});assert.equal(q.podklady,0);assert.equal(q.slupy,0);
});
test('tunel i wiadukt pomijamy, punkty kafla obejmują długi prosty odcinek',()=>{
  const s=drawTracks([['k',{u:1},[[0,0],[50,0]]],['k',{b:1},[[0,0],[50,0]]]],{XZ:(a,b)=>[a,b],big:mesher(),small:()=>mesher(),street:()=>false,house:()=>false});assert.equal(s.tory,0);
  assert.equal(trackPoints(['t',{},[[0,0],[1,0]]]).length,5);
});
test('trasa kursu omija kwartał i nie jedzie pod prąd',()=>{
  const dir=fileURLToPath(new URL('../../scripts',import.meta.url));
  const out=execFileSync('python3',['-B','-c',`
import sys,json;sys.path.insert(0,${JSON.stringify(dir)});import trasy
g=lambda x,y:[18.6+x/trasy.KX,50.2+y/trasy.KY]
# kwartał 200x200 m; górna ulica jednokierunkowa na wschód
ways=[['d',1,0,[g(-200,0),g(0,0),g(200,0),g(400,0)]],['d',1,0,[g(0,0),g(0,200)]],['d',1,0,[g(200,0),g(200,200)]],['d',1,1,[g(0,200),g(200,200)]]]
P,lost=trasy.match(trasy.Net(ways),[g(-180,3),g(-20,2),g(3,60),g(3,190),g(195,203),g(203,60),g(380,-3)])
Q,l2=trasy.match(trasy.Net(ways),[g(197,20),g(203,190),g(4,197),g(-3,20)])
print(json.dumps([[[round((x-18.6)*trasy.KX),round((y-50.2)*trasy.KY)] for x,y in R] for R in(P,Q)]+[lost,l2]))`],{encoding:'utf8'}),[P,Q,lost]=JSON.parse(out);
  assert.equal(lost,0);for(const c of [[0,0],[0,200],[200,200],[200,0]])assert.ok(P.some(p=>Math.hypot(p[0]-c[0],p[1]-c[1])<2),'brak rogu '+c);
  for(let i=1;i<P.length;i++)assert.ok(Math.abs(P[i][0]-P[i-1][0])<2||Math.abs(P[i][1]-P[i-1][1])<2,'skrót przez kwartał');
  const west=Q.some((p,i)=>i&&p[1]>198&&Q[i-1][1]>198&&p[0]<Q[i-1][0]-5&&p[0]>2&&p[0]<198);assert.ok(!west,'pod prąd');
});
