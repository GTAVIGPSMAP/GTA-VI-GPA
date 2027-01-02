// Jeden zestaw ikon interfejsu: siatka 24, obrys 1,9, zaokrąglone końce. Strzałki manewrów mają grubość jak na tablicach drogowych.
const P={
  ar:'<path d="M4 8.500V5.500A1.500 1.500 0 0 1 5.500 4h3M15.500 4h3A1.500 1.500 0 0 1 20 5.500v3M20 15.500v3a1.500 1.500 0 0 1-1.500 1.500h-3M8.500 20h-3A1.500 1.500 0 0 1 4 18.500v-3M7.500 14.500 12 9l4.500 5.500"/>',
  snow:'<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.9-4.9"/>',close:'<path d="M6 6l12 12M18 6 6 18"/>',menu:'<path d="M4 7h16M4 12h16M4 17h10"/>',next:'<path d="m9 5 7 7-7 7"/>',up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',edit:'<path d="M5 19l1-4L16 5l3 3L9 18z"/>',
  car:'<path d="M3.5 16.5v-3.2l2-.8 2.2-4.3h7.4l3 4.3 2.4.8v3.2h-1.8M8.9 16.5h6.2M3.5 16.5h1.6"/><circle cx="7" cy="16.8" r="1.8"/><circle cx="17" cy="16.8" r="1.8"/><path d="M7 12.4h9.5"/>',
  truck:'<path d="M2.5 16.5v-10h11v10M13.5 9.5h4l3.5 3.7v3.3h-1.7M9 16.5h6.2M2.5 16.5h2"/><circle cx="6.8" cy="17" r="1.9"/><circle cx="17.3" cy="17" r="1.9"/>',
  bike:'<circle cx="6" cy="16" r="3.6"/><circle cx="18" cy="16" r="3.6"/><path d="M6 16l3.4-7h5.4L18 16M9.4 9l3.4 7H6M14.8 9l-2 7M8 6.5h2.4M14 6h2.2"/>',
  walk:'<circle cx="13" cy="4.6" r="1.7"/><path d="m9.5 21 2.2-6.2-2.4-2.6.9-4.4 2.8.6 1.6 2.6 2.7 1M11.7 14.8l2.7 2 .9 4.2M10.2 7.8 7.4 9.5l-.7 3"/>',
  home:'<path d="M4 11.5 12 5l8 6.5M6 10v9h12v-9M10 19v-5h4v5"/>',work:'<rect x="4" y="8" width="16" height="11" rx="1.5"/><path d="M9 8V6h6v2M4 13h16"/>',clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',pin:'<path d="M12 21s-6.5-5.6-6.5-10.6a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.4" r="2.3"/>',
  bus:'<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11.5h14M8 17v2.5M16 17v2.5M8.2 14.3h.01M15.8 14.3h.01"/>',stops:'<path d="M12 21s-6.5-5.6-6.5-10.6a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><path d="M12 7.7v5.4M9.3 10.4h5.4"/>',
  volume:'<path d="M4 10v4h3.5l4.5 4V6L7.500 10zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.700 7.700 0 0 1 0 11"/>',bell:'<path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10.200 20.500h3.600"/>',share:'<path d="M12 15V4M8 7.700 12 4l4 3.700M6 12v7.500h12V12"/>',play:'<path d="M8 5.500v13l10.500-6.500z"/>',
  moon:'<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z"/>',box:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.500h16M4 15h16M10 9.500V20M15 4v5.500"/>',glass:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="m8 13 5-5M12 15l4-4"/>',star:'<path d="m12 4 2.500 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>',photo:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="m4.500 16.500 4.500-5 3.500 4 2.500-2.500 4.500 4.500"/><circle cx="15.500" cy="9" r="1.300"/>',building:'<path d="M5 20V5h9v15M14 10h5v10M3.500 20h17M8 8.500h3M8 12h3M8 15.500h3"/>',shop:'<path d="M5 10v9.500h14V10M4 10l1.500-5h13L20 10a2.700 2.700 0 0 1-5.300 0 2.700 2.700 0 0 1-5.400 0A2.700 2.700 0 0 1 4 10z"/>',traffic:'<rect x="8" y="3.500" width="8" height="17" rx="3"/><path d="M12 7.500h.01M12 12h.01M12 16.500h.01"/>',info:'<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>',route:'<circle cx="6.500" cy="18" r="2"/><circle cx="17.500" cy="6" r="2"/><path d="M8.500 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500"/>',locate:'<path d="M12 3.500 19 20l-7-3.600L5 20z"/>',
  bolt:'<path d="M13 3 5.500 13.500H11L10 21l8-11h-5.500z"/>',report:'<path d="M12 4 2.800 19.500h18.400z"/><path d="M12 10v4.500M12 17h.01"/>',police:'<path d="M12 3.500 19 6v5.500c0 4.300-3 7.300-7 9-4-1.700-7-4.700-7-9V6z"/><path d="m9 12 2.200 2.200L15.200 10"/>',crash:'<path d="M12 3.500l1.800 4.700 4.500-2-2 4.500 4.700 1.800-4.700 1.800 2 4.500-4.500-2L12 21.500l-1.800-4.700-4.500 2 2-4.500L3 12.500l4.700-1.800-2-4.500 4.500 2z"/>',jam:'<path d="M5 18.500v-3l1-3h12l1 3v3M7.500 9l.8-2.500h7.400l.8 2.500M7.500 15.500h.01M16.500 15.500h.01M7 18.500V20M17 18.500V20"/>',
  works:'<path d="M9 5.500 5.500 18M15 5.500 18.500 18M9 5.500h6M4 18.500h16M7.300 11.500h9.400M8.200 8.500h7.600M6.400 15h11.200"/>',pothole:'<path d="M3 12h4l2-1.500 3 1.500 3-1.500 2 1.500h4M7 12c.5 4 2.500 6 5 6s4.500-2 5-6"/>',closure:'<circle cx="12" cy="12" r="8"/><path d="M7.500 12h9" stroke-width="3.200"/>',parking:'<rect x="4.500" y="4.500" width="15" height="15" rx="3"/><path d="M10 16V8h3a2.500 2.500 0 0 1 0 5h-3"/>',
  bell:'<path d="M6 17h12l-1.500-2.500V11a4.500 4.500 0 0 0-9 0v3.500zM10.500 19.500a1.600 1.600 0 0 0 3 0"/>',
  camera:'<rect x="4" y="7" width="13" height="9" rx="2"/><circle cx="10.500" cy="11.500" r="2.300"/><path d="M17 9.500l3-1.500v7l-3-1.500M10.500 16v4"/>',section:'<path d="M5 6v12M19 6v12M8 12h8M13.500 9l3 3-3 3"/>',redlight:'<rect x="8" y="3.500" width="8" height="17" rx="3"/><circle cx="12" cy="8" r="1.600" fill="currentColor"/>',curve:'<path d="M8 20v-5a5 5 0 0 1 5-5h4M13.500 6.500 17 10l-3.500 3.500"/>',rail:'<path d="M5 5l14 14M19 5 5 19"/>',toll:'<circle cx="12" cy="12" r="8"/><path d="M9.500 9.500h5l-5 5.500h5"/>',bump:'<path d="M3 16h4c1.500 0 2-5 5-5s3.500 5 5 5h4"/>',lane:'<path d="M7 20V13L10 9V4M17 20V13L14 9V4"/>',tight:'<path d="M5 4h14M5 20h14M12 7v10M9 9.500 12 7l3 2.500M9 14.500l3 2.500 3-2.500"/>',flag:'<path d="M6 21V4h11l-2.500 4L17 12H6"/>'
};
P.accident=P.crash;P.hazard=P.report;P.shoulder=P.car;P.ban=P.closure;
export const has=n=>n in P;
export const icon=(n,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]||P.info}</svg>`;
/** Wypełnia znaczniki <i data-i="nazwa"> w podanym fragmencie strony. */
export function paint(root=document){for(const e of root.querySelectorAll('i[data-i]'))if(e.dataset.done!==e.dataset.i){e.innerHTML=icon(e.dataset.i);e.dataset.done=e.dataset.i}}
const T=(d,h)=>`<svg class="turn" viewBox="0 0 48 48" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="${h}" fill="currentColor"/></svg>`;
const side=(l,s)=>l?s.replace('<svg class="turn"','<svg class="turn" style="transform:scaleX(-1)"'):s;
/** Strzałka manewru w stylu tablicy kierunkowej. */
export function turnIcon(type='',modifier=''){
  const l=/left/.test(modifier);
  if(type==='arrive')return `<svg class="turn" viewBox="0 0 48 48" aria-hidden="true"><path d="M13 44V5h24l-5 9 5 9H18v21z" fill="currentColor"/></svg>`;
  if(modifier==='uturn')return T('M33 44V20a9.500 9.500 0 0 0-19 0v9','M3.500 27h21L14 41z');
  if(/sharp/.test(modifier))return side(l,T('M15 44V13l13 14','M35 14v21H14z'));
  if(/slight/.test(modifier))return side(l,T('M18 44V29l9-11','M35 6v19L18.500 11z'));
  if(/left|right/.test(modifier))return side(l,T('M14 44V25q0-6 6-6h9','M27 7.500 43 19 27 30.500z'));
  return T('M24 44V18','M11.500 21 24 4l12.500 17z');
}
