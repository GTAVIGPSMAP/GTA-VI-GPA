import type { Route } from '../contracts/route.ts';

export interface Alternative { route: Route; deltaS: number; label: string }
/** Różnica czasu względem wybranej trasy, np. „−4 min”. */
export function alternatives(current: Route, others: Route[]): Alternative[] {
  return others.map((route) => {
    const deltaS = route.durationS - current.durationS, min = Math.round(deltaS / 60);
    return { route, deltaS, label: min === 0 ? 'podobny czas' : `${min < 0 ? '−' : '+'}${Math.abs(min)} min` };
  }).sort((a, b) => a.deltaS - b.deltaS);
}
/** Po drodze proponujemy zmianę dopiero przy zysku ≥ 3 min i ≥ 5%. */
export const worthSwitching = (remainingS: number, candidateS: number): boolean =>
  remainingS - candidateS >= 180 && (remainingS - candidateS) / remainingS >= 0.05;
