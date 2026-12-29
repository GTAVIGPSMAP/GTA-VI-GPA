import type { LaneDirection, LaneGuidance } from '../contracts/route.ts';

const ANGLE: Record<LaneDirection, number> = { uturn: 180, sharp_left: -135, left: -90, slight_left: -45, straight: 0, slight_right: 45, right: 90, sharp_right: 135 };
export const lanesVisible = (g: LaneGuidance, along: number): boolean => along >= g.atAlong - g.showFrom && along < g.atAlong;

/** SVG paska pasów: właściwe pasy jasne, pozostałe przygaszone. */
export function laneSvg(g: LaneGuidance): string {
  const W = 44;
  const lanes = g.lanes.map((lane, i) => {
    const shown = lane.valid && lane.recommended ? [...lane.directions.filter((d) => d !== lane.recommended), lane.recommended] : lane.directions;
    const arrows = shown.map((d) => {
      const on = lane.valid && (!lane.recommended || d === lane.recommended);
      return `<g transform="rotate(${ANGLE[d]} 22 30)" stroke="${on ? '#FFFFFF' : '#FFFFFF55'}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M22 44V14M14 22l8-9 8 9"/></g>`;
    }).join('');
    return `<g transform="translate(${i * W} 0)"><rect x="2" y="2" width="40" height="52" rx="8" fill="${lane.valid ? '#2D7D6F' : '#2A2140'}"/>${arrows}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.lanes.length * W} 56" height="56" role="img" aria-label="Pasy ruchu">${lanes}</svg>`;
}
