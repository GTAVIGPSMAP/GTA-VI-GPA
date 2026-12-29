import { transition } from '../nav/stateMachine.js';
import { createTracker } from '../nav/tracker.js';
export function createSession(routing) {
    let state = { nav: 'idle', routes: [], car: null };
    let tracker = null;
    let destination = null, prefs = null, request = 0;
    let retryAfter = null; // ustawione, gdy przeliczenie się nie udało (np. brak sieci)
    const listeners = new Set();
    const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l(state)); };
    const send = (event) => set({ nav: transition(state.nav, event) });
    async function load(from, heading) {
        const id = ++request;
        retryAfter = null;
        const failed = () => { if (state.nav === 'rerouting')
            retryAfter = 0; send('ROUTE_FAILED'); };
        try {
            const routes = await routing.routes([from, destination], prefs, heading);
            if (id !== request)
                return; // nowszy cel albo anulowanie
            if (!routes.length)
                return failed();
            tracker = createTracker(routes[0]);
            set({ routes });
            send('ROUTE_READY');
        }
        catch {
            if (id === request)
                failed();
        }
    }
    function apply(signals, fix) {
        for (const s of signals)
            send(s);
        if (signals.includes('BACK_ON_ROUTE'))
            retryAfter = null;
        if (signals.includes('OFF_ROUTE') && fix)
            void load(fix.position, tracker?.state.heading);
        else if (fix && retryAfter !== null) {
            // ponawiamy co 10 s, dopóki nie wróci sieć albo kierowca nie wróci na trasę
            if (retryAfter === 0)
                retryAfter = fix.time + 10_000;
            else if (fix.time >= retryAfter) {
                send('OFF_ROUTE');
                void load(fix.position, tracker?.state.heading);
            }
        }
        set({ car: tracker?.state ?? null });
    }
    return {
        get state() { return state; },
        subscribe(l) { listeners.add(l); return () => void listeners.delete(l); },
        navigateTo(from, to, p) { destination = to; prefs = p; send('DESTINATION_SET'); return load(from); },
        start() { send('START'); },
        cancel() { request++; tracker = null; send('CANCEL'); set({ routes: [], car: null }); },
        fix(f) { if (tracker && state.nav !== 'route_preview')
            apply(tracker.update(f), f); },
        tick(now) { if (tracker && state.nav !== 'route_preview')
            apply(tracker.tick(now)); },
    };
}
