// Dekoder wielokątów z kafla wektorowego (Mapbox Vector Tile 2).
const text=new TextDecoder();
function* fields(b,p,end){ // protobuf: [numer pola, wartość albo zakres bajtów]
  const vi=()=>{let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128}while(c&128);return r};
  while(p<end){
    const k=vi(),n=Math.floor(k/8),w=k&7;
    if(w===0)yield [n,vi()];
    else if(w===2){const l=vi();yield [n,p,p+l];p+=l}
    else if(w===5){yield [n,p,p+4];p+=4}
    else if(w===1){yield [n,p,p+8];p+=8}
    else throw Error('uszkodzony kafel');
  }
}
const ints=(b,p,end)=>{const out=[];while(p<end){let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128}while(c&128);out.push(r)}return out};
const zig=n=>n%2?-(n+1)/2:n/2;
function value(b,p,end){
  const v=new DataView(b.buffer,b.byteOffset);
  for(const [n,x,y] of fields(b,p,end)){
    if(n===1)return text.decode(b.subarray(x,y));
    if(n===2)return v.getFloat32(x,true);
    if(n===3)return v.getFloat64(x,true);
    if(n===4||n===5)return x;
    if(n===6)return zig(x);
    if(n===7)return !!x;
  }
  return null;
}
const area=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return s/2};
/** [{layer, props, rings:[[ [x,y]... ]]}] z warstw, które przejdą want(nazwa); x,y w ułamku kafla, tylko obrysy zewnętrzne. */
export function decodePolygons(buf,want){
  const b=new Uint8Array(buf),out=[];
  for(const [n,p,end] of fields(b,0,b.length)){
    if(n!==3)continue;
    let name='',extent=4096;const keys=[],values=[],feats=[];
    for(const [k,x,y] of fields(b,p,end)){
      if(k===1)name=text.decode(b.subarray(x,y));else if(k===2)feats.push([x,y]);
      else if(k===3)keys.push(text.decode(b.subarray(x,y)));else if(k===4)values.push([x,y]);else if(k===5)extent=x;
    }
    if(!want(name))continue;
    const vals=values.map(([x,y])=>value(b,x,y));
    for(const [f0,f1] of feats){
      let type=0,tags=[],geom=[];
      for(const [k,x,y] of fields(b,f0,f1)){if(k===2)tags=ints(b,x,y);else if(k===3)type=x;else if(k===4)geom=ints(b,x,y)}
      if(type!==3)continue;
      const props={};for(let i=0;i<tags.length;i+=2)props[keys[tags[i]]]=vals[tags[i+1]];
      const rings=[];let x=0,y=0,ring=null;
      for(let i=0;i<geom.length;){
        const c=geom[i++],cmd=c&7,count=c>>3;
        if(cmd===7){if(ring&&ring.length>2&&area(ring)>0)rings.push(ring);ring=null;continue}
        for(let k=0;k<count;k++){x+=zig(geom[i++]);y+=zig(geom[i++]);if(cmd===1)ring=[];ring.push([x/extent,y/extent])}
      }
      if(rings.length)out.push({layer:name,props,rings});
    }
  }
  return out;
}
