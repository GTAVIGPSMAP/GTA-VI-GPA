import type { BrandedPOI, Fuel } from '../contracts/poi.ts';
import type { LngLat, Route } from '../contracts/route.ts';
import { cumulative, project } from '../geo.ts';

export interface DetourResult { poi: BrandedPOI; aheadM: number; offM: number; detourS: number; estimated: boolean }
/** Czas przejazdu przez punkty; adapter na Mapbox Matrix/Directions, OSRM itp. */
export type TravelTime = (points: LngLat[]) => Promise<number>;

/** Najpierw tani filtr geometryczny, potem dokładny objazd tylko dla kilku najlepszych (limity API). */
export async function detourSearch(input: {
  route: Route; along: number; pois: BrandedPOI[]; travelTime?: TravelTime; position: LngLat; remainingS: number;
  corridorM?: number; limit?: number; fuel?: Fuel;
}): Promise<DetourResult[]> {
  const { route, along, pois, travelTime, position, remainingS, corridorM = 1500, limit = 5, fuel } = input;
  const cum = cumulative(route.geometry);
  const rough = pois.flatMap((poi) => {
    if (fuel && !poi.fuels?.includes(fuel)) return [];
    const at = project(route.geometry, cum, poi.position, along);
    // w linii prostej razy 1,4, tam i z powrotem, 40 km/h
    return at.off <= corridorM && at.along > along ? [{ poi, aheadM: at.along - along, offM: at.off, detourS: (at.off * 2.8) / 11 + 60, estimated: true }] : [];
  }).sort((a, b) => a.detourS - b.detourS || a.aheadM - b.aheadM).slice(0, limit);
  if (!travelTime) return rough;
  const end = route.geometry[route.geometry.length - 1];
  const exact = await Promise.all(rough.map(async (r) => {
    try { return { ...r, detourS: Math.max(0, (await travelTime([position, r.poi.position, end])) - remainingS), estimated: false }; }
    catch { return r; }
  }));
  return exact.sort((a, b) => a.detourS - b.detourS);
}
