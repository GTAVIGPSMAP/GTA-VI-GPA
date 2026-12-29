import type { PoiCard } from '../poi/pins.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Bottom sheet jako HTML. Kliknięcie obsłuż delegacją po `data-add-stop`. */
export function poiSheetHtml(c: PoiCard): string {
  return `<section style="background:${c.background};color:${c.textColor};border-top:6px solid ${c.accent};border-radius:20px 20px 0 0;padding:16px;font-family:system-ui,sans-serif">` +
    `<header style="display:flex;gap:12px;align-items:center"><span style="background:${c.badge.bg};color:${c.badge.fg};border-radius:12px;padding:8px 12px;font-weight:800">${esc(c.badge.text)}</span>` +
    `<span><strong>${esc(c.title)}</strong><br><small>${esc(c.status)}</small></span></header>` +
    `<ul style="list-style:none;padding:0">${c.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` +
    `<button data-add-stop="${esc(c.action.poiId)}" style="width:100%;min-height:48px;border:2px solid ${c.accent};border-radius:14px;background:${c.badge.bg};color:${c.badge.fg};font-weight:700">${c.action.label}</button></section>`;
}
