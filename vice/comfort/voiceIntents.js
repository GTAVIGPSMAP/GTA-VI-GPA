import { matchBrand, normalize } from '../brands/registry.js';
const CATEGORIES = [
    [/stac|paliw|tank|benzyn/, 'fuel'], [/ladowar/, 'ev_charger'], [/toalet|\bwc\b/, 'toilet'],
    [/sklep|zakupy/, 'grocery'], [/fast ?food|burger|jedzeni|glodn|zjesc/, 'fast_food'],
];
const REPORTS = [
    [/nieoznakowan/, 'unmarked_police'], [/kontrol|policj|suszar/, 'police_check'], [/odcinkow/, 'average_speed_zone'],
    [/radar/, 'speed_camera'], [/dziur/, 'pothole'], [/pobocz/, 'car_on_shoulder'],
];
export function parseIntent(text) {
    const t = normalize(text);
    if (/\b(wycisz|cicho|wylacz (glos|dzwiek))/.test(t))
        return { type: 'mute' };
    if (/\b(anuluj|zakoncz|przerwij)\b.*\b(tras|nawigac)/.test(t))
        return { type: 'cancel_route' };
    if (/\bzglos/.test(t)) {
        const hit = REPORTS.find(([r]) => r.test(t));
        return hit ? { type: 'report', alert: hit[1] } : { type: 'unknown', text };
    }
    if (/\b(dodaj|przystanek|znajdz|jedz do|prowadz do|zatrzymaj)/.test(t)) {
        const brand = matchBrand(text);
        if (brand)
            return { type: 'add_stop', brandId: brand.id, category: brand.category };
        const category = CATEGORIES.find(([r]) => r.test(t))?.[1];
        if (category)
            return { type: 'add_stop', category };
    }
    return { type: 'unknown', text };
}
