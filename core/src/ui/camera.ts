import type { Maneuver } from '../contracts/route.ts';

export type CameraMode = '2d' | '3d';
export interface CameraPose { center: [number, number]; bearing: number; pitch: number; zoom: number; padding: { top: number; bottom: number } }

/** 2D: z góry, północ u góry. 3D: zza pojazdu, z oddaleniem rosnącym z prędkością i przybliżeniem przed manewrem/rondem. */
export function cameraPose(mode: CameraMode, car: { position: [number, number]; heading: number; speedMps: number; along: number | null }, next: Maneuver | null, viewportH: number): CameraPose {
  const toManeuver = next && car.along !== null ? next.atAlong - car.along : Infinity;
  const near = toManeuver < (next?.type === 'roundabout' ? 120 : 200);
  const speedZoom = Math.min(1.5, car.speedMps / 22);
  return mode === '2d'
    ? { center: car.position, bearing: 0, pitch: 0, zoom: 16.5 - speedZoom + (near ? 0.6 : 0), padding: { top: 0, bottom: 0 } }
    : {
        center: car.position, bearing: car.heading,
        pitch: near && next?.type === 'roundabout' ? 50 : 66, // nad rondem wyżej, żeby widzieć zjazdy
        zoom: 18 - speedZoom + (near ? 0.4 : 0),
        padding: { top: Math.round(viewportH * 0.4), bottom: 0 }, // auto w dolnej części ekranu
      };
}
