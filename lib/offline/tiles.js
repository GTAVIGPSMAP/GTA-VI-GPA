export function tileOf([lng, lat], z) {
    const n = 2 ** z, rad = (lat * Math.PI) / 180;
    return [z, Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n)];
}
export function tilesFor(r) {
    return r.zooms.flatMap((z) => {
        const [, x0, y0] = tileOf([r.west, r.north], z), [, x1, y1] = tileOf([r.east, r.south], z);
        const out = [];
        for (let x = x0; x <= x1; x++)
            for (let y = y0; y <= y1; y++)
                out.push([z, x, y]);
        return out;
    });
}
export async function downloadRegion(cache, urls, progress, fetcher = fetch) {
    let done = 0, failed = 0;
    for (let i = 0; i < urls.length; i += 6) {
        await Promise.all(urls.slice(i, i + 6).map(async (url) => {
            try {
                if (!(await cache.match(url))) {
                    const r = await fetcher(url);
                    if (!r.ok)
                        throw Error(String(r.status));
                    await cache.put(url, r);
                }
            }
            catch {
                failed++;
            }
            progress(++done, urls.length);
        }));
    }
    return { done, failed };
}
/** Sieć z limitem czasu, potem cache; `missing` = UI rysuje samą trasę na tle zastępczym. */
export async function getTile(cache, url, fetcher = fetch, timeoutMs = 3000) {
    try {
        const r = await fetcher(url, { signal: AbortSignal.timeout(timeoutMs) });
        if (r.ok) {
            await cache.put(url, r.clone());
            return { source: 'network', response: r };
        }
    }
    catch { /* brak sieci */ }
    const hit = await cache.match(url);
    return hit ? { source: 'cache', response: hit } : { source: 'missing' };
}
