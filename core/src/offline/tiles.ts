// Cache regionu do service workera. Kafle Mapbox wolno zapisywać offline tylko przez ich SDK –
// ten mechanizm stosuj do własnych danych lub kafli, których licencja na to pozwala (np. PMTiles z OSM).
import type { LngLat } from '../contracts/route.ts';

export interface Region { id: string; west: number; south: number; east: number; north: number; zooms: number[] }
export function tileOf([lng, lat]: LngLat, z: number): [number, number, number] {
  const n = 2 ** z, rad = (lat * Math.PI) / 180;
  return [z, Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n)];
}
export function tilesFor(r: Region): [number, number, number][] {
  return r.zooms.flatMap((z) => {
    const [, x0, y0] = tileOf([r.west, r.north], z), [, x1, y1] = tileOf([r.east, r.south], z);
    const out: [number, number, number][] = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([z, x, y]);
    return out;
  });
}
export interface TileCache { match(url: string): Promise<Response | undefined>; put(url: string, r: Response): Promise<void> }

export async function downloadRegion(cache: TileCache, urls: string[], progress: (done: number, total: number) => void, fetcher = fetch) {
  let done = 0, failed = 0;
  for (let i = 0; i < urls.length; i += 6) {
    await Promise.all(urls.slice(i, i + 6).map(async (url) => {
      try {
        if (!(await cache.match(url))) { const r = await fetcher(url); if (!r.ok) throw Error(String(r.status)); await cache.put(url, r); }
      } catch { failed++; }
      progress(++done, urls.length);
    }));
  }
  return { done, failed };
}
export type TileSource = 'network' | 'cache' | 'missing';
/** Sieć z limitem czasu, potem cache; `missing` = UI rysuje samą trasę na tle zastępczym. */
export async function getTile(cache: TileCache, url: string, fetcher = fetch, timeoutMs = 3000): Promise<{ source: TileSource; response?: Response }> {
  try {
    const r = await fetcher(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (r.ok) { await cache.put(url, r.clone()); return { source: 'network', response: r }; }
  } catch { /* brak sieci */ }
  const hit = await cache.match(url);
  return hit ? { source: 'cache', response: hit } : { source: 'missing' };
}
