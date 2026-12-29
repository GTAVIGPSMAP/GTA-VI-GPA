import type { AlertHit, AlertReport, AlertType } from '../contracts/alerts.ts';
import type { LngLat } from '../contracts/route.ts';
import { angleDiff, distance, project } from '../geo.ts';

const HOUR = 3600_000;
export const TTL_MS: Record<AlertType, number | null> = {
  speed_camera: null, average_speed_zone: null,
  unmarked_police: 0.5 * HOUR, police_check: HOUR, car_on_shoulder: 0.5 * HOUR, pothole: 14 * 24 * HOUR,
};
export const isActive = (a: AlertReport, now: number): boolean =>
  (a.expiresAt === null || a.expiresAt > now) && !(a.dismissals.length >= 3 && a.dismissals.length > a.confirmations.length);

/** Potwierdzenie przedłuża życie zgłoszenia, zaprzeczenie skraca. Jeden głos na kierowcę. */
export function vote(a: AlertReport, driverId: string, stillThere: boolean, now: number): AlertReport {
  if (driverId === a.reporterId || a.confirmations.includes(driverId) || a.dismissals.includes(driverId)) return a;
  const ttl = TTL_MS[a.type];
  let expiresAt = a.expiresAt;
  if (expiresAt !== null && ttl !== null) expiresAt = stillThere ? Math.min(now + ttl, expiresAt + ttl / 2) : expiresAt - ttl / 4;
  return { ...a, expiresAt, confirmations: stillThere ? [...a.confirmations, driverId] : a.confirmations, dismissals: stillThere ? a.dismissals : [...a.dismissals, driverId] };
}
export interface RegionRules { cameraWarnings: 'allowed' | 'zones_only' | 'forbidden' }
/** [ASSUMPTION] Tabela do weryfikacji przez prawnika przed wydaniem. Nieznany kraj = wyłączone. */
export const REGION_RULES: Record<string, RegionRules> = {
  PL: { cameraWarnings: 'allowed' }, FR: { cameraWarnings: 'zones_only' },
  DE: { cameraWarnings: 'forbidden' }, CH: { cameraWarnings: 'forbidden' },
};
const CONTROL: AlertType[] = ['speed_camera', 'average_speed_zone', 'unmarked_police', 'police_check'];

export function evaluateAlerts(input: {
  alerts: AlertReport[]; geometry: LngLat[]; cum: number[]; along: number; speedMps: number; now: number; country: string;
}): AlertHit[] {
  const { alerts, geometry, cum, along, speedMps, now, country } = input;
  const cameras = REGION_RULES[country]?.cameraWarnings ?? 'forbidden';
  // im szybciej, tym wcześniej: 30 s jazdy, w granicach 300–1500 m
  const early = Math.max(300, Math.min(1500, speedMps * 30));
  const hits: AlertHit[] = [];
  for (const alert of alerts) {
    if (!isActive(alert, now) || (CONTROL.includes(alert.type) && cameras !== 'allowed')) continue; // strefy FR: osobna warstwa
    const at = project(geometry, cum, alert.position, along - 2000, along + 2000);
    if (at.off > 35) continue;
    if (alert.heading !== null) {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < at.along) i++;
      const dir = Math.atan2((geometry[i][0] - geometry[i - 1][0]) * Math.cos((geometry[i][1] * Math.PI) / 180), geometry[i][1] - geometry[i - 1][1]) * (180 / Math.PI);
      if (angleDiff(alert.heading, dir) > 60) continue; // druga jezdnia
    }
    const d = at.along - along;
    const end = alert.endPosition ? project(geometry, cum, alert.endPosition, at.along).along : null;
    const inside = end !== null && d <= 0 && along < end;
    if (!inside && (d < 0 || d > early)) continue;
    hits.push({ alert, distanceM: inside ? 0 : d, etaS: speedMps > 1 ? Math.max(0, d) / speedMps : Infinity, stage: inside ? 'inside' : d < 200 ? 'near' : 'early' });
  }
  return hits.sort((a, b) => a.distanceM - b.distanceM);
}
/** Każdy alert odzywa się raz na etap. */
export function createAnnouncer() {
  const said = new Set<string>();
  return (hits: AlertHit[]) => hits.filter((h) => !said.has(h.alert.id + h.stage) && !!said.add(h.alert.id + h.stage));
}
/** Średnia prędkość na odcinkowym pomiarze. */
export function createSectionMeter(start: { along: number; time: number }) {
  return (along: number, time: number) => (time > start.time ? ((along - start.along) / ((time - start.time) / 1000)) * 3.6 : 0);
}
export const reportAt = (type: AlertType, position: LngLat, heading: number | null, reporterId: string, now: number, existing: AlertReport[]): AlertReport => {
  // zgłoszenie tego samego w promieniu 100 m to potwierdzenie, nie duplikat
  const same = existing.find((a) => a.type === type && isActive(a, now) && distance(a.position, position) < 100);
  if (same) return vote(same, reporterId, true, now);
  const ttl = TTL_MS[type];
  return { id: `${type}-${now}-${reporterId}`, type, position, heading, source: 'community', reporterId, createdAt: now, expiresAt: ttl === null ? null : now + ttl, confirmations: [], dismissals: [] };
};
