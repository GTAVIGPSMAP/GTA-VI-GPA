import type { Congestion, LngLat, Route } from '../contracts/route.ts';
import { cumulative, pointAt } from '../geo.ts';

export const TRAFFIC_COLORS: Record<Congestion, string> = { unknown: '#FF4FD8', low: '#FF4FD8', moderate: '#FFB347', heavy: '#FF5E5B', severe: '#9B1C31' };

function slice(geometry: LngLat[], cum: number[], from: number, to: number): LngLat[] {
  return [pointAt(geometry, cum, from).point, ...geometry.filter((_, i) => cum[i] > from && cum[i] < to), pointAt(geometry, cum, to).point];
}
/** GeoJSON dla warstwy linii: kolor z `properties.color`; roboty drogowe z `kind: 'roadwork'` (linia przerywana). */
export function trafficGeoJson(route: Route) {
  const cum = cumulative(route.geometry);
  const feature = (from: number, to: number, properties: object) =>
    ({ type: 'Feature' as const, properties, geometry: { type: 'LineString' as const, coordinates: slice(route.geometry, cum, from, to) } });
  return {
    type: 'FeatureCollection' as const,
    features: [
      ...route.traffic.map((t) => feature(t.fromAlong, t.toAlong, { kind: 'traffic', color: TRAFFIC_COLORS[t.congestion] })),
      ...route.roadWorks.map((w) => feature(w.fromAlong, w.toAlong, { kind: 'roadwork', color: w.closed ? '#9B1C31' : '#FFD400', description: w.description ?? '' })),
    ],
  };
}
