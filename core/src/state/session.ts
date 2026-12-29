// Stan na żywo: spina tracker, maszynę stanów i dostawcę tras. UI tylko subskrybuje.
import type { LngLat, Route, RoutePreferences } from '../contracts/route.ts';
import type { RoutingProvider } from '../ports.ts';
import { transition, type NavEvent, type NavState } from '../nav/stateMachine.ts';
import { createTracker, type Fix, type TrackerSignal } from '../nav/tracker.ts';

export interface SessionState { nav: NavState; routes: Route[]; car: ReturnType<typeof createTracker>['state'] | null }

export function createSession(routing: RoutingProvider) {
  let state: SessionState = { nav: 'idle', routes: [], car: null };
  let tracker: ReturnType<typeof createTracker> | null = null;
  let destination: LngLat | null = null, prefs: RoutePreferences | null = null, request = 0;
  let retryAfter: number | null = null; // ustawione, gdy przeliczenie się nie udało (np. brak sieci)
  const listeners = new Set<(s: SessionState) => void>();
  const set = (patch: Partial<SessionState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l(state)); };
  const send = (event: NavEvent) => set({ nav: transition(state.nav, event) });

  async function load(from: LngLat, heading?: number) {
    const id = ++request;
    retryAfter = null;
    const failed = () => { if (state.nav === 'rerouting') retryAfter = 0; send('ROUTE_FAILED'); };
    try {
      const routes = await routing.routes([from, destination!], prefs!, heading);
      if (id !== request) return; // nowszy cel albo anulowanie
      if (!routes.length) return failed();
      tracker = createTracker(routes[0]);
      set({ routes });
      send('ROUTE_READY');
    } catch { if (id === request) failed(); }
  }
  function apply(signals: TrackerSignal[], fix?: Fix) {
    for (const s of signals) send(s);
    if (signals.includes('BACK_ON_ROUTE')) retryAfter = null;
    if (signals.includes('OFF_ROUTE') && fix) void load(fix.position, tracker?.state.heading);
    else if (fix && retryAfter !== null) {
      // ponawiamy co 10 s, dopóki nie wróci sieć albo kierowca nie wróci na trasę
      if (retryAfter === 0) retryAfter = fix.time + 10_000;
      else if (fix.time >= retryAfter) { send('OFF_ROUTE'); void load(fix.position, tracker?.state.heading); }
    }
    set({ car: tracker?.state ?? null });
  }
  return {
    get state() { return state; },
    subscribe(l: (s: SessionState) => void) { listeners.add(l); return () => void listeners.delete(l); },
    navigateTo(from: LngLat, to: LngLat, p: RoutePreferences) { destination = to; prefs = p; send('DESTINATION_SET'); return load(from); },
    start() { send('START'); },
    cancel() { request++; tracker = null; send('CANCEL'); set({ routes: [], car: null }); },
    fix(f: Fix) { if (tracker && state.nav !== 'route_preview') apply(tracker.update(f), f); },
    tick(now: number) { if (tracker && state.nav !== 'route_preview') apply(tracker.tick(now)); },
  };
}
