// Faktury materiałów ze zdjęć (ambientCG, CC0): tynk, cegła, beton, dachówka, asfalt, bruk, trawa.
// assets/materialy.jpg: na warstwę dwa kafle 512×512 obok siebie: jasność i wysokość. Z wysokości liczymy tu nachylenie powierzchni.
// Wynik: R jasność (128 = bez zmiany), G i B nachylenie, A wysokość. Kolor zawsze pochodzi z danych, nie ze zdjęcia materiału.
import * as THREE from 'three';
export const MAT={tynk:0,tynk2:1,cegla:2,cegla2:3,beton:4,dach:5,asfalt:6,asfalt2:7,bruk:8,trawa:9};
const COUNT=10,N=512,BUMP=[2.2,2.2,3,3,2,5,2.2,1.2,3.5,2.2];
const neutral=()=>{const t=new THREE.DataArrayTexture(new Uint8Array([128,128,128,128]),1,1,1);t.needsUpdate=true;return t};
/** Wspólne uniformy wszystkich miast; do czasu wczytania pliku faktura jest obojętna. */
export const materialUniforms={mats:{value:neutral()},matsOn:{value:0}};
/** Jeden kafel: lum i h to tablice n×n, wiersz 0 na dole. Nachylenie = minus gradient wysokości; zawija się na krawędziach. */
export function packLayer(lum,h,n,bump,out,at=0){
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,r=y*n+(x+1)%n,l=y*n+(x+n-1)%n,d=((y+1)%n)*n+x,u=((y+n-1)%n)*n+x,o=at+i*4,c=v=>Math.max(0,Math.min(255,Math.round(v)));
    out[o]=c(lum[i]);out[o+1]=c(128-(h[r]-h[l])*bump);out[o+2]=c(128-(h[d]-h[u])*bump);out[o+3]=c(h[i]);
  }
}
let job=null;
/** Wczytuje faktury raz, w tle; przy błędzie zostaje gładki wygląd i następne miasto próbuje ponownie. */
export function loadMaterials(url='./assets/materialy.jpg?v=m1'){
  return job||=(async()=>{
    const img=new Image();img.src=url;await img.decode();
    const c=document.createElement('canvas');c.width=N*2;c.height=N;const x=c.getContext('2d',{willReadFrequently:true}),data=new Uint8Array(N*N*4*COUNT),lum=new Uint8Array(N*N),h=new Uint8Array(N*N);
    for(let k=0;k<COUNT;k++){
      x.drawImage(img,0,k*N,N*2,N,0,0,N*2,N);const d=x.getImageData(0,0,N*2,N).data;
      for(let j=0;j<N;j++)for(let i=0;i<N;i++){const s=(N-1-j)*N*2+i;lum[j*N+i]=d[s*4];h[j*N+i]=d[(s+N)*4]} // wiersz 0 = dół kafla
      packLayer(lum,h,N,BUMP[k],data,k*N*N*4);
      await new Promise(f=>setTimeout(f,0)); // po jednej warstwie na klatkę
    }
    const t=new THREE.DataArrayTexture(data,N,N,COUNT);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    materialUniforms.mats.value=t;materialUniforms.matsOn.value=1;return true;
  })().catch(()=>{job=null;return false});
}
/** GLSL: mat(warstwa, metry, rozmiar kafla w metrach). xy = nachylenie, z = mnożnik jasności, w = wysokość 0–1. */
export const MATS=`uniform highp sampler2DArray mats;uniform float matsOn;
  vec4 mat(float k,vec2 m,vec2 size){vec4 t=texture(mats,vec3(m/size,k));return vec4((t.gb-.502)*2.0,t.r*1.992,t.a);}
`;
