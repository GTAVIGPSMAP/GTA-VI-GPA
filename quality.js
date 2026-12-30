// Dobór rozdzielczości i detali do możliwości telefonu. Czysta logika; mierzy odstęp klatek i opóźnienie karty graficznej.
export function createQuality(levels,{start=1,slowMs=38,fastMs=22,gpuMs=70,downMs=2500,upMs=25000}={}){
  let min=0,level=Math.max(0,Math.min(levels.length-1,start)),avg=16,gpu=0,slow=0,quick=0,block=0;
  return {
    get level(){return level},get value(){return levels[level]},get avg(){return avg},get gpu(){return gpu},
    /** Najniższy dozwolony numer poziomu (oszczędzanie baterii). */
    floor(n){min=Math.min(n,levels.length-1);if(level<min)level=min},
    latency(ms){gpu+=(Math.min(400,ms)-gpu)*.25},
    /** Zwraca true, gdy poziom się zmienił. */
    frame(ms){
      if(ms>250)return false; // pojedyncza przerwa, np. powrót do karty
      avg+=(ms-avg)*.05;block=Math.max(0,block-ms);
      if(avg>slowMs||gpu>gpuMs){slow+=ms;quick=0}else if(avg<fastMs&&gpu<gpuMs*.5){quick+=ms;slow=0}else slow=quick=0;
      if(slow>downMs&&level<levels.length-1){level++;slow=quick=0;gpu=0;avg=(slowMs+fastMs)/2;block=180000;return true} // po zwolnieniu przez 3 min nie próbujemy wyżej
      if(quick>upMs&&!block&&level>min){level--;slow=quick=0;return true}
      return false;
    }
  };
}
