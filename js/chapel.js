// Schizma – pravá místnost za dveřmi (zlatý klíč): malá papežská kaple podle lateránské Sancta Sanctorum.
// Je v ní úplná tma. Shora padá jediný kužel světla na zlatý relikviář s prázdným místem pro srdce (js/reliquary.js) a dál
// nic neosvětlí. Teprve srdce Serafína v něm vzplane, od něj se rozsvítí celá místnost a obraz Papeže se otevře jako dvířka
// tajné schránky. Leží v ní trnová koruna (js/crown.js), nápověda k lebkám v levé místnosti. Srdce pak hoří natrvalo.
import { sfx } from './sound.js?v=80';
import { coreSVG, wing } from './items.js?v=80';
import { reliquary, DEFS as RELIC, HEART_AT } from './reliquary.js?v=80';
import { crownView, lying, soon } from './crown.js?v=80';
import { canvas, moved, painter } from './solid.js?v=80';
import { halo, cone, shine } from './light.js?v=80';
import { W, FAR, NEAR, L, FLOOR, MID, X, Y, IN, OUT, svg, rect, plane, stand, saint, flame, snuffed, vault, glow, fly } from './space.js?v=80';

// ---------- rozměry ----------
// Stěny jsou vysoké S, hrotitá klenba má vrchol H nad podlahou.
const S = 640, H = 1260, SPRING = FLOOR - S, LONG = L; // LONG: jak dlouhé stěny a podlaha se kreslí; 3D místnost (js/lateran/behind.js) je má až za práh
const BAY = 430, COL = 44; // rozteč sloupů podél stěny (od zadního rohu) a jejich šířka

// ---------- barvy a vzory ----------
const MAR = '#e2d6bd', DIM = '#b9a98a', RED = '#8a2730', GRN = '#2c5d4c', GLD = '#d2a23c', INK = '#33241a', BLU = '#22407f';
const DEFS = `<svg class="r-defs" width="0" height="0" aria-hidden="true"><defs>
  <pattern id="rm-m" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M0 0H34V34H0Z" fill="${MAR}"/><path d="M17 1L33 17L17 33L1 17Z" fill="${RED}"/><path d="M17 9L25 17L17 25L9 17Z" fill="${GLD}"/><path d="M0 0H9L0 9ZM34 0V9L25 0ZM0 34V25L9 34ZM34 34H25L34 25Z" fill="${GRN}"/></pattern>
  <pattern id="rm-t" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 0H24V24H0Z" fill="${MAR}"/><path d="M0 24L12 0L24 24Z" fill="${GRN}"/><path d="M6 24L12 12L18 24Z" fill="${GLD}"/></pattern>
  <pattern id="rm-q" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M0 0H36V36H0Z" fill="${MAR}"/><path d="M0 0H18V18H0Z" fill="${RED}"/><path d="M18 18H36V36H18Z" fill="${GRN}"/><path d="M27 4L32 9L27 14L22 9ZM9 22L14 27L9 32L4 27Z" fill="${GLD}"/><path d="M9 4L14 9L9 14L4 9ZM27 22L32 27L27 32L22 27Z" fill="${MAR}"/></pattern>
  <pattern id="rm-h" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M0 0H44V44H0Z" fill="${RED}"/><path d="M22 1L27 17L43 22L27 27L22 43L17 27L1 22L17 17Z" fill="${MAR}"/><circle cx="22" cy="22" r="4.500" fill="${GLD}"/><path d="M0 0H8L0 8ZM44 0V8L36 0ZM0 44V36L8 44ZM44 44H36L44 36Z" fill="${GRN}"/></pattern>
  <pattern id="rm-d" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M0 0H26V26H0Z" fill="#c9973a"/><path d="M13 0L26 13L13 26L0 13Z" fill="none" stroke="#a97824" stroke-width="1.300"/><circle cx="13" cy="13" r="2.200" fill="#efd58d"/></pattern>
  <pattern id="rm-s" width="96" height="123.600" patternUnits="userSpaceOnUse"><path d="M0 0H96V123.600H0Z" fill="${BLU}"/><g fill="#e9c767"><path id="rm-st" d="M24 14L27 25L38 22L31 31L38 40L27 37L24 48L21 37L10 40L17 31L10 22L21 25Z"/><path d="M72 76L75 87L86 84L79 93L86 102L75 99L72 110L69 99L58 102L65 93L58 84L69 87Z"/><circle cx="72" cy="30" r="2.600"/><circle cx="24" cy="92" r="2.600"/></g></pattern>
  <linearGradient id="rm-fold" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8d7a5c" stop-opacity=".55"/><stop offset=".25" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#8d7a5c" stop-opacity=".4"/><stop offset=".75" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#8d7a5c" stop-opacity=".55"/></linearGradient>
  <linearGradient id="rm-col" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8f8068"/><stop offset=".35" stop-color="#f1e7d2"/><stop offset="1" stop-color="#84755d"/></linearGradient>
  <linearGradient id="rm-gold" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8a6120"/><stop offset=".4" stop-color="#edc965"/><stop offset="1" stop-color="#8a6120"/></linearGradient>
  <linearGradient id="rm-sv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0b0713" stop-opacity=".42"/><stop offset=".2" stop-color="#0b0713" stop-opacity="0"/><stop offset=".84" stop-color="#0b0713" stop-opacity="0"/><stop offset="1" stop-color="#0b0713" stop-opacity=".5"/></linearGradient>
  <radialGradient id="rm-kr" gradientUnits="userSpaceOnUse" cx="320" cy="330" r="268"><stop offset="0" stop-color="#fffbe2"/><stop offset=".26" stop-color="#ffe07e"/><stop offset=".55" stop-color="#ff9f2f" stop-opacity=".95"/><stop offset=".82" stop-color="#ee4d1a" stop-opacity=".72"/><stop offset="1" stop-color="#c3211a" stop-opacity="0"/></radialGradient>
  <radialGradient id="rm-ks" gradientUnits="userSpaceOnUse" cx="320" cy="330" r="150"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff2b0" stop-opacity=".95"/><stop offset="1" stop-color="#ffc44a" stop-opacity=".1"/></radialGradient>
  </defs></svg>`;

// výklenek: trojlistý oblouk na sloupcích, zlaté pole a postava se svatozáří
const arched = (x, y, w, h) => {
  const cx = x + w / 2, a = w / 2 - 13, r = a / 2, sy = y + a + 16, foot = y + h;
  return { cx, a, r, sy, foot, top: y + 16, arch: `M${cx - a} ${foot}V${sy}A${r} ${r} 0 0 1 ${cx - r} ${sy - r}A${r} ${r} 0 0 1 ${cx + r} ${sy - r}A${r} ${r} 0 0 1 ${cx + a} ${sy}V${foot}Z` };
};
// zlaté pole a na něm postava se svatozáří
function figure({ cx, a, foot, arch }, h, t) {
  const tall = { K: 0.7, Q: 0.62, B: 0.58, N: 0.62, C: 0.58, P: 0.5 }[t] * h, head = foot - 10 - tall * 0.8;
  return `<path d="${arch}" fill="url(#rm-d)"/>${rect(cx - a, foot - 20, 2 * a, 20, GRN)}<circle cx="${cx}" cy="${head}" r="${tall * 0.27}" fill="#f0d58e" stroke="#8a5f1c" stroke-width="3"/>${saint(t, cx, foot - 10, tall)}`;
}
function niche(x, y, w, h, t) {
  const n = arched(x, y, w, h), { cx, r, sy, foot, arch } = n;
  return rect(x, y, w, h, MAR) + `<path d="M${x + 6} ${y + 6}H${cx - r}Q${x + 14} ${sy - r - 8} ${x + 6} ${sy}ZM${x + w - 6} ${y + 6}H${cx + r}Q${x + w - 14} ${sy - r - 8} ${x + w - 6} ${sy}Z" fill="${RED}"/>`
    + (t === 'K' ? shrine(n) : figure(n, h, t))
    + `<path d="${arch}" fill="none" stroke="${INK}" stroke-width="9"/><path d="${arch}" fill="none" stroke="#f3ead4" stroke-width="5"/>`
    + [x, x + w].map((k) => `${rect(k - 6, sy + 8, 12, foot - sy - 8, 'url(#rm-col)')}<path d="M${k - 11} ${sy - 6}H${k + 11}L${k + 6} ${sy + 9}H${k - 6}ZM${k - 10} ${foot}V${foot - 9}H${k + 10}V${foot}Z" fill="${GLD}" stroke="${INK}" stroke-width="1.500"/>`).join('');
}

// Schránka za obrazem Papeže: zlatý výklenek a v něm na sloupku poduška, na které leží trnová koruna
function shrine({ cx, a, sy, foot, arch }) {
  const by = foot - 44, my = by - 92;
  let rays = '';
  for (let i = 0; i < 24; i++) { const f = (i * Math.PI) / 12, l = i % 2 ? 62 : 88; rays += `M${(cx + 26 * Math.cos(f)).toFixed(1)} ${(my + 26 * Math.sin(f)).toFixed(1)}L${(cx + l * Math.cos(f)).toFixed(1)} ${(my + l * Math.sin(f)).toFixed(1)}`; }
  return `<clipPath id="rm-sc"><path d="${arch}"/></clipPath><clipPath id="rm-sz"><path d="M${cx - 55} ${by}V${sy + 4}Q${cx - 55} ${sy - 50} ${cx} ${sy - 64}Q${cx + 55} ${sy - 50} ${cx + 55} ${sy + 4}V${by}Z"/></clipPath><g clip-path="url(#rm-sc)"><path d="${arch}" fill="#6d4417"/><path d="M${cx - a} ${foot}V${sy - 60}L${cx - 55} ${sy - 30}V${by}ZM${cx + a} ${foot}V${sy - 60}L${cx + 55} ${sy - 30}V${by}Z" fill="#8d5c20"/>
    <g clip-path="url(#rm-sz)">${rect(cx - 60, sy - 80, 120, 260, '#f0c65c')}${rect(cx - 60, sy - 80, 120, 260, 'url(#rm-d)', ' opacity=".55"')}<path d="${rays}" stroke="#fff4c8" stroke-width="3" stroke-linecap="round" opacity=".9"/><circle cx="${cx}" cy="${my}" r="22" fill="#fffbe8" opacity=".9"/></g>
    <path d="M${cx - a} ${foot}L${cx - 55} ${by}H${cx + 55}L${cx + a} ${foot}Z" fill="#5a1a22" stroke="${GLD}" stroke-width="2.500"/></g>
    ${rect(cx - 15, by - 34, 30, 56, 'url(#rm-col)')}<path d="M${cx - 24} ${by - 44}H${cx + 24}L${cx + 15} ${by - 28}H${cx - 15}ZM${cx - 24} ${by + 30}V${by + 21}H${cx - 17}V${by + 13}H${cx + 17}V${by + 21}H${cx + 24}V${by + 30}Z" fill="${GLD}" stroke="${INK}" stroke-width="2"/>
    <path d="M${cx - 37} ${by - 88}Q${cx} ${by - 93} ${cx + 37} ${by - 88}Q${cx + 41} ${by - 70} ${cx + 47} ${by - 54}Q${cx + 49} ${by - 44} ${cx + 46} ${by - 38}Q${cx} ${by - 31} ${cx - 46} ${by - 38}Q${cx - 49} ${by - 44} ${cx - 47} ${by - 54}Q${cx - 41} ${by - 70} ${cx - 37} ${by - 88}Z" fill="#7d1620" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>
    <path d="M${cx - 35} ${by - 86}Q${cx} ${by - 91} ${cx + 35} ${by - 86}Q${cx + 39} ${by - 70} ${cx + 45} ${by - 54}Q${cx} ${by - 45} ${cx - 45} ${by - 54}Q${cx - 39} ${by - 70} ${cx - 35} ${by - 86}Z" fill="#b22a36"/><path d="M${cx - 45} ${by - 53}Q${cx} ${by - 44} ${cx + 45} ${by - 53}" fill="none" stroke="${GLD}" stroke-width="2"/><g fill="${GLD}" stroke="${INK}" stroke-width="1.500">${[[-38, -89], [38, -89], [-48, -42], [48, -42]].map(([p, q]) => `<circle cx="${cx + p}" cy="${by + q}" r="4.500"/>`).join('')}</g>`;
}

// malovaný závěs: látka visí z kroužků, dole červený lem
function drape(x, y, w, h) {
  const n = Math.max(1, Math.round(w / 108)), s = w / n;
  let out = rect(x, y, w, h, '#4a2323');
  for (let i = 0; i < n; i++) {
    const a = x + i * s, m = a + s / 2, b = a + s, by = y + h;
    out += `<path d="M${a} ${y + 7}Q${m} ${y + 46} ${b} ${y + 7}V${by - 14}Q${b - s / 4} ${by + 2} ${m} ${by - 12}Q${a + s / 4} ${by + 2} ${a} ${by - 14}Z" fill="#e6d8b8"/>`
      + `<path d="M${a} ${by - 62}Q${m} ${by - 48} ${b} ${by - 62}V${by - 38}Q${m} ${by - 24} ${a} ${by - 38}Z" fill="${RED}"/><path d="M${a} ${by - 30}Q${m} ${by - 16} ${b} ${by - 30}" fill="none" stroke="${GLD}" stroke-width="4"/>`
      + `<path d="M${m} ${y + 78}L${m + 13} ${y + 96}L${m} ${y + 114}L${m - 13} ${y + 96}Z" fill="${RED}"/><circle cx="${m}" cy="${y + 96}" r="5" fill="${GLD}"/>`
      + `<path d="M${a} ${y + 7}Q${m} ${y + 46} ${b} ${y + 7}V${by - 14}Q${b - s / 4} ${by + 2} ${m} ${by - 12}Q${a + s / 4} ${by + 2} ${a} ${by - 14}Z" fill="url(#rm-fold)"/>`
      + `<path d="M${a + 6} ${y + 14}Q${a + s * 0.3} ${y + h * 0.4} ${a + s * 0.26} ${by - 12}M${b - 6} ${y + 14}Q${b - s * 0.3} ${y + h * 0.4} ${b - s * 0.26} ${by - 12}" fill="none" stroke="#a8936a" stroke-width="2.500"/><circle cx="${a}" cy="${y + 5}" r="6" fill="${GLD}" stroke="${INK}" stroke-width="1.500"/>`;
  }
  return out + `<circle cx="${x + w}" cy="${y + 5}" r="6" fill="${GLD}" stroke="${INK}" stroke-width="1.500"/>`;
}

// točený sloup s mozaikovou šroubovicí, stojí na podlaze (y1) a nese klenební pás (y0)
function column(x, y0, y1) {
  let coil = '';
  for (let y = y0 + 60; y < y1 - 78; y += 34) coil += `M${x - 15} ${y + 24}L${x + 15} ${y}V${y + 13}L${x - 15} ${y + 37}Z`;
  return rect(x - 15, y0 + 46, 30, y1 - y0 - 92, 'url(#rm-col)') + `<path d="${coil}" fill="${RED}"/><path d="${coil}" fill="none" stroke="${GLD}" stroke-width="2.500"/>`
    + `<path d="M${x - 24} ${y0}H${x + 24}V${y0 + 12}L${x + 15} ${y0 + 46}H${x - 15}L${x - 24} ${y0 + 12}Z" fill="${GLD}" stroke="${INK}" stroke-width="2"/><path d="M${x - 17} ${y0 + 38}Q${x - 10} ${y0 + 16} ${x} ${y0 + 38}Q${x + 10} ${y0 + 16} ${x + 17} ${y0 + 38}" fill="none" stroke="#8a5f1c" stroke-width="3"/>`
    + `<path d="M${x - 24} ${y1}V${y1 - 26}H${x - 18}V${y1 - 46}H${x + 18}V${y1 - 26}H${x + 24}V${y1}Z" fill="${MAR}" stroke="${INK}" stroke-width="2"/>`;
}

// Společné pásy stěny: nápisový vlys, výklenky, mozaika, závěs a sokl. y0 = pata klenby
const ROWS = { frieze: [8, 50], niche: [66, 268], band: [342, 24], drape: [370, 226], base: [596, 44] };
const strips = (x, w, y0) => rect(x, y0, w, S, '#cbbb98') + rect(x, y0 + ROWS.frieze[0], w, ROWS.frieze[1], '#4b1c26') + rect(x, y0 + ROWS.frieze[0], w, 5, GLD) + rect(x, y0 + ROWS.frieze[0] + ROWS.frieze[1] - 5, w, 5, GLD)
  + `<g transform="translate(${x} ${y0 + ROWS.band[0]})">${rect(0, 0, w, 24, 'url(#rm-t)')}</g>` + drape(x, y0 + ROWS.drape[0], w, ROWS.drape[1])
  + rect(x, y0 + ROWS.base[0], w, ROWS.base[1], DIM) + rect(x, y0 + ROWS.base[0], w, 6, MAR);

function sideWall(left, L = LONG, bare = false) { // bare: bez malovaných sloupů, ve 3D před stěnou stojí skutečné
  const at = (d) => (left ? L - d : d), more = L - LONG, who = left ? ['N', 'B', 'C', 'P', 'Q', 'N', 'K', 'B'] : ['Q', 'N', 'P', 'B', 'C', 'P', 'N', 'K'];
  let out = strips(left ? more : 0, LONG, 0) + (more ? strips(left ? 0 : LONG, more, 0) : ''), i = 0;
  for (let b = 0; b * BAY < L; b++) for (let k = 0; k < 2; k++) { const d = b * BAY + COL / 2 + 7 + k * 189; out += niche(left ? at(d) - 182 : at(d), ROWS.niche[0], 182, ROWS.niche[1], who[i++ % 8]); }
  if (!bare) for (let d = 0; d < L; d += BAY) out += column(at(d), 0, S);
  return svg(L, S, out + rect(0, 0, L, S, 'url(#rm-sv)'));
}

const VAULT = (() => { // hrotitý oblouk: levá půlka má střed vpravo od osy
  const h = H - S, c = (W * W / 4 + h * h) / W, a1 = Math.acos((W / 2 - c) / c), N = 7;
  return { h, c, N, at: (i) => { const f = Math.PI - (Math.PI - a1) * (i / N); return [-W / 2 + c + c * Math.cos(f), SPRING - c * Math.sin(f)]; } };
})();
const ARCH = `M0 ${H}V${H - S}A${VAULT.c} ${VAULT.c} 0 0 1 ${W / 2} 0A${VAULT.c} ${VAULT.c} 0 0 1 ${W} ${H - S}V${H}Z`;
const ROSE = [W / 2, 384, 196]; // rozeta v zadní stěně: střed a poloměr

const cherub = (x, y, m = 1, k = 1) => `<g transform="translate(${x} ${y}) scale(${m * k} ${k})"><g fill="${RED}" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"><path d="M0 -6C-20 -52 -58 -60 -84 -44C-64 -40 -58 -30 -56 -20C-70 -22 -80 -16 -84 -6C-66 -6 -56 2 -50 10C-60 12 -66 18 -68 26C-46 24 -22 22 0 14Z"/><path d="M0 -6C20 -52 58 -60 84 -44C64 -40 58 -30 56 -20C70 -22 80 -16 84 -6C66 -6 56 2 50 10C60 12 66 18 68 26C46 24 22 22 0 14Z"/><path d="M0 8C-26 26 -26 62 0 92C26 62 26 26 0 8Z"/></g><g stroke="#e8b75c" stroke-width="2" fill="none"><path d="M-14 -4C-34 -28 -52 -36 -70 -38M-14 4C-32 -8 -46 -12 -66 -8M14 -4C34 -28 52 -36 70 -38M14 4C32 -8 46 -12 66 -8M0 24V78M-8 34C-10 50 -6 62 0 72M8 34C10 50 6 62 0 72"/></g><circle cy="-2" r="24" fill="#f0d58e" stroke="#8a5f1c" stroke-width="2.500"/><circle cy="-2" r="14" fill="#f0dcc0" stroke="${INK}" stroke-width="2"/><path d="M-13 -5Q-9 -17 0 -16Q9 -17 13 -5Q6 -11 0 -11Q-6 -11 -13 -5Z" fill="#8a5a24"/><circle cx="-5" cy="-1" r="1.700" fill="${INK}"/><circle cx="5" cy="-1" r="1.700" fill="${INK}"/></g>`;

const PORTA = [32 + 2 * 189, H - S + ROWS.niche[0], 180, ROWS.niche[1]]; // prostřední výklenek zadní stěny
function farWall(bare = false) {
  const y0 = H - S;
  let out = `<path d="${ARCH}" fill="#c9b893"/><clipPath id="rm-far"><path d="${ARCH}"/></clipPath><g clip-path="url(#rm-far)">`;
  out += `<path d="M0 0H${W}V${y0}H0Z" fill="#2a4a8c"/><g transform="translate(20 6)"><path d="M-20 -6H${W}V${y0}H-20Z" fill="url(#rm-s)"/></g>`;
  out += cherub(170, 470, 1) + cherub(830, 470, 1);
  out += strips(0, W, y0);
  ['Q', 'B', 'K', 'N', 'C'].forEach((t, i) => { out += niche(32 + i * 189, y0 + ROWS.niche[0], 180, ROWS.niche[1], t); });
  out += `<text transform="translate(${W / 2} ${y0 + (bare ? 44.5 : 46)}) scale(${bare ? 0.88 : 1})" text-anchor="middle" textLength="920" class="r-napis">NON EST IN TOTO SANCTIOR ORBE LOCUS</text>`; // ve 3D ho z obou stran zakrývají vystupující římsy, a tak je o něco menší
  out += (bare ? '' : column(3, y0, H) + column(W - 3, y0, H)) + '</g>';
  // kamenný prstenec kolem rozety; sklo je samostatný prvek, aby v něm mohlo být světlo
  out += `<circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${INK}" stroke-width="40"/><circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${MAR}" stroke-width="34"/><circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${RED}" stroke-width="16" stroke-dasharray="19.200 14.400"/><circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${GRN}" stroke-width="16" stroke-dasharray="8 25.600" stroke-dashoffset="-22.400"/>`;
  out += `<path d="${ARCH}" fill="none" stroke="${MAR}" stroke-width="26"/><path d="${ARCH}" fill="none" stroke="${GLD}" stroke-width="7"/>`;
  return svg(W, H, out);
}

// Půlka dvířek: na líci půlka obrazu Papeže, na rubu cherub. Rub je zrcadlově, protože se na něj hledí zezadu.
function leaf(left, back) {
  const n = arched(...PORTA), { cx, a, top, foot, arch } = n, h = foot - top, s = left ? 'l' : 'p', x0 = left ? cx - a : cx, x1 = left ? cx : cx - a;
  const pic = (x, id, inner) => `<svg viewBox="${x} ${top} ${a} ${h}" width="${a}" height="${h}" aria-hidden="true"><clipPath id="${id}"><path d="${arch}"/></clipPath><g clip-path="url(#${id})">${inner}<path d="${arch}M${cx} ${top}V${foot}" fill="none" stroke="${INK}" stroke-width="4"/></g></svg>`;
  return { src: back ? pic(x1, 'rm-r' + s, rect(cx - a, top, 2 * a, h, '#22407f') + `<path d="${arch}M${cx} ${top}V${foot}" fill="none" stroke="${GLD}" stroke-width="14"/>` + cherub(x1 + a / 2, top + 128, 1, 0.38)) : pic(x0, 'rm-l' + s, figure(n, PORTA[3], 'K')), box: [back ? x1 : x0, top], w: a, h };
}
const halfDoor = (left) => `<div class="r-dvirka ${left ? 'l' : 'p'}"><div class="lic">${leaf(left, false).src}</div><div class="rub">${leaf(left, true).src}</div></div>`;

// Podlaha po vzoru Cosmatů: uprostřed řetěz kruhů, po stranách pole s drobnými vzory
function floor(L = LONG) {
  const cx = W / 2, R = 118, step = 236;
  let out = rect(0, 0, W, L, '#b3a486');
  for (let i = 0, y = 26; y < L; i++, y += step) for (const [x, k] of [[42, 0], [742, 1]]) {
    out += rect(x, y, 216, step - 26, MAR) + `<g transform="translate(${x + 14} ${y + 14})">${rect(0, 0, 188, step - 54, `url(#rm-${['q', 'h', 'm', 'q', 'h', 't'][(i + k * 2) % 6]})`)}</g>`;
    if (i % 2 === k) out += `<circle cx="${x + 108}" cy="${y + step / 2 - 13}" r="62" fill="${MAR}"/><circle cx="${x + 108}" cy="${y + step / 2 - 13}" r="50" fill="${k ? RED : GRN}"/>`;
  }
  out += rect(cx - 212, 0, 424, L, MAR) + `<g transform="translate(${cx - 200} 0)">${rect(0, 0, 34, L, 'url(#rm-m)')}</g><g transform="translate(${cx + 166} 0)">${rect(0, 0, 34, L, 'url(#rm-m)')}</g>` + rect(cx - 160, 0, 320, L, '#6d1f2a');
  let band = '';
  for (let y = R - 8, i = 0; y - R < L; y += step, i++) {
    out += `<circle cx="${cx}" cy="${y}" r="${R}" fill="${MAR}"/><g transform="translate(${cx} ${y})"><circle r="${R - 12}" fill="url(#rm-m)"/></g><circle cx="${cx}" cy="${y}" r="${R - 40}" fill="${MAR}"/><circle cx="${cx}" cy="${y}" r="${R - 50}" fill="${i % 2 ? GRN : RED}"/><circle cx="${cx}" cy="${y}" r="${R - 66}" fill="none" stroke="${i % 2 ? '#4c8672' : '#ac4650'}" stroke-width="3"/>`;
    band += `<circle cx="${cx - 128}" cy="${y + step / 2}" r="26" fill="${MAR}"/><circle cx="${cx - 128}" cy="${y + step / 2}" r="16" fill="${GRN}"/><circle cx="${cx + 128}" cy="${y + step / 2}" r="26" fill="${MAR}"/><circle cx="${cx + 128}" cy="${y + step / 2}" r="16" fill="${GRN}"/>`;
  }
  return out + band + rect(0, 0, 26, L, MAR) + rect(W - 26, 0, 26, L, MAR);
}

// pruh klenby: noční nebe se zlatými hvězdami a mozaikové pásy nad sloupy
function sky(len, h, left, i) {
  const at = (d) => (left ? len - d : d);
  let out = `<g transform="translate(${i % 2 ? 48 : 0} 0)"><path d="M-48 0H${len}V${h}H-48Z" fill="url(#rm-s)"/></g>`;
  for (let d = 0; d < len; d += BAY) out += rect(at(d) - 28, 0, 56, h, MAR) + `<g transform="translate(${at(d) - 17} ${left ? 0 : 0})">${rect(0, 0, 34, h, 'url(#rm-m)')}</g>`;
  return svg(len, h, out + `<path d="M0 0H${len}V${h}H0Z" fill="#070512" opacity="${(0.05 + 0.05 * i).toFixed(2)}"/>`);
}

const altar = () => svg(400, 176, `${rect(20, 24, 360, 152, MAR)}${rect(20, 24, 360, 152, 'none', ` stroke="${INK}" stroke-width="3"`)}<g transform="translate(34 38)">${rect(0, 0, 332, 124, 'url(#rm-m)')}</g>${rect(48, 52, 90, 96, MAR)}${rect(262, 52, 90, 96, MAR)}${rect(58, 62, 70, 76, GRN)}${rect(272, 62, 70, 76, GRN)}<circle cx="200" cy="100" r="60" fill="${MAR}"/><circle cx="200" cy="100" r="48" fill="${RED}"/><path d="M193 66H207V93H234V107H207V134H193V107H166V93H193Z" fill="${GLD}"/>
  ${rect(4, 0, 392, 26, '#efe6d2')}<path d="M4 26H396" stroke="${INK}" stroke-width="3"/><path d="M4 26L14 46L24 26L34 46L44 26L54 46L64 26L74 46L84 26L94 46L104 26L114 46L124 26L134 46L144 26L154 46L164 26L174 46L184 26L194 46L204 26L214 46L224 26L234 46L244 26L254 46L264 26L274 46L284 26L294 46L304 26L314 46L324 26L334 46L344 26L354 46L364 26L374 46L384 26L394 46L396 26Z" fill="#f6eede" stroke="#b9a37a" stroke-width="1.500"/>`);

// ---------- měkká světla (js/light.js) ----------
const CANDLE = halo([[0, 255, 190, 90, 0.5], [0.45, 255, 160, 60, 0.16], [1, 255, 160, 60, 0]]); // záře kolem plamene
const HEART = halo([[0, 255, 190, 90, 0.46], [0.42, 255, 160, 60, 0.1], [0.84, 255, 160, 60, 0]]); // a kolem srdce
const RELICT = halo([[0, 255, 238, 176, 0.1], [0.12, 255, 238, 176, 0.1], [0.24, 255, 226, 150, 0.46], [0.44, 255, 200, 104, 0.17], [1, 255, 200, 104, 0]]); // svatozář za korunou
const FLASH = halo([[0, 255, 248, 220, 0.96], [0.3, 255, 190, 90, 0.55], [0.6, 255, 130, 40, 0.16], [1, 255, 130, 40, 0]]); // dopad hvězdy
const WAVE = halo([[0, 255, 216, 134, 0], [0.58, 255, 216, 134, 0], [0.76, 255, 216, 134, 0.9], [0.92, 255, 216, 134, 0]], 96); // a vlna po podlaze
const CONE = cone(460, 1300, 377, (6.8 * Math.PI) / 180, [214, 224, 255], 0.3);

const candelabrum = (id) => svg(90, 400, `<path d="M45 96V360" stroke="${INK}" stroke-width="17"/><path d="M45 96V360" stroke="url(#rm-gold)" stroke-width="13"/>${rect(38.5, 96, 13, 266, 'url(#rm-gold)')}
  <path d="M14 100H76L66 114H24Z" fill="url(#rm-gold)" stroke="${INK}" stroke-width="2.500"/>${[150, 226, 302].map((y) => `<ellipse cx="45" cy="${y}" rx="15" ry="10" fill="url(#rm-gold)" stroke="${INK}" stroke-width="2.500"/>`).join('')}<path d="M45 340Q22 366 8 392H24Q36 376 45 374Q54 376 66 392H82Q68 366 45 340Z" fill="url(#rm-gold)" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>
  <path d="M34 34Q45 29 56 34V101H34Z" fill="#efe2c2" stroke="#6b5334" stroke-width="2"/><path d="M37 37V52Q39 57 41 52V40" fill="#fff8e4"/><path d="M45 33V25" stroke="#2a1608" stroke-width="2.500"/>`) + shine(CANDLE, 'r-kruh') + flame('', '', id);

// Šest křídel z ohně kolem srdce v relikviáři: dvě vzhůru, dvě do stran, dvě dolů
const seraph = () => {
  const pair = (cls, x, y, a, l, o) => { const [f, c] = wing(x, y, a, l, o), side = `<path d="${f}" fill="url(#rm-kr)"/><path d="${c}" fill="url(#rm-ks)"/>`; return `<i class="r-kr ${cls}"><svg viewBox="0 0 640 560" aria-hidden="true">${side}<g transform="translate(640 0) scale(-1 1)">${side}</g></svg></i>`; };
  return `<div class="r-sera">${pair('k3', 288, 366, 118, 190, { n: 6, fan: 11, w: 14, bend: -18 })}${pair('k2', 286, 330, 188, 258, { n: 8, fan: -8, w: 15, bend: 26 })}${pair('k1', 300, 300, 249, 262, { n: 7, fan: -8, w: 15, bend: 24 })}</div>`;
};
// relikviář; srdce má v něm přesně své místo, jen ve tmě ještě není vidět
const STAND = [220, 210], AT = STAND[1] - HEART_AT.high, HW = 64 * HEART_AT.size, HH = 104 * HEART_AT.size;
const holder = () => `${seraph()}<div class="r-telo"></div><div class="r-srdce" style="left:${STAND[0] / 2 - HW / 2}px;top:${AT - 62 * HEART_AT.size}px;width:${HW}px;height:${HH}px"><i>${coreSVG()}</i></div>`;

// ---------- stavba ----------
// Díly s třídou r-t jsou ve tmě neviditelné. Rozsvítí se od podlahy ke klenbě; --d říká, kdy na který dojde.
const later = (s) => `--d:${s.toFixed(2)}s`;
const SPOT = 420; // osvětlený kruh podlahy pod relikviářem
const CROWN = [132, 84], SMALL = CROWN.map((v) => Math.round(v * Math.max(1, Math.min(2, devicePixelRatio || 1)))); // koruna na podušce a body jejího plátna; víc by se při zmenšení jen rozsypalo
if (!document.documentElement.classList.contains('lat')) soon(...SMALL); // nakreslí se, dokud hráč stojí venku u dveří; ve 3D kapli leží koruna doopravdy
// prach ve světle
const DUST = [[196, 520, 1.6], [262, 610, 1.2], [230, 730, 1.4], [170, 815, 1.1], [292, 850, 1.7], [214, 930, 1.2], [318, 985, 1.4], [150, 1010, 1.2]];
const dust = (cls, dx, dy) => `<i class="r-prach ${cls}" style="left:${140 + dx}px;top:${510 + dy}px"><svg viewBox="140 510 190 510" fill="#f4f7ff" aria-hidden="true">${DUST.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</svg></i>`;

function build() {
  const u = MID - FAR, v = NEAR - MID, fire = FLOOR - HEART_AT.high; // kde je oheň: od zadní stěny, od předního okraje, výška
  const out = [
    plane(W, H, [-W / 2, FLOOR - H, FAR], X, Y, farWall() + '<i class="r-rose"></i>' + glow(W / 2, fire - FLOOR + H, 'r-sv daleko'), 'r-t', later(0.75), 0.75),
    plane(L, S, [-W / 2, SPRING, NEAR], IN, Y, sideWall(true) + glow(v, fire - SPRING), 'r-t', later(0.35), 1),
    plane(L, S, [W / 2, SPRING, FAR], OUT, Y, sideWall(false) + glow(u, fire - SPRING), 'r-t', later(0.35), 1),
    plane(W, L, [-W / 2, FLOOR, FAR], X, OUT, svg(W, L, `<g id="rm-zem">${floor()}</g>`) + '<i class="r-odraz"></i>' + glow(W / 2, u, 'r-sv zem'), 'r-t', later(0)),
    plane(SPOT, SPOT, [-SPOT / 2, FLOOR - 0.6, MID - SPOT / 2], X, OUT, `<svg viewBox="${W / 2 - SPOT / 2} ${u - SPOT / 2} ${SPOT} ${SPOT}" width="${SPOT}" height="${SPOT}" aria-hidden="true"><use href="#rm-zem"/></svg>`, 'r-kolo'),
    plane(SPOT, SPOT, [-SPOT / 2, FLOOR - 1.2, MID - SPOT / 2], X, OUT, shine(WAVE, 'r-vlna'), 'r-vln'),
    vault(VAULT.at, VAULT.N, (len, h, left, i) => sky(len, h, left, i) + glow(left ? v : u, h * (1.6 + i), 'r-sv nebe'), 'r-t', (i) => later(0.7 + i * 0.1)),
  ];
  // stupeň a oltář u zadní stěny
  const step = rect(0, 0, 600, 190, MAR) + `<g transform="translate(14 0)">${rect(0, 0, 572, 176, 'url(#rm-q)')}</g>`;
  out.push(plane(600, 190, [-300, FLOOR - 34, FAR], X, OUT, svg(600, 190, step), 'r-t', later(0.55)), plane(600, 34, [-300, FLOOR - 34, FAR + 190], X, Y, svg(600, 34, rect(0, 0, 600, 34, '#efe6d2') + `<g transform="translate(0 8)">${rect(8, 0, 584, 20, 'url(#rm-t)')}</g>`), 'r-t', later(0.55)));
  out.push(plane(392, 104, [-196, FLOOR - 34 - 176, FAR], X, OUT, svg(392, 104, rect(0, 0, 392, 104, '#f1e8d6') + `<path d="M0 88H392" stroke="${RED}" stroke-width="6"/>`), 'r-t', later(0.6)), stand(400, 176, 0, FAR + 104, altar(), 'r-t', 34, later(0.6)));
  // dvířka schránky v zadní stěně a zlaté světlo, které se z ní vylije
  const d = arched(...PORTA), py = FLOOR - H;
  for (const left of [true, false]) out.push(plane(d.a, d.foot - d.top, [(left ? d.cx - d.a : d.cx) - W / 2, py + d.top, FAR + 1.5], X, Y, halfDoor(left), 'r-t r-3d', later(0.75)));
  out.push(plane(900, 900, [-450, py + d.top + 120 - 450, FAR + 74], X, Y, shine(RELICT, 'r-svatost'), 'r-blik'), plane(...CROWN, [-CROWN[0] / 2, py + d.foot - 44 - 70 - CROWN[1] / 2, FAR + 40], X, Y, `<canvas width="${SMALL[0]}" height="${SMALL[1]}"></canvas>`, 'r-koruna'), plane(PORTA[2], PORTA[3], [-PORTA[2] / 2, py + PORTA[1], FAR + 76], X, Y, '', 'r-schranka'));
  // Tři páry svícnů podél stěn; svíce chytají od relikviáře dozadu a dopředu
  const front = [];
  [[-600, 1.5], [-330, 1.1], [-40, 1.3]].forEach(([z, d], i) => { for (const x of [-415, 415]) { const id = `s${x < 0 ? 'l' : 'p'}${i}`; front.push(stand(90, 400, x, z, candelabrum(id), `r-svice r-t${snuffed.has(id) ? ' zhasla' : ''}`, 0, later(d + (x > 0 ? 0.12 : 0)))); } });
  // kužel světla: dva plátky v různé hloubce, ve kterých se vznáší prach; stojí v místnosti stejně jako relikviář
  front.push(stand(460, 1300, 0, MID - 60, shine(CONE, 'r-svazek') + dust('p1', 0, 0), 'r-kuzel zadni'), stand(460, 1300, 0, MID + 40, shine(CONE, 'r-svazek') + dust('p2', 34, 46), 'r-kuzel'));
  front.push(plane(760, 760, [-380, FLOOR - STAND[1] - 15 - 380, MID - 1], X, Y, shine(HEART, 'r-kruh cely'), 'r-blik'), stand(...STAND, 0, MID, holder(), 'r-relik'));
  front.push(plane(1100, 1100, [-550, fire - 550, MID + 44], X, Y, shine(FLASH, 'r-zablesk'), 'r-blik'));
  return out.join('') + front.join('');
}

function live({ dlg, calm, near }) {
  const relic = canvas(dlg.querySelector('.r-relik > .r-telo'), ...STAND, RELIC, true), small = dlg.querySelector('.r-koruna canvas');
  small.getContext('2d').drawImage(lying(...SMALL), 0, 0);
  const view = crownView({ dlg, calm, small, back: () => near(false) });
  let eye = null, drawn = null;
  const work = painter([[() => moved(drawn, eye, [0, FLOOR - 110, MID], 66), () => { relic.innerHTML = reliquary(drawn = eye, [STAND[0] / 2, STAND[1] - FLOOR]); }]]);
  return {
    eye(e) { eye = e; work.follow(); },
    sync() {},
    rest() { if (dlg.classList.contains('hori')) view.ready(); }, // koruna se nakreslí dopředu; klepnutí ji pak odkudkoli zvedne hned
    wick: (el, out) => el.closest('.r-svice').classList.toggle('zhasla', out), // se svíčkou zhasne i záře kolem ní
    tap: () => { view.show(); return true; }, back: view.back, key: view.key, end: view.end,
  };
}

// Srdce vystoupí kuželem vzhůru, zmizí v něm a jako hořící hvězda spadne do relikviáře
async function play({ dlg, target, calm, art, from, light, near, pause }) {
  if (calm) { sfx.ignis(0); sfx.heart(2, 0.5); light(); await pause(500); return; }
  const r = target.getBoundingClientRect(), x = r.left + r.width / 2 - from.left - from.width / 2, top = -from.top - from.height * 1.6, rim = r.top + (r.height * AT) / STAND[1] - from.top - from.height / 2;
  sfx.heart(1);
  await fly(dlg, art, from, [[0, 0, 1, 0], [x * 0.75, rim * 0.55 - 40, 1.25, 0.45], [x, top, 0.7, 1]], 1100, 'cubic-bezier(.5, 0, .5, 1)');
  await pause(260);
  sfx.fall();
  await fly(dlg, `<i class="r-ohon"></i>${art}`, from, [[x, top, 0.8, 0], [x, rim, 1.05, 1]], 540, 'cubic-bezier(.55, 0, .9, .6)', 'pada');
  sfx.ignis(0);
  dlg.classList.add('vzplane', 'zije');
  light();
  sfx.heart(3, 0.85);
  await pause(2600);
  // Místnost je vidět celá a pohled dojde blíž k zadní stěně: obraz Papeže se rozestoupí a za ním je schránka
  near(true);
  await pause(900);
  sfx.bolt();
  await pause(620);
  sfx.door(true); sfx.light(0.5);
  dlg.classList.remove('vzplane');
  await pause(1500); // hráč zůstane stát u schránky, koruna je na dosah
}
// klepnutí na relikviář: studené zlato zazní, hořící srdce jednou udeří
const touch = ({ dlg, calm, lit }) => {
  if (!lit) { sfx.lid(0); return; }
  sfx.heart(1);
  if (!calm) dlg.querySelector('.r-srdce > i').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: 0.2 }, { transform: 'scale(1.02)', offset: 0.45 }, { transform: 'scale(1.1)', offset: 0.62 }, { transform: 'scale(1)' }], { duration: 760 });
};

// malby pro 3D podobu místnosti, která je vidět pootevřenými dveřmi (js/lateran/behind.js)
export const paint = { DEFS, S, H, BAY, ROSE, VAULT, sideWall, farWall, floor: (len) => svg(W, len, floor(len)), sky, altar, leaf, door: arched(...PORTA) };
export const scene = { cls: 'kaple', use: 'ohen', item: 'srdce', target: '.r-relik', near: { sel: '.r-schranka', z: () => 620 }, defs: DEFS, build, live, play, touch };
