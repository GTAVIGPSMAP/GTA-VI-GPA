export const limitAt = (limits, along) => limits.find((s) => along >= s.fromAlong && along < s.toAlong)?.kmh ?? null;
/** Wygładzanie i histereza, żeby licznik nie migał i nie piszczał przy każdym skoku GPS. */
export function createSpeedometer(options = { toleranceKmh: 5, beepEveryMs: 8000 }) {
    let smooth = 0, level = 'ok', lastBeep = -Infinity;
    return function read(speedMps, limit, now) {
        const raw = speedMps < 0.8 ? 0 : speedMps * 3.6;
        smooth = raw === 0 ? 0 : smooth + (raw - smooth) * 0.5;
        const kmh = Math.round(smooth), previous = level;
        if (limit === null)
            level = 'ok';
        else if (kmh > limit + options.toleranceKmh)
            level = 'over';
        else if (kmh > limit)
            level = level === 'over' ? 'over' : 'warn';
        else
            level = 'ok';
        const beep = level === 'over' && (previous !== 'over' || now - lastBeep >= options.beepEveryMs);
        if (beep)
            lastBeep = now;
        return { kmh, limit, level, pulse: level === 'over', beep };
    };
}
