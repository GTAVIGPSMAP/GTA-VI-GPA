export type LngLat = [lng: number, lat: number];

export type LaneDirection = 'uturn' | 'sharp_left' | 'left' | 'slight_left' | 'straight' | 'slight_right' | 'right' | 'sharp_right';
export interface Lane {
  directions: LaneDirection[];   // strzałki namalowane na pasie
  valid: boolean;                // z tego pasa da się wykonać manewr
  recommended?: LaneDirection;   // którą strzałką jechać
}
/** Pasy pokazywane od `showFrom` metrów przed manewrem; kolejność od lewej. */
export interface LaneGuidance { atAlong: number; showFrom: number; lanes: Lane[] }

export interface Maneuver {
  atAlong: number;               // metr trasy
  type: 'depart' | 'turn' | 'roundabout' | 'fork' | 'off_ramp' | 'merge' | 'arrive';
  modifier?: LaneDirection;
  roundaboutExit?: number;
  instruction: string;
  lanes?: LaneGuidance;
}
export type Congestion = 'unknown' | 'low' | 'moderate' | 'heavy' | 'severe';
export interface TrafficSegment { fromAlong: number; toAlong: number; congestion: Congestion }
export interface RoadWork { fromAlong: number; toAlong: number; closed: boolean; description?: string }
export interface SpeedLimitSegment { fromAlong: number; toAlong: number; kmh: number | null }

export interface Route {
  id: string;
  geometry: LngLat[];
  distanceM: number;
  durationS: number;             // z uwzględnieniem ruchu
  maneuvers: Maneuver[];
  traffic: TrafficSegment[];
  roadWorks: RoadWork[];
  speedLimits: SpeedLimitSegment[];
  tunnels: { fromAlong: number; toAlong: number }[];
  hasTolls: boolean;
  fetchedAt: number;
}
export interface RoutePreferences { avoidTolls: boolean; avoidMotorways: boolean; avoidFerries: boolean; profile: 'car' | 'bike' | 'walk'; optimize: 'fastest' | 'eco' }
