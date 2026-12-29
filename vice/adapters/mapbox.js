/** `annotations=maxspeed,distance` z Directions API → odcinki limitu w metrach trasy. */
export function speedLimitsFromLegs(legs) {
    const out = [];
    let along = 0;
    for (const leg of legs) {
        const distance = leg.annotation?.distance ?? [];
        distance.forEach((d, i) => {
            const m = leg.annotation?.maxspeed?.[i];
            const kmh = m?.speed ? Math.round(m.unit === 'mph' ? m.speed * 1.609344 : m.speed) : null;
            const last = out[out.length - 1];
            if (last && last.kmh === kmh)
                last.toAlong = along + d;
            else
                out.push({ fromAlong: along, toAlong: along + d, kmh });
            along += d;
        });
    }
    return out;
}
