import type { SpeedLimitSegment } from '../contracts/route.ts';

export interface MapboxLeg {
  annotation?: { distance?: number[]; maxspeed?: { speed?: number; unit?: string; unknown?: boolean; none?: boolean }[] };
}
/** `annotations=maxspeed,distance` z Directions API → odcinki limitu w metrach trasy. */
export function speedLimitsFromLegs(legs: MapboxLeg[]): SpeedLimitSegment[] {
  const out: SpeedLimitSegment[] = [];
  let along = 0;
  for (const leg of legs) {
    const distance = leg.annotation?.distance ?? [];
    distance.forEach((d, i) => {
      const m = leg.annotation?.maxspeed?.[i];
      const kmh = m?.speed ? Math.round(m.unit === 'mph' ? m.speed * 1.609344 : m.speed) : null;
      const last = out[out.length - 1];
      if (last && last.kmh === kmh) last.toAlong = along + d;
      else out.push({ fromAlong: along, toAlong: along + d, kmh });
      along += d;
    });
  }
  return out;
}
