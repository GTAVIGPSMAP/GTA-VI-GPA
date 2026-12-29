/** Granice platformy. Rdzeń nie zna przeglądarki ani systemu – dostaje te interfejsy z zewnątrz. */
export interface Storage { get<T>(key: string): Promise<T | null>; set<T>(key: string, value: T): Promise<void> }
export interface BluetoothEvents {
  /** iOS: zmiana trasy audio (AVAudioSession), Android: ACTION_ACL_DISCONNECTED. Safari tego nie udostępnia. */
  onDisconnected(listener: (device: { id: string; name: string }) => void): () => void;
}

import type { LngLat, Route, RoutePreferences } from './contracts/route.ts';
import type { AlertReport } from './contracts/alerts.ts';
import type { BrandedPOI, Fuel } from './contracts/poi.ts';

/** Pierwsza trasa w wyniku = zalecana, reszta = alternatywy. */
export interface RoutingProvider { routes(points: LngLat[], prefs: RoutePreferences, headingDeg?: number): Promise<Route[]> }
export interface AlertsBackend { near(position: LngLat, radiusM: number): Promise<AlertReport[]>; publish(report: AlertReport): Promise<void> }
export interface PoiProvider { inCorridor(geometry: LngLat[], widthM: number): Promise<BrandedPOI[]> }
export interface PriceProvider { prices(poiIds: string[]): Promise<Record<string, Partial<Record<Fuel, { pln: number; updatedAt: number }>>>> }
