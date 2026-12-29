const TABLE = {
    idle: { DESTINATION_SET: 'routing' },
    routing: { ROUTE_READY: 'route_preview', ROUTE_FAILED: 'idle', CANCEL: 'idle' },
    route_preview: { START: 'active_guidance', DESTINATION_SET: 'routing', CANCEL: 'idle' },
    active_guidance: { OFF_ROUTE: 'rerouting', GPS_LOST_IN_TUNNEL: 'tunnel_dead_reckoning', ARRIVED: 'arrived', DESTINATION_SET: 'routing', CANCEL: 'idle' },
    // nieudane przeliczenie (np. brak sieci) zostawia starą trasę
    rerouting: { ROUTE_READY: 'active_guidance', ROUTE_FAILED: 'active_guidance', BACK_ON_ROUTE: 'active_guidance', CANCEL: 'idle' },
    tunnel_dead_reckoning: { GPS_RESTORED: 'active_guidance', ARRIVED: 'arrived', CANCEL: 'idle' },
    arrived: { DESTINATION_SET: 'routing', CANCEL: 'idle' },
};
/** Zdarzenie niepasujące do stanu jest ignorowane (spóźnione odpowiedzi sieci). */
export const transition = (state, event) => TABLE[state][event] ?? state;
