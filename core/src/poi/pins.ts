import type { Brand, BrandedPOI, PinState, Theme, BrandRegistry } from '../contracts/poi.ts';
import type { LngLat } from '../contracts/route.ts';
import { BRANDS, CATEGORY_FALLBACK } from '../brands/registry.ts';
import { isOpen } from './openingHours.ts';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
export const readableOn = (bg: string, preferred: string): string =>
  contrast(bg, preferred) >= 4.5 ? preferred : contrast(bg, '#FFFFFF') > contrast(bg, '#111111') ? '#FFFFFF' : '#111111';

export interface PinStyle { fill: string; border: string; halo: string; text: string; label: string; scale: number; opacity: number }

export function pinStyle(poi: BrandedPOI, state: PinState, theme: Theme, registry: BrandRegistry = BRANDS): PinStyle {
  const brand: Brand | undefined = poi.brandId ? registry[poi.brandId] : undefined;
  const fallback = CATEGORY_FALLBACK[poi.category];
  const closed = state === 'closed';
  const fill = closed ? '#8A8F98' : brand?.colors.pinBackground ?? fallback.color;
  return {
    fill,
    border: closed ? '#C7CAD1' : brand?.colors.pinBorder ?? '#FFFFFF',
    halo: theme === 'day' ? '#FFFFFF' : '#0B0716', // obrys odcina pinezkę od mapy
    text: readableOn(fill, brand?.colors.onPrimary ?? '#FFFFFF'),
    label: brand?.logo.monogram ?? fallback.icon,
    scale: state === 'highlighted' ? 1.3 : state === 'along_route' ? 1.1 : 1,
    opacity: closed ? 0.7 : 1,
  };
}
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** SVG do znacznika HTML albo do narysowania w sprite atlasie (map.addImage). */
export function pinSvg(s: PinStyle): string {
  const w = Math.round(44 * s.scale), h = Math.round(54 * s.scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 44 54" opacity="${s.opacity}">` +
    `<path d="M22 52C22 52 4 32 4 20a18 18 0 1 1 36 0c0 12-18 32-18 32z" fill="${s.fill}" stroke="${s.halo}" stroke-width="4"/>` +
    `<circle cx="22" cy="20" r="14" fill="none" stroke="${s.border}" stroke-width="2.5"/>` +
    `<text x="22" y="25" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="${s.label.length > 2 ? 11 : 15}" fill="${s.text}">${escape(s.label)}</text></svg>`;
}
/** Klucz obrazka w atlasie: jedna bitmapa na markę, stan i motyw. */
export const spriteKey = (poi: BrandedPOI, state: PinState, theme: Theme): string => `pin-${poi.brandId ?? poi.category}-${state}-${theme}`;

export interface PoiCard {
  title: string; accent: string; badge: { text: string; bg: string; fg: string };
  background: string; textColor: string; status: string; lines: string[];
  action: { label: 'Dodaj przystanek'; poiId: string };
}
export function poiCard(poi: BrandedPOI, info: { distanceM: number; detourS?: number; now: Date; theme: Theme }, registry: BrandRegistry = BRANDS): PoiCard {
  const open = isOpen(poi, info.now), style = pinStyle(poi, open === false ? 'closed' : 'default', info.theme, registry);
  const brand = poi.brandId ? registry[poi.brandId] : undefined;
  const lines = [info.distanceM < 1000 ? `${Math.round(info.distanceM / 10) * 10} m` : `${(info.distanceM / 1000).toFixed(1).replace('.', ',')} km`];
  if (info.detourS !== undefined) lines.push(`+${Math.max(1, Math.round(info.detourS / 60))} min objazdu`);
  for (const [fuel, p] of Object.entries(poi.prices ?? {})) {
    const hours = Math.floor((info.now.getTime() - p.updatedAt) / 3600e3);
    lines.push(`${fuel} ${p.pln.toFixed(2).replace('.', ',')} zł (${hours < 1 ? 'przed chwilą' : hours < 48 ? `${hours} h temu` : 'cena nieaktualna'})`);
  }
  if (poi.flags?.driveThrough) lines.push('Drive-Thru');
  if (poi.flags?.evCharger) lines.push('Ładowarka EV');
  if (poi.flags?.parking) lines.push('Parking');
  return {
    title: poi.name, accent: brand?.colors.accent ?? style.fill,
    badge: { text: style.label, bg: style.fill, fg: style.text },
    background: info.theme === 'day' ? '#FFFFFF' : '#171028', textColor: info.theme === 'day' ? '#1B1430' : '#F6F2FF',
    status: open === null ? 'Godziny nieznane' : open ? 'Otwarte' : 'Zamknięte',
    lines, action: { label: 'Dodaj przystanek', poiId: poi.id },
  };
}
export interface Cluster { position: LngLat; count: number; items: BrandedPOI[] }
/** Grupowanie siatką w pikselach Web Mercator. Przy dużej liczbie punktów użyj supercluster. */
export function cluster(pois: BrandedPOI[], zoom: number, cellPx = 60): Cluster[] {
  const size = 512 * 2 ** zoom, cells = new Map<string, BrandedPOI[]>();
  for (const p of pois) {
    const sin = Math.sin((p.position[1] * Math.PI) / 180);
    const x = ((p.position[0] + 180) / 360) * size, y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size;
    const key = zoom >= 15 ? p.id : `${Math.floor(x / cellPx)}:${Math.floor(y / cellPx)}`;
    cells.set(key, [...(cells.get(key) ?? []), p]);
  }
  return [...cells.values()].map((items) => ({
    items, count: items.length,
    position: [items.reduce((s, p) => s + p.position[0], 0) / items.length, items.reduce((s, p) => s + p.position[1], 0) / items.length],
  }));
}
