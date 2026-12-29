import { cumulative, pointAt } from '../geo.js';
export const TRAFFIC_COLORS = { unknown: '#FF4FD8', low: '#FF4FD8', moderate: '#FFB347', heavy: '#FF5E5B', severe: '#9B1C31' };
function slice(geometry, cum, from, to) {
    return [pointAt(geometry, cum, from).point, ...geometry.filter((_, i) => cum[i] > from && cum[i] < to), pointAt(geometry, cum, to).point];
}
/** GeoJSON dla warstwy linii: kolor z `properties.color`; roboty drogowe z `kind: 'roadwork'` (linia przerywana). */
export function trafficGeoJson(route) {
    const cum = cumulative(route.geometry);
    const feature = (from, to, properties) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: slice(route.geometry, cum, from, to) } });
    return {
        type: 'FeatureCollection',
        features: [
            ...route.traffic.map((t) => feature(t.fromAlong, t.toAlong, { kind: 'traffic', color: TRAFFIC_COLORS[t.congestion] })),
            ...route.roadWorks.map((w) => feature(w.fromAlong, w.toAlong, { kind: 'roadwork', color: w.closed ? '#9B1C31' : '#FFD400', description: w.description ?? '' })),
        ],
    };
}
