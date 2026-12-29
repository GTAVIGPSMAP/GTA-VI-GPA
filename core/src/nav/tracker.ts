import type { LngLat, Route } from '../contracts/route.ts';
import { angleDiff, bearing, cumulative, distance, pointAt, project } from '../geo.ts';

export interface Fix { position: LngLat; speedMps: number | null; accuracyM: number; time: number }
export interface TrackerState {
  position: LngLat; heading: number; speedMps: number; along: number | null; offM: number;
  source: 'gps' | 'dead_reckoning' | 'stale';
}
export type TrackerSignal = 'OFF_ROUTE' | 'BACK_ON_ROUTE' | 'GPS_LOST_IN_TUNNEL' | 'GPS_RESTORED' | 'ARRIVED';

/** Śledzi pozycję na trasie. `update` dla odczytu GPS, `tick` co ~200 ms. */
export function createTracker(route: Route) {
  const cum = cumulative(route.geometry), total = cum[cum.length - 1];
  let state: TrackerState = { position: route.geometry[0], heading: bearing(route.geometry[0], route.geometry[1]), speedMps: 0, along: 0, offM: 0, source: 'gps' };
  let lastFix: Fix | null = null, lastTick = 0, offSince: number | null = null, off = false, arrived = false;
  const nearTunnel = (along: number) => route.tunnels.some((t) => along > t.fromAlong - 150 && along < t.toAlong);

  function update(fix: Fix): TrackerSignal[] {
    if (fix.accuracyM > 60) return []; // słaby odczyt (odbicia, wnętrze budynku)
    const signals: TrackerSignal[] = [];
    if (state.source === 'dead_reckoning') signals.push('GPS_RESTORED');
    const dt = lastFix ? (fix.time - lastFix.time) / 1000 : 0;
    const speed = fix.speedMps ?? (lastFix && dt > 0 ? distance(lastFix.position, fix.position) / dt : 0);
    const heading = lastFix && distance(lastFix.position, fix.position) > 4 ? bearing(lastFix.position, fix.position) : state.heading;
    // najpierw okno wokół poprzedniego miejsca, żeby na pętli nie przeskoczyć na inny fragment
    let hit = state.along === null ? project(route.geometry, cum, fix.position) : project(route.geometry, cum, fix.position, state.along - 100, state.along + 100 + speed * Math.max(dt, 5) * 2);
    if (hit.off > 40) hit = project(route.geometry, cum, fix.position);
    const against = speed > 3 && angleDiff(heading, pointAt(route.geometry, cum, hit.along).heading) > 120;
    const out = hit.off > Math.max(35, fix.accuracyM * 1.5) || against;
    if (out) {
      offSince ??= fix.time;
      if (!off && fix.time - offSince >= 3000) { off = true; signals.push('OFF_ROUTE'); }
    } else {
      offSince = null;
      if (off) { off = false; signals.push('BACK_ON_ROUTE'); }
    }
    const snapped = !out && !off;
    state = {
      position: snapped ? pointAt(route.geometry, cum, hit.along).point : fix.position,
      heading, speedMps: speed, along: hit.along, offM: hit.off, source: 'gps',
    };
    lastFix = fix; lastTick = fix.time;
    if (!arrived && snapped && total - hit.along < 25) { arrived = true; signals.push('ARRIVED'); }
    return signals;
  }

  /** Bez GPS: w tunelu jedziemy dalej po trasie ostatnią prędkością (max 3 min). */
  function tick(now: number): TrackerSignal[] {
    if (!lastFix || now - lastFix.time < 2500) return []; // lastTick zostaje przy ostatnim odczycie
    const silent = now - lastFix.time, along = state.along ?? 0;
    const inDr = state.source === 'dead_reckoning';
    if (off || silent > 180_000 || (!inDr && !(nearTunnel(along) && state.speedMps > 3))) {
      state = { ...state, source: 'stale', speedMps: 0 };
      lastTick = now; return [];
    }
    const next = Math.min(total, along + (state.speedMps * (now - lastTick)) / 1000);
    const p = pointAt(route.geometry, cum, next);
    state = { ...state, along: next, position: p.point, heading: p.heading, source: 'dead_reckoning' };
    lastTick = now;
    return inDr ? [] : ['GPS_LOST_IN_TUNNEL'];
  }
  return { update, tick, get state() { return state; } };
}
