import type { BrandedPOI, PoiCategory } from '../contracts/poi.ts';
import type { LngLat } from '../contracts/route.ts';
import { matchBrand } from '../brands/registry.ts';
import { angleDiff, bearing, cumulative, project } from '../geo.ts';

export interface OsmElement {
  type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number };
  geometry?: { lat: number; lon: number }[]; tags?: Record<string, string>;
  bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number };
}
export const poiQuery = ([lng, lat]: LngLat, r = 2500): string => {
  const a = `(around:${r},${lat},${lng})`;
  return `[out:json][timeout:25];(nwr${a}[amenity~"^(fuel|fast_food|charging_station|toilets|restaurant|cafe)$"];nwr${a}[shop~"^(supermarket|convenience|mall)$"];nwr${a}[highway~"^(rest_area|services)$"];nwr${a}[amenity=parking][hgv~"^(yes|designated)$"];);out geom 700;`;
};
/** Postoje w korytarzu trasy: bez zwykłych sklepików i restauracji bez marki, żeby odpowiedź była mała. */
export const corridorQuery = (line: LngLat[], r = 1500): string => {
  const a = `(around:${r},${line.map((p) => `${p[1].toFixed(5)},${p[0].toFixed(5)}`).join(',')})`;
  return `[out:json][timeout:25];(nwr${a}[amenity=fuel];nwr${a}[amenity~"^(fast_food|restaurant|cafe)$"][brand];nwr${a}[shop~"^(mall|supermarket)$"];nwr${a}[highway~"^(rest_area|services)$"];nwr${a}[amenity=charging_station][capacity];nwr${a}[amenity=parking][hgv~"^(yes|designated)$"];);out geom 900;`;
};
const category = (t: Record<string, string>): PoiCategory | null =>
  t.amenity === 'fuel' ? 'fuel' : t.amenity === 'parking' ? (/^(yes|designated)$/.test(t.hgv ?? '') && !/^(no|private)$/.test(t.access ?? '') ? 'truck_parking' : null) : t.amenity === 'fast_food' ? 'fast_food' : t.amenity === 'charging_station' ? 'ev_charger'
    : t.amenity === 'toilets' ? 'toilet' : t.amenity === 'restaurant' ? 'restaurant' : t.amenity === 'cafe' ? 'cafe' : t.shop === 'mall' ? 'mall'
    : t.highway === 'rest_area' || t.highway === 'services' ? 'rest_area' : t.shop === 'supermarket' || t.shop === 'convenience' ? 'grocery' : null;
const NAMES: Record<PoiCategory, string> = { fuel: 'Stacja paliw', grocery: 'Sklep', fast_food: 'Fast food', ev_charger: 'Ładowarka EV', toilet: 'Toaleta', mall: 'Galeria handlowa', restaurant: 'Restauracja', cafe: 'Kawiarnia', rest_area: 'MOP', truck_parking: 'Parking dla ciężarówek' };
// sklepy objęte zakazem handlu; małe sklepy i franczyzy bywają otwarte, więc ich nie zamykamy z góry
const SUNDAY_CLOSED = new Set(['biedronka', 'lidl', 'kaufland', 'auchan', 'dino']);

/** Środek ciężkości obrysu; gdy wypada poza budynkiem w kształcie L lub U, środek najszerszego przekroju. */
export function centroidOf(ring: { lat: number; lon: number }[]): { lat: number; lon: number } {
  const o = ring[0], k = Math.cos((o.lat * Math.PI) / 180), p = ring.map((q) => [(q.lon - o.lon) * k, q.lat - o.lat]);
  let s = 0, x = 0, y = 0;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; s += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; });
  if (Math.abs(s) < 1e-14) { x = p.reduce((t, q) => t + q[0], 0) / p.length; y = p.reduce((t, q) => t + q[1], 0) / p.length; } else { x /= 3 * s; y /= 3 * s; }
  const cuts = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return a[1] > y !== b[1] > y ? [a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])] : []; }).sort((a, b) => a - b);
  let best: [number, number] | null = null, inside = false;
  for (let i = 0; i + 1 < cuts.length; i += 2) { if (x >= cuts[i] && x <= cuts[i + 1]) inside = true; if (!best || cuts[i + 1] - cuts[i] > best[1] - best[0]) best = [cuts[i], cuts[i + 1]]; }
  if (!inside && best) x = (best[0] + best[1]) / 2;
  return { lon: o.lon + x / k, lat: o.lat + y };
}
const place = (e: OsmElement): { lat: number; lon: number } | undefined =>
  e.lat !== undefined && e.lon !== undefined ? { lat: e.lat, lon: e.lon } : e.geometry && e.geometry.length > 2 ? centroidOf(e.geometry)
    : e.center ?? (e.bounds ? { lat: (e.bounds.minlat + e.bounds.maxlat) / 2, lon: (e.bounds.minlon + e.bounds.maxlon) / 2 } : undefined);

export function poisFromOsm(elements: OsmElement[]): BrandedPOI[] {
  return elements.flatMap((e) => {
    const t = e.tags ?? {}, cat = category(t);
    const at = place(e), lat = at?.lat, lon = at?.lon;
    if (!cat || lat === undefined || lon === undefined) return [];
    const brand = matchBrand([t.brand, t.name, t.operator].filter(Boolean).join(' '), cat);
    const fuels = ([['fuel:octane_95', 'PB95'], ['fuel:octane_98', 'PB98'], ['fuel:diesel', 'ON'], ['fuel:lpg', 'LPG']] as const)
      .filter(([tag]) => t[tag] === 'yes').map(([, fuel]) => fuel);
    const poi: BrandedPOI = {
      id: `${e.type}/${e.id}`, brandId: brand?.id ?? null, name: t.name ?? brand?.name ?? NAMES[cat], category: cat, position: [lon, lat],
      openingHours: t.opening_hours,
      openSundayRule: brand && SUNDAY_CLOSED.has(brand.id) ? 'trading_sundays_only' : undefined,
      fuels: fuels.length ? fuels : undefined,
      flags: { driveThrough: t.drive_through === 'yes', open24h: t.opening_hours === '24/7' },
    };
    return [poi];
  });
}

const CODES: Record<string, number> = { 'PL:urban': 50, 'PL:rural': 90, 'PL:living_street': 20, 'PL:motorway': 140, 'PL:expressway': 120 };
export const parseMaxspeed = (v: string | undefined): number | null =>
  v === undefined ? null : /^\d+$/.test(v) ? Number(v) : CODES[v] ?? null;

/** Limit bez wyznaczonej trasy: najbliższa równoległa droga z tagiem maxspeed (do 15 m). */
export function limitFromOsm(elements: OsmElement[], position: LngLat, heading: number): number | null {
  let best: number | null = null, bestOff = 15;
  for (const e of elements) {
    const t = e.tags;
    if (!t?.highway || !e.geometry || e.geometry.length < 2) continue;
    if (/^(footway|pedestrian|cycleway|path|track)$/.test(t.highway)) continue;
    // szybkie odrzucenie dróg, których prostokąt nie obejmuje pozycji
    let west = 180, east = -180, south = 90, north = -90;
    for (const p of e.geometry) { west = Math.min(west, p.lon); east = Math.max(east, p.lon); south = Math.min(south, p.lat); north = Math.max(north, p.lat); }
    if (position[0] < west - 0.0003 || position[0] > east + 0.0003 || position[1] < south - 0.0002 || position[1] > north + 0.0002) continue;
    const line = e.geometry.map((p): LngLat => [p.lon, p.lat]);
    const at = project(line, cumulative(line), position);
    if (at.off >= bestOff) continue;
    let nearest = 0;
    for (let i = 1; i < line.length - 1; i++) if (project([line[i], line[i + 1]], cumulative([line[i], line[i + 1]]), position).off <= at.off + 0.5) { nearest = i; break; }
    const diff = angleDiff(heading, bearing(line[nearest], line[nearest + 1]));
    if (Math.min(diff, 180 - diff) > 35) continue; // ulica w poprzek
    bestOff = at.off; best = parseMaxspeed(t.maxspeed);
  }
  return best;
}
