import type { LngLat } from './contracts/route.ts';
const R = 6371000, D = Math.PI / 180;

export function distance(a: LngLat, b: LngLat): number {
  const x = (b[0] - a[0]) * D * Math.cos(((a[1] + b[1]) / 2) * D), y = (b[1] - a[1]) * D;
  return Math.hypot(x, y) * R;
}
export const bearing = (a: LngLat, b: LngLat): number =>
  (Math.atan2((b[0] - a[0]) * Math.cos(a[1] * D), b[1] - a[1]) / D + 360) % 360;
export const angleDiff = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

/** Sumy długości; liczone raz na trasę, żeby rzut i interpolacja były tanie. */
export function cumulative(line: LngLat[]): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + distance(line[i - 1], line[i]));
  return out;
}
export function pointAt(line: LngLat[], cum: number[], along: number): { point: LngLat; heading: number } {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < along) i++;
  const a = line[i - 1], b = line[i], t = Math.max(0, Math.min(1, (along - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)));
  return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], heading: bearing(a, b) };
}
/** Rzut punktu na linię: odległość od niej i metr trasy. `from`/`to` zawężają szukanie (pętle, ronda). */
export function project(line: LngLat[], cum: number[], p: LngLat, from = -Infinity, to = Infinity) {
  let best = { off: Infinity, along: 0 };
  const k = Math.cos(p[1] * D);
  for (let i = 1; i < line.length; i++) {
    if (cum[i] < from || cum[i - 1] > to) continue;
    const a = line[i - 1], b = line[i], dx = (b[0] - a[0]) * k, dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * k * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const off = distance(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    if (off < best.off) best = { off, along: cum[i - 1] + t * (cum[i] - cum[i - 1]) };
  }
  return best;
}
