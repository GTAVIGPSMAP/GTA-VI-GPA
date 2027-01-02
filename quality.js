// Dobór rozdzielczości i detali do możliwości telefonu. Czysta logika; mierzy odstęp klatek i opóźnienie karty graficznej.
// Każde obniżenie jest próbą: jeśli nie przyspieszyło obrazu (telefon sam ogranicza klatki, wąskim gardłem jest procesor), wracamy do ostrego.
export function createQuality(levels,{start=1,slowMs=38,fastMs=22,gpuMs=70,downMs=2500,upMs=25000}={}){
  let min=0,pinned=null,level=Math.max(0,Math.min(levels.length-1,start)),avg=16,gpu=0,slow=0,quick=0,block=0,trial=null,futile=0;
  return {
    get level(){return level},get value(){return levels[level]},get avg(){return avg},get gpu(){return gpu},
    /** Najniższy dozwolony numer poziomu (oszczędzanie baterii). */
    floor(n){min=Math.min(n,levels.length-1);if(level<min)level=min},
    /** Poziom wybrany ręcznie; null = automat. */
    pin(n){pinned=n==null?null:Math.max(0,Math.min(levels.length-1,n));trial=null;slow=quick=0;if(pinned!==null)level=Math.max(min,pinned)},
    get pinned(){return pinned},
    latency(ms){gpu+=(Math.min(400,ms)-gpu)*.25},
    /** Średnia klatka, przy której obniżanie nic nie dało; 0 = nie było takiej próby. */
    get futile(){return futile},
    /** Zwraca true, gdy poziom się zmienił. */
    frame(ms,hold=false){ // hold: wczytywanie miasta; wolne klatki mówią wtedy o pobieraniu, nie o możliwościach telefonu
      if(ms>250)return false; // pojedyncza przerwa, np. powrót do karty
      avg+=(ms-avg)*.05;block=Math.max(0,block-ms);if(pinned!==null)return false;if(hold){trial=null;slow=quick=0;return false}
      if(trial){ // pierwsze 1,5 s po zmianie to przebudowa obrazu, potem 3,5 s pomiaru
        trial.t+=ms;if(trial.t>1500){trial.sum+=ms;trial.n++}if(trial.t<5000)return false;
        const mean=trial.sum/Math.max(1,trial.n),helped=mean<trial.avg*.88||trial.gpu>gpuMs&&gpu<trial.gpu*.8,from=trial.from,was=trial.avg;trial=null;slow=quick=0;avg=mean;
        if(helped){block=180000;return false}
        futile=was;level=Math.max(min,from);return true;
      }
      if(avg>slowMs||gpu>gpuMs){slow+=ms;quick=0}else if(avg<fastMs&&gpu<gpuMs*.5){quick+=ms;slow=0}else slow=quick=0;
      if(slow>downMs&&level<levels.length-1&&(!futile||avg>futile*1.4)){trial={from:level,avg,gpu,t:0,sum:0,n:0};level++;slow=quick=0;return true}
      if(quick>upMs&&!block&&level>min){level--;slow=quick=0;return true}
      return false;
    }
  };
}
