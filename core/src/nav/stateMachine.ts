export type NavState = 'idle' | 'routing' | 'route_preview' | 'active_guidance' | 'rerouting' | 'tunnel_dead_reckoning' | 'arrived';
export type NavEvent =
  | 'DESTINATION_SET' | 'ROUTE_READY' | 'ROUTE_FAILED' | 'START' | 'OFF_ROUTE' | 'BACK_ON_ROUTE'
  | 'GPS_LOST_IN_TUNNEL' | 'GPS_RESTORED' | 'ARRIVED' | 'CANCEL';

const TABLE: Record<NavState, Partial<Record<NavEvent, NavState>>> = {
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
export const transition = (state: NavState, event: NavEvent): NavState => TABLE[state][event] ?? state;
