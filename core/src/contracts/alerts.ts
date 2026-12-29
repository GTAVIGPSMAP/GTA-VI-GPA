import type { LngLat } from './route.ts';

export type AlertType = 'speed_camera' | 'average_speed_zone' | 'unmarked_police' | 'police_check' | 'pothole' | 'car_on_shoulder';

export interface AlertReport {
  id: string;
  type: AlertType;
  position: LngLat;
  heading: number | null;        // kierunek jazdy, którego dotyczy; null = oba
  endPosition?: LngLat;          // koniec odcinkowego pomiaru
  speedLimitKmh?: number;
  source: 'community' | 'official';
  reporterId: string;
  createdAt: number;
  expiresAt: number | null;      // null = obiekt stały
  confirmations: string[];       // id kierowców, jeden głos na osobę
  dismissals: string[];
}
export interface AlertHit { alert: AlertReport; distanceM: number; etaS: number; stage: 'early' | 'near' | 'inside' }
