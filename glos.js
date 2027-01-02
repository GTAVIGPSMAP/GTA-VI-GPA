// Nagrane głosy lektora (męski, damski). Komunikat składa się z gotowych nagrań, więc działa bez internetu i bez opłat za każde słowo.
// Nagrania robi właściciel na stronie narzedzia/glos.html (ElevenLabs, jego konto). Plik: „GLO1”, długość JSON, JSON {nazwa, t:{tekst:[od, ile]}}, dźwięki mp3.
const DO=['skręć w lewo','skręć w prawo','skręć lekko w lewo','skręć lekko w prawo','skręć ostro w lewo','skręć ostro w prawo','na końcu drogi skręć w lewo','na końcu drogi skręć w prawo','na rondzie skręć w lewo','na rondzie skręć w prawo','jedź prosto','na rondzie jedź prosto','wjedź w lewo','wjedź w prawo','zjedź w lewo','zjedź w prawo','włącz się do ruchu w lewo','włącz się do ruchu w prawo','trzymaj się lewej strony','trzymaj się prawej strony','zawróć','zjedź z ronda','wjedź na rondo',
  ...['pierwszym','drugim','trzecim','czwartym','piątym','szóstym'].map(s=>`na rondzie zjedź ${s} zjazdem`),'cel podróży','cel podróży będzie po lewej stronie','cel podróży będzie po prawej stronie','przystanek','przystanek będzie po lewej stronie','przystanek będzie po prawej stronie'];
const LANE=['zajmij drugi pas od lewej','zajmij drugi pas od prawej','zajmij jeden ze środkowych pasów','zajmij lewy pas','zajmij prawy pas','zajmij środkowy pas',...['dwóch','trzech'].flatMap(n=>['lewych','prawych'].map(s=>`jedź jednym z ${n} ${s} pasów`))];
const ROADS=['A1','A2','A4','A6','A8','A18','S1','S2','S3','S5','S6','S7','S8','S10','S11','S12','S14','S17','S19','S22','S51','S52','S61','S74','S79','S86'];
const kmWord=k=>{const t=k%10,h=k%100;return t>1&&t<5&&!(h>11&&h<15)?'kilometry':'kilometrów'};
/** Wszystkie nagrania, z których składają się komunikaty. */
export function phrases(){
  const m=[10,20,30,40,50,60,70,80,90,100,150,200,250,300,350,400,450,500,550,600,650,700,750,800,850,900].map(v=>`za ${v} metrów`),k=['za kilometr','za półtora kilometra','za dwa kilometry','za dwa i pół kilometra','za trzy kilometry',...[2,3,4,5].map(v=>`za ${v} ${kmWord(v)}`)];
  return [...new Set([...m,...k,...DO,...LANE,'potem od razu',...ROADS.map(r=>'na '+r),'jedź prosto przez',...Array.from({length:49},(_,i)=>`${i+2} ${kmWord(i+2)}`),
    'fotoradar','odcinkowy pomiar prędkości','początek odcinkowego pomiaru prędkości','koniec odcinkowego pomiaru prędkości','zwolnij','twoja średnia',...Array.from({length:12},(_,i)=>`ograniczenie ${30+i*10}`),...Array.from({length:8},(_,i)=>`zalecane ${30+i*10}`),
    'kamera na światłach','uwaga, wypadek','uwaga, zagrożenie na drodze','roboty drogowe','zwężenie jezdni','droga zamknięta','zgłoszona kontrola drogowa','auto na poboczu','zgłoszony korek','ostry zakręt','przejazd kolejowy','dziura w drodze','uwaga, zakaz dla twojego pojazdu','uwaga, ograniczenie dla ciężarówek',
    'jesteś na miejscu','lektor włączony','jest szybsza trasa'])];
}
const words=s=>s.toLowerCase().replace(/[„”"]/g,'').split(/[\s,.:;]+/).filter(Boolean);
/**
 * Komunikat → lista nagrań albo null, gdy bez syntezatora nie da się go powiedzieć.
 * Nazwy ulic i miast nie mają nagrań: opuszczamy je, bo widać je na ekranie, a manewr pozostaje pełny.
 */
export function clipsFor(text,have){
  const index=clipsFor.index?.have===have?clipsFor.index:clipsFor.index={have,max:0,map:new Map()};
  if(!index.max)for(const p of have){const w=words(p);index.map.set(w.join(' '),p);index.max=Math.max(index.max,w.length)}
  const out=[];let first=true;
  for(const part of text.split(/[,.:](?=\s|$)/)){
    const w=words(part);if(!w.length)continue;let i=0,got=0;
    while(i<w.length){let n=Math.min(index.max,w.length-i),hit=null;for(;n>0&&!hit;n--)hit=index.map.get(w.slice(i,i+n).join(' '));if(!hit)break;out.push(hit);i+=words(hit).length;got++}
    if(i<w.length){ // końcówka bez nagrania: wolno ją pominąć tylko, gdy to nazwa albo numer drogi
      const road=got&&w[i]==='na',name=!first&&!got;if(!road&&!name)return null;
    }
    first=false;
  }
  return out.length?out:null;
}
/** „Uwaga, wypadek” ma przecinek w środku nagrania, więc łączymy je przed dzieleniem. */
export const joined=t=>t.replace(/^Uwaga, /,'Uwaga ').replace(/^uwaga, /,'uwaga ');
export function encodeVoice(name,clips){
  const t={};let at=0;for(const [k,b] of clips){t[k]=[at,b.byteLength];at+=b.byteLength}
  const j=new TextEncoder().encode(JSON.stringify({nazwa:name,t})),out=new Uint8Array(8+j.length+at);out.set([71,76,79,49]);new DataView(out.buffer).setUint32(4,j.length,true);out.set(j,8);at=8+j.length;for(const [,b] of clips){out.set(new Uint8Array(b),at);at+=b.byteLength}
  return out.buffer;
}
export function decodeVoice(buf){
  const u=new Uint8Array(buf);if(String.fromCharCode(...u.subarray(0,4))!=='GLO1')throw Error('To nie jest plik z głosem');
  const n=new DataView(buf).getUint32(4,true),j=JSON.parse(new TextDecoder().decode(u.subarray(8,8+n))),o=8+n;return {name:j.nazwa,keys:Object.keys(j.t),clip:k=>buf.slice(o+j.t[k][0],o+j.t[k][0]+j.t[k][1])};
}
/** Odtwarzacz: sygnały i nagrania przez WebAudio (iPhone pozwala grać dopiero po dotknięciu ekranu). */
export function createSound({Ctx=globalThis.AudioContext||globalThis.webkitAudioContext}={}){
  let ctx=null,voice=null,have=null,free=0,live=[];const ready=new Map();
  const unlock=()=>{try{ctx??=new Ctx();ctx.resume()}catch(e){}};
  const ok=()=>ctx?.state==='running';
  const stop=()=>{for(const s of live)try{s.stop()}catch(e){}live=[];free=0};
  async function buffer(k){if(!ready.has(k))ready.set(k,ctx.decodeAudioData(voice.clip(k)).catch(e=>{ready.delete(k);throw e}));return ready.get(k)}
  return {
    unlock,stop,get name(){return voice?.name||''},
    use(v){stop();ready.clear();voice=v;have=v?new Set(v.keys):null},
    /** Sygnał fotoradaru: trzy krótkie, wysokie piknięcia. Zwraca czas trwania w sekundach. */
    chime(){if(!ok())return 0;const t0=Math.max(ctx.currentTime,free);for(let i=0;i<3;i++){const o=ctx.createOscillator(),g=ctx.createGain(),t=t0+i*.17;o.type='triangle';o.frequency.value=1480;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32,t+.01);g.gain.setValueAtTime(.32,t+.08);g.gain.linearRampToValueAtTime(0,t+.11);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.12)}free=t0+.62;return free-ctx.currentTime},
    /** true, gdy komunikat poszedł z nagrań; false: niech powie go syntezator. */
    say(text,queue){
      if(!voice||!ok())return false;const list=clipsFor(joined(text),have);if(!list)return false;if(!queue)stop();
      const turn=live;Promise.all(list.map(buffer)).then(B=>{if(turn!==live)return;let t=Math.max(ctx.currentTime+.02,free);for(const b of B){const s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);s.start(t);live.push(s);t+=b.duration-.04}free=t+.25}).catch(()=>{});return true;
    }
  };
}
