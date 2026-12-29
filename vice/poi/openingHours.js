const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
/** Niedziele handlowe w Polsce wg zasad od 2025 r. Po zmianie ustawy trzeba to zaktualizować. */
export function isTradingSunday(date) {
    if (date.getDay() !== 0)
        return false;
    const y = date.getFullYear();
    const lastSunday = (month) => { const end = new Date(y, month + 1, 0); return addDays(end, -end.getDay()); };
    if ([0, 3, 5, 7].some((m) => sameDay(date, lastSunday(m))))
        return true;
    if (sameDay(date, addDays(easter(y), -7)))
        return true;
    const eve = new Date(y, 11, 24), before = addDays(eve, -(eve.getDay() || 7)); // ostatnia niedziela przed Wigilią
    return [0, -7, -14].some((n) => sameDay(date, addDays(before, n)));
}
/** Podzbiór OSM opening_hours: „24/7”, „Mo-Sa 06:00-23:00; Su off”. null = nie wiadomo. */
export function isOpen(poi, now) {
    if (poi.flags?.open24h || poi.openingHours?.trim() === '24/7')
        return true;
    if (now.getDay() === 0 && poi.category === 'grocery' && poi.openSundayRule === 'trading_sundays_only' && !isTradingSunday(now))
        return false;
    if (!poi.openingHours)
        return null;
    const minutes = now.getHours() * 60 + now.getMinutes();
    let result = null;
    for (const rule of poi.openingHours.split(';')) {
        const m = rule.trim().match(/^(?:(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?\s+)?(off|closed|\d\d:\d\d-\d\d:\d\d)$/);
        if (!m)
            return null; // składnia, której nie rozumiemy – nie zgadujemy
        const [, first, last = first, hours] = m;
        if (first) {
            const from = DAYS.indexOf(first), to = DAYS.indexOf(last), day = now.getDay();
            if (!(from <= to ? day >= from && day <= to : day >= from || day <= to))
                continue;
        }
        if (hours === 'off' || hours === 'closed') {
            result = false;
            continue;
        }
        const [open, close] = hours.split('-').map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
        result = close > open ? minutes >= open && minutes < close : minutes >= open || minutes < close;
    }
    return result ?? false;
}
