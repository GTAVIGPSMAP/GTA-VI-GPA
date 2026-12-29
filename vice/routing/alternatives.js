/** Różnica czasu względem wybranej trasy, np. „−4 min”. */
export function alternatives(current, others) {
    return others.map((route) => {
        const deltaS = route.durationS - current.durationS, min = Math.round(deltaS / 60);
        return { route, deltaS, label: min === 0 ? 'podobny czas' : `${min < 0 ? '−' : '+'}${Math.abs(min)} min` };
    }).sort((a, b) => a.deltaS - b.deltaS);
}
/** Po drodze proponujemy zmianę dopiero przy zysku ≥ 3 min i ≥ 5%. */
export const worthSwitching = (remainingS, candidateS) => remainingS - candidateS >= 180 && (remainingS - candidateS) / remainingS >= 0.05;
