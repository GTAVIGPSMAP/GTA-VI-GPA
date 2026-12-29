// Kolory to przybliżenia [ASSUMPTION] – przed publikacją sprawdź z księgą znaku każdej marki.
// Pliki SVG to miejsca na logotypy, na które masz prawo; bez nich pinezka pokazuje monogram.
import type { Brand, BrandRegistry, PoiCategory } from '../contracts/poi.ts';

type Row = [id: string, name: string, category: PoiCategory, primary: string, accent: string, onPrimary: string, monogram: string, aliases?: string[]];
const ROWS: Row[] = [
  ['orlen', 'Orlen', 'fuel', '#E30613', '#FFFFFF', '#FFFFFF', 'O', ['pkn orlen', 'bliska']],
  ['bp', 'BP', 'fuel', '#007A33', '#FFE600', '#FFFFFF', 'bp'],
  ['shell', 'Shell', 'fuel', '#FBCE07', '#DD1D21', '#1A1A1A', 'S'],
  ['circle_k', 'Circle K', 'fuel', '#DA291C', '#F0801A', '#FFFFFF', 'K', ['statoil']],
  ['moya', 'Moya', 'fuel', '#E2001A', '#1D1D1B', '#FFFFFF', 'M'],
  ['mol', 'MOL', 'fuel', '#D5202A', '#00994D', '#FFFFFF', 'MOL'],
  ['amic', 'Amic', 'fuel', '#C8102E', '#FFB81C', '#FFFFFF', 'A', ['amic energy', 'lukoil']],
  ['biedronka', 'Biedronka', 'grocery', '#E2001A', '#FFDD00', '#FFFFFF', 'B'],
  ['lidl', 'Lidl', 'grocery', '#0050AA', '#FFF000', '#FFFFFF', 'L'],
  ['zabka', 'Żabka', 'grocery', '#007A3D', '#8CC63F', '#FFFFFF', 'Ż', ['zabka', 'żabka nano', 'freshmarket']],
  ['kaufland', 'Kaufland', 'grocery', '#E10915', '#FFFFFF', '#FFFFFF', 'K'],
  ['auchan', 'Auchan', 'grocery', '#E2001A', '#00833E', '#FFFFFF', 'Au', ['moje auchan']],
  ['dino', 'Dino', 'grocery', '#D50F1E', '#007A33', '#FFFFFF', 'D'],
  ['carrefour', 'Carrefour', 'grocery', '#00387B', '#E2001A', '#FFFFFF', 'C', ['carrefour express', 'carrefour market']],
  ['mcdonalds', "McDonald's", 'fast_food', '#DA291C', '#FFC72C', '#FFFFFF', 'M', ['mcdonalds', 'mc donald', 'mak']],
  ['kfc', 'KFC', 'fast_food', '#E4002B', '#FFFFFF', '#FFFFFF', 'KFC'],
  ['burger_king', 'Burger King', 'fast_food', '#502314', '#FF8732', '#F5EBDC', 'BK'],
  ['subway', 'Subway', 'fast_food', '#008C15', '#FFC20E', '#FFFFFF', 'S'],
  ['max', 'Max Burgers', 'fast_food', '#D6001C', '#FFFFFF', '#FFFFFF', 'MAX', ['max premium burgers']],
  ['pizza_hut', 'Pizza Hut', 'fast_food', '#C8102E', '#FFFFFF', '#FFFFFF', 'PH'],
  ['north_fish', 'North Fish', 'fast_food', '#003B5C', '#00A3E0', '#FFFFFF', 'NF'],
];

const toBrand = ([id, name, category, primary, accent, onPrimary, monogram, aliases = []]: Row): Brand => ({
  id, name, category, aliases: [name, ...aliases],
  colors: { primary, accent, onPrimary, pinBackground: primary, pinBorder: accent, palette: [primary, accent, onPrimary] },
  logo: { iconId: `brand-${id}`, svgPath: `assets/brands/${id}.svg`, monogram },
});
export const BRANDS: BrandRegistry = Object.fromEntries(ROWS.map((r) => [r[0], toBrand(r)]));

export const CATEGORY_FALLBACK: Record<PoiCategory, { color: string; icon: string }> = {
  fuel: { color: '#5B6470', icon: '⛽' },
  grocery: { color: '#7A5C99', icon: '🛒' },
  fast_food: { color: '#B0603A', icon: '🍔' },
  ev_charger: { color: '#0E8F8A', icon: '⚡' },
  toilet: { color: '#3C6E9E', icon: 'WC' },
};

export const normalize = (s: string): string =>
  s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Dopasowanie po całych słowach: „BP” nie łapie „abp”. Najdłuższy alias wygrywa. */
export function matchBrand(text: string, category?: PoiCategory, registry: BrandRegistry = BRANDS): Brand | null {
  const hay = ` ${normalize(text)} `;
  let best: Brand | null = null, length = 0;
  for (const brand of Object.values(registry)) {
    if (category && brand.category !== category) continue;
    for (const alias of brand.aliases) {
      const a = normalize(alias);
      if (a.length > length && hay.includes(` ${a} `)) { best = brand; length = a.length; }
    }
  }
  return best;
}

/** Konfiguracja z JSON: nadpisuje lub dodaje marki bez zmian w kodzie. */
export function mergeRegistry(overrides: Brand[], base: BrandRegistry = BRANDS): BrandRegistry {
  return { ...base, ...Object.fromEntries(overrides.map((b) => [b.id, b])) };
}
