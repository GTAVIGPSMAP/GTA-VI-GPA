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
  ['biedronka', 'Biedronka', 'grocery', '#E30613', '#FFED00', '#FFFFFF', 'B'],
  ['lidl', 'Lidl', 'grocery', '#0050AA', '#FFF000', '#FFFFFF', 'L'],
  ['zabka', 'Żabka', 'grocery', '#006420', '#8CC63F', '#FFFFFF', 'Ż', ['zabka', 'żabka nano', 'freshmarket']],
  ['kaufland', 'Kaufland', 'grocery', '#E10915', '#FFFFFF', '#FFFFFF', 'K'],
  ['auchan', 'Auchan', 'grocery', '#D6180B', '#00833E', '#FFFFFF', 'Au', ['moje auchan']],
  ['dino', 'Dino', 'grocery', '#D50F1E', '#007A33', '#FFFFFF', 'D'],
  ['carrefour', 'Carrefour', 'grocery', '#004E9F', '#E2001A', '#FFFFFF', 'C', ['carrefour express', 'carrefour market']],
  ['mcdonalds', "McDonald's", 'fast_food', '#DA291C', '#FFC72C', '#FFFFFF', 'M', ['mcdonalds', 'mc donald', 'mak']],
  ['kfc', 'KFC', 'fast_food', '#E4002B', '#FFFFFF', '#FFFFFF', 'KFC'],
  ['burger_king', 'Burger King', 'fast_food', '#502314', '#FF8732', '#F5EBDC', 'BK'],
  ['subway', 'Subway', 'fast_food', '#008C15', '#FFC20E', '#FFFFFF', 'S'],
  ['max', 'Max Burgers', 'fast_food', '#D6001C', '#FFFFFF', '#FFFFFF', 'MAX', ['max premium burgers']],
  ['pizza_hut', 'Pizza Hut', 'fast_food', '#C8102E', '#FFFFFF', '#FFFFFF', 'PH'],
  ['north_fish', 'North Fish', 'fast_food', '#003B5C', '#00A3E0', '#FFFFFF', 'NF'],
  ['netto', 'Netto', 'grocery', '#FFE500', '#111111', '#111111', 'N'],
  ['aldi', 'Aldi', 'grocery', '#00205F', '#2490D7', '#FFFFFF', 'A'],
  ['stokrotka', 'Stokrotka', 'grocery', '#82B437', '#FFDD00', '#FFFFFF', 'St'],
  ['lewiatan', 'Lewiatan', 'grocery', '#1C5BB0', '#F08A00', '#FFFFFF', 'Lw'],
  ['avia', 'Avia', 'fuel', '#C8102E', '#FFFFFF', '#FFFFFF', 'Av'],
  ['popeyes', 'Popeyes', 'fast_food', '#FF7D00', '#FFFFFF', '#FFFFFF', 'P'],
  ['starbucks', 'Starbucks', 'cafe', '#006241', '#FFFFFF', '#FFFFFF', 'Sb'],
  ['costa', 'Costa Coffee', 'cafe', '#6D1F37', '#FFFFFF', '#FFFFFF', 'C', ['costa']],
  ['nero', 'Green Caffè Nero', 'cafe', '#1F2A24', '#9DBB9A', '#FFFFFF', 'GN', ['green caffe nero', 'caffe nero']],
  ['da_grasso', 'Da Grasso', 'restaurant', '#B3202A', '#F4E3C1', '#FFFFFF', 'DG'],
  ['telepizza', 'Telepizza', 'restaurant', '#C8102E', '#FFFFFF', '#FFFFFF', 'T'],
  ['sphinx', 'Sphinx', 'restaurant', '#5A2A1A', '#E3B663', '#FFFFFF', 'Sx'],
  // galerie: neutralny grafit i złoto, bez udawania znaków firmowych
  ['planeta', 'CHU Planeta', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'P', ['planeta', 'centrum handlowo uslugowe planeta']],
  ['silesia_city_center', 'Silesia City Center', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'SCC'],
  ['galeria_katowicka', 'Galeria Katowicka', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'GK'],
  ['libero', 'Galeria Libero', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'Lib', ['libero katowice', 'libero']],
  ['europa_centralna', 'Europa Centralna', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'EC'],
  ['forum_gliwice', 'Forum Gliwice', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'FG', ['ch forum', 'centrum handlowe forum']],
  ['arena_gliwice', 'Arena Gliwice', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'AG', ['ch arena']],
  ['m1', 'M1', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'M1'],
  ['galeria_krakowska', 'Galeria Krakowska', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'GKr'],
  ['bonarka', 'Bonarka', 'mall', '#262B33', '#C9A35A', '#FFFFFF', 'Bo', ['bonarka city center']],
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
  mall: { color: '#262B33', icon: '🛍' },
  restaurant: { color: '#7A3B2E', icon: '🍴' },
  cafe: { color: '#6B4A35', icon: '☕' },
  rest_area: { color: '#1F5FA8', icon: 'MOP' },
  truck_parking: { color: '#1F5FA8', icon: 'P' },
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

const GENERIC = /^(chu?|cha|ph|galeria|centrum|handlowe|handlowy|handlowo|uslugowe|dom|pasaz|park|outlet|the|i)$/;
/** Znak zastępczy z nazwy: „Centrum Handlowe Nowy Rynek” → „NR”. Pusty tekst = lepiej pokazać ikonę kategorii. */
export function initials(name: string): string {
  const words = normalize(name).split(' ').filter((w) => w && !GENERIC.test(w));
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}
