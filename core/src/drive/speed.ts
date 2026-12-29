import type { SpeedLimitSegment } from '../contracts/route.ts';

export type SpeedLevel = 'ok' | 'warn' | 'over';
export interface SpeedReading { kmh: number; limit: number | null; level: SpeedLevel; pulse: boolean; beep: boolean }

export const limitAt = (limits: SpeedLimitSegment[], along: number): number | null =>
  limits.find((s) => along >= s.fromAlong && along < s.toAlong)?.kmh ?? null;

/** Wygładzanie i histereza, żeby licznik nie migał i nie piszczał przy każdym skoku GPS. */
export function createSpeedometer(options = { toleranceKmh: 5, beepEveryMs: 8000 }) {
  let smooth = 0, level: SpeedLevel = 'ok', lastBeep = -Infinity;
  return function read(speedMps: number, limit: number | null, now: number): SpeedReading {
    const raw = speedMps < 0.8 ? 0 : speedMps * 3.6;
    smooth = raw === 0 ? 0 : smooth + (raw - smooth) * 0.5;
    const kmh = Math.round(smooth), previous = level;
    if (limit === null) level = 'ok';
    else if (kmh > limit + options.toleranceKmh) level = 'over';
    else if (kmh > limit) level = level === 'over' ? 'over' : 'warn';
    else level = 'ok';
    const beep = level === 'over' && (previous !== 'over' || now - lastBeep >= options.beepEveryMs);
    if (beep) lastBeep = now;
    return { kmh, limit, level, pulse: level === 'over', beep };
  };
}
