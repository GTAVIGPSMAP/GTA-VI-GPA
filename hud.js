// Mikroanimacje HUD: liczba prędkości przechodzi płynnie, dystans delikatnie pulsuje tuż przed manewrem.
export function createCounter(el,{raf=requestAnimationFrame,ms=420}={}){
  let shown=+el.textContent||0,from=shown,to=shown,at=0,on=false;
  const calm=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const step=now=>{at||=now;const t=Math.min(1,(now-at)/ms),v=Math.round(from+(to-from)*(1-(1-t)*(1-t)));if(v!==shown){shown=v;el.textContent=v}if(t<1)raf(step);else on=false};
  return v=>{
    if(v===to)return;to=v;
    if(calm()||Math.abs(to-shown)>25||globalThis.document?.hidden){shown=to;el.textContent=to;return} // duży skok (start, tunel) pokazujemy od razu
    from=shown;at=0;if(!on){on=true;raf(step)}
  };
}
/** Poniżej 100 m przed manewrem w czasie jazdy. */
export const nearTurn=(toTurn,driving)=>!!driving&&toTurn<100&&toTurn>4;
