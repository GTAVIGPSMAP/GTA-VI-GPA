// Przeliczanie faktur materiałów; bez three.js, więc działa też w wątku roboczym (materials-worker.js).
export const COUNT=10,N=512,BUMP=[2.2,2.2,3,3,2,5,2.2,1.2,3.5,2.2];
/** Jeden kafel: lum i h to tablice n×n, wiersz 0 na dole. Nachylenie = minus gradient wysokości; zawija się na krawędziach. */
export function packLayer(lum,h,n,bump,out,at=0){
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,r=y*n+(x+1)%n,l=y*n+(x+n-1)%n,d=((y+1)%n)*n+x,u=((y+n-1)%n)*n+x,o=at+i*4,c=v=>Math.max(0,Math.min(255,Math.round(v)));
    out[o]=c(lum[i]);out[o+1]=c(128-(h[r]-h[l])*bump);out[o+2]=c(128-(h[d]-h[u])*bump);out[o+3]=c(h[i]);
  }
}
/** Warstwa k z obrazka: lewy kafel to jasność, prawy wysokość. x: kontekst 2D o wymiarach 2N×N. */
export function readLayer(x,img,k,data,lum,h){
  x.drawImage(img,0,k*N,N*2,N,0,0,N*2,N);const d=x.getImageData(0,0,N*2,N).data;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const s=(N-1-j)*N*2+i;lum[j*N+i]=d[s*4];h[j*N+i]=d[(s+N)*4]} // wiersz 0 = dół kafla
  packLayer(lum,h,N,BUMP[k],data,k*N*N*4);
}
