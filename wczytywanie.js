// Pomiar wczytywania: kiedy od otwarcia strony pojawiły się kolejne rzeczy. Czyste funkcje i mały zapis między odświeżeniami.
export const STEPS=[['kod','Aplikacja uruchomiona'],['mapa','Mapa'],['szkic','Droga i najbliższe domy'],['dane','Komplet danych okolicy'],['miasto','Całe miasto'],['faktury','Faktury ścian i asfaltu']];
export function createMarks(now=()=>performance.now()){
  const at={};return {at,mark(k){at[k]??=Math.round(now())},has:k=>k in at,done:()=>'miasto' in at&&'faktury' in at};
}
const s=ms=>ms==null?'—':(ms/1000).toFixed(1).replace('.',',')+' s';
/** runs: [{at,cpu,level}] w kolejności: bez pamięci, z pamięci. */
export function report(runs,{version='',screen='',system=''}={}){
  const [a,b]=runs,line=([k,n])=>`${n}: ${s(a?.at[k])} / ${s(b?.at[k])}`;
  return [`Test wczytywania: ${version}`,'pierwszy raz / kolejny raz',...STEPS.map(line),`Praca procesora przy mieście: ${s(a?.cpu)} / ${s(b?.cpu)}`,`Dane (ms): ${Object.entries(a?.slow||{}).map(([k,v])=>`${k} ${v}/${b?.slow?.[k]??'—'}`).join(', ')||'—'}`,`Jakość ${b?.level??a?.level??'?'}${(b||a)?.auto===false?' (wybrana ręcznie)':' (automat)'}, ekran ${screen}, iOS ${system||'?'}`].join('\n');
}
