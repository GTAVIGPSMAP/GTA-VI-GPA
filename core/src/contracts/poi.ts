import type { LngLat } from './route.ts';

export type PoiCategory = 'fuel' | 'grocery' | 'fast_food' | 'ev_charger' | 'toilet' | 'mall' | 'restaurant' | 'cafe' | 'rest_area' | 'truck_parking';
export type Fuel = 'PB95' | 'PB98' | 'ON' | 'ON+' | 'LPG' | 'EV';

export interface BrandColors {
  primary: string;               // tło badge'a
  accent: string;                // akcent karty i pierścień
  onPrimary: string;             // tekst na primary
  pinBackground: string;         // tło pinezki
  pinBorder: string;
  palette: string[];             // pełna paleta marki
}
export interface Brand {
  id: string;
  name: string;
  category: PoiCategory;
  aliases: string[];             // dopasowanie do tagów OSM brand/name/operator i komend głosowych
  colors: BrandColors;
  logo: { iconId: string; svgPath: string; monogram: string };
}
export type BrandRegistry = Readonly<Record<string, Brand>>;

export interface BrandedPOI {
  id: string;
  brandId: string | null;        // null = marka nieznana lub lokalna
  name: string;
  category: PoiCategory;
  position: LngLat;
  openingHours?: string;         // składnia OSM opening_hours
  openSundayRule?: 'trading_sundays_only' | 'every_sunday'; // np. Żabka/stacje: wyjątki od zakazu
  fuels?: Fuel[];
  prices?: Partial<Record<Fuel, { pln: number; updatedAt: number }>>;
  flags?: { driveThrough?: boolean; open24h?: boolean; parking?: boolean; evCharger?: boolean };
}
export type PinState = 'default' | 'highlighted' | 'along_route' | 'closed';
export type Theme = 'day' | 'night';
