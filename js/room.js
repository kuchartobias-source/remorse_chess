// Schizma – místnost za dveřmi: malá papežská kaple podle lateránské Sancta Sanctorum, zatím prázdná.
// Stěny, podlaha a klenba jsou ploché kresby postavené do prostoru (CSS 3D), takže se v ní dá rozhlížet.
// Je noc a světlo jde jen rozetou. Lucerna svítí tam, kam hráč ukáže. Žhavý uhlík rozdělá v pánvi oheň,
// od něj se rozhoří svíce a je vidět všude; oheň pak hoří natrvalo.
import { pieceSVG } from './pieces.js?v=68';
import { sheet } from './puzzle.js?v=68';
import { sfx, unlock, tap, echo } from './sound.js?v=68';

// ---------- rozměry ----------
// Osa x doprava, y dolů, z k hráči; oko je v (0, 0, F). Stěny jsou vysoké S, hrotitá klenba má vrchol H nad podlahou.
const W = 1000, S = 640, H = 1260, EYE = 430, F = 760, FAR = -760, NEAR = 640, L = NEAR - FAR;
const BAY = 430, COL = 44; // rozteč sloupů podél stěny (od zadního rohu) a jejich šířka
const FLOOR = EYE, SPRING = EYE - S;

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
  <linearGradient id="rm-bronz" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5d3a19"/><stop offset=".4" stop-color="#c08a45"/><stop offset="1" stop-color="#553315"/></linearGradient>
  <linearGradient id="rm-gold" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8a6120"/><stop offset=".4" stop-color="#edc965"/><stop offset="1" stop-color="#8a6120"/></linearGradient>
  <linearGradient id="rm-sv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0b0713" stop-opacity=".42"/><stop offset=".2" stop-color="#0b0713" stop-opacity="0"/><stop offset=".84" stop-color="#0b0713" stop-opacity="0"/><stop offset="1" stop-color="#0b0713" stop-opacity=".5"/></linearGradient>
  </defs></svg>`;
const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${inner}</svg>`;
const rect = (x, y, w, h, fill, more = '') => `<path d="M${x} ${y}h${w}v${h}h${-w}Z" fill="${fill}"${more}/>`;

// figurka ze hry jako svatý na stěně: střed x, stojí na y, vysoká h
const BOX = { K: [15, 0, 70, 95], Q: [9, 8, 76, 87], R: [15, 7, 70, 88], B: [10, 13, 80, 82], N: [15, 5, 72, 90], C: [15, 14, 70, 81], P: [15, 28, 70, 67] };
const saint = (t, x, y, h) => { const b = BOX[t], w = (h * b[2]) / b[3]; return pieceSVG(t).replace('<svg class="pc" viewBox="0 0 100 100"', `<svg class="pc" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" viewBox="${b.join(' ')}"`); };

// výklenek: trojlistý oblouk na sloupcích, zlaté pole a postava se svatozáří
function niche(x, y, w, h, t) {
  const cx = x + w / 2, a = w / 2 - 13, r = a / 2, sy = y + a + 16, foot = y + h;
  const arch = `M${cx - a} ${foot}V${sy}A${r} ${r} 0 0 1 ${cx - r} ${sy - r}A${r} ${r} 0 0 1 ${cx + r} ${sy - r}A${r} ${r} 0 0 1 ${cx + a} ${sy}V${foot}Z`;
  const tall = { K: 0.7, Q: 0.62, B: 0.58, N: 0.62, C: 0.58, P: 0.5 }[t] * h, head = foot - 10 - tall * 0.8;
  return rect(x, y, w, h, MAR) + `<path d="M${x + 6} ${y + 6}H${cx - r}Q${x + 14} ${sy - r - 8} ${x + 6} ${sy}ZM${x + w - 6} ${y + 6}H${cx + r}Q${x + w - 14} ${sy - r - 8} ${x + w - 6} ${sy}Z" fill="${RED}"/>`
    + `<path d="${arch}" fill="url(#rm-d)"/>${rect(cx - a, foot - 20, 2 * a, 20, GRN)}<circle cx="${cx}" cy="${head}" r="${tall * 0.27}" fill="#f0d58e" stroke="#8a5f1c" stroke-width="3"/>${saint(t, cx, foot - 10, tall)}`
    + `<path d="${arch}" fill="none" stroke="${INK}" stroke-width="9"/><path d="${arch}" fill="none" stroke="#f3ead4" stroke-width="5"/>`
    + [x, x + w].map((k) => `${rect(k - 6, sy + 8, 12, foot - sy - 8, 'url(#rm-col)')}<path d="M${k - 11} ${sy - 6}H${k + 11}L${k + 6} ${sy + 9}H${k - 6}ZM${k - 10} ${foot}V${foot - 9}H${k + 10}V${foot}Z" fill="${GLD}" stroke="${INK}" stroke-width="1.500"/>`).join('');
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

function sideWall(left) {
  const at = (d) => (left ? L - d : d), who = left ? ['N', 'B', 'C', 'P', 'Q', 'N', 'K', 'B'] : ['Q', 'N', 'P', 'B', 'C', 'P', 'N', 'K'];
  let out = strips(0, L, 0), i = 0;
  for (let b = 0; b * BAY < L; b++) for (let k = 0; k < 2; k++) { const d = b * BAY + COL / 2 + 7 + k * 189; out += niche(left ? at(d) - 182 : at(d), ROWS.niche[0], 182, ROWS.niche[1], who[i++]); }
  for (let d = 0; d < L; d += BAY) out += column(at(d), 0, S);
  return svg(L, S, out + rect(0, 0, L, S, 'url(#rm-sv)'));
}

const VAULT = (() => { // hrotitý oblouk: levá půlka má střed vpravo od osy
  const h = H - S, c = (W * W / 4 + h * h) / W, a1 = Math.acos((W / 2 - c) / c), N = 7;
  return { h, c, N, at: (i) => { const f = Math.PI - (Math.PI - a1) * (i / N); return [-W / 2 + c + c * Math.cos(f), SPRING - c * Math.sin(f)]; } };
})();
const ARCH = `M0 ${H}V${H - S}A${VAULT.c} ${VAULT.c} 0 0 1 ${W / 2} 0A${VAULT.c} ${VAULT.c} 0 0 1 ${W} ${H - S}V${H}Z`;
const ROSE = [W / 2, 384, 196]; // rozeta v zadní stěně: střed a poloměr

function farWall() {
  const y0 = H - S;
  const cherub = (x, y, m) => `<g transform="translate(${x} ${y}) scale(${m} 1)"><g fill="${RED}" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"><path d="M0 -6C-20 -52 -58 -60 -84 -44C-64 -40 -58 -30 -56 -20C-70 -22 -80 -16 -84 -6C-66 -6 -56 2 -50 10C-60 12 -66 18 -68 26C-46 24 -22 22 0 14Z"/><path d="M0 -6C20 -52 58 -60 84 -44C64 -40 58 -30 56 -20C70 -22 80 -16 84 -6C66 -6 56 2 50 10C60 12 66 18 68 26C46 24 22 22 0 14Z"/><path d="M0 8C-26 26 -26 62 0 92C26 62 26 26 0 8Z"/></g><g stroke="#e8b75c" stroke-width="2" fill="none"><path d="M-14 -4C-34 -28 -52 -36 -70 -38M-14 4C-32 -8 -46 -12 -66 -8M14 -4C34 -28 52 -36 70 -38M14 4C32 -8 46 -12 66 -8M0 24V78M-8 34C-10 50 -6 62 0 72M8 34C10 50 6 62 0 72"/></g><circle cy="-2" r="24" fill="#f0d58e" stroke="#8a5f1c" stroke-width="2.500"/><circle cy="-2" r="14" fill="#f0dcc0" stroke="${INK}" stroke-width="2"/><path d="M-13 -5Q-9 -17 0 -16Q9 -17 13 -5Q6 -11 0 -11Q-6 -11 -13 -5Z" fill="#8a5a24"/><circle cx="-5" cy="-1" r="1.700" fill="${INK}"/><circle cx="5" cy="-1" r="1.700" fill="${INK}"/></g>`;
  let out = `<path d="${ARCH}" fill="#c9b893"/><clipPath id="rm-far"><path d="${ARCH}"/></clipPath><g clip-path="url(#rm-far)">`;
  out += `<path d="M0 0H${W}V${y0}H0Z" fill="#2a4a8c"/><g transform="translate(20 6)"><path d="M-20 -6H${W}V${y0}H-20Z" fill="url(#rm-s)"/></g>`;
  out += cherub(170, 470, 1) + cherub(830, 470, 1);
  out += strips(0, W, y0);
  ['Q', 'B', 'K', 'N', 'C'].forEach((t, i) => { out += niche(32 + i * 189, y0 + ROWS.niche[0], 180, ROWS.niche[1], t); });
  out += `<text x="${W / 2}" y="${y0 + 46}" text-anchor="middle" textLength="920" class="r-napis">NON EST IN TOTO SANCTIOR ORBE LOCUS</text>`;
  out += column(3, y0, H) + column(W - 3, y0, H) + '</g>';
  // kamenný prstenec kolem rozety; sklo je samostatný prvek, aby v něm mohlo být světlo
  out += `<circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${INK}" stroke-width="40"/><circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${MAR}" stroke-width="34"/><circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${RED}" stroke-width="16" stroke-dasharray="19.200 14.400"/><circle cx="${ROSE[0]}" cy="${ROSE[1]}" r="${ROSE[2] + 18}" fill="none" stroke="${GRN}" stroke-width="16" stroke-dasharray="8 25.600" stroke-dashoffset="-22.400"/>`;
  out += `<path d="${ARCH}" fill="none" stroke="${MAR}" stroke-width="26"/><path d="${ARCH}" fill="none" stroke="${GLD}" stroke-width="7"/>`;
  return svg(W, H, out);
}

// Podlaha po vzoru Cosmatů: uprostřed řetěz kruhů, po stranách pole s drobnými vzory
function floor() {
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
  return svg(W, L, out + band + rect(0, 0, 26, L, MAR) + rect(W - 26, 0, 26, L, MAR));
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

const flame = (cls = '') => `<svg class="r-fl ${cls}" viewBox="0 0 40 60" aria-hidden="true"><path d="M20 2C9 20 4 30 4 40A16 16 0 0 0 36 40C36 31 30 24 27 14C24 19 23 22 21 25C22 17 22 9 20 2Z" fill="#ee7a18"/><path d="M20 20C13 32 11 37 11 43A9 9 0 0 0 29 43C29 37 25 33 23 28C22 32 21 33 20 35C20.500 30 20.500 25 20 20Z" fill="#ffc34a"/><path d="M20 38C17 43 16 45 16 48A4 4 0 0 0 24 48C24 45 22 42 20 38Z" fill="#fff3c4"/></svg>`;
const candelabrum = () => svg(90, 400, `<path d="M45 96V360" stroke="${INK}" stroke-width="17"/><path d="M45 96V360" stroke="url(#rm-gold)" stroke-width="13"/>${rect(38.5, 96, 13, 266, 'url(#rm-gold)')}
  <path d="M14 100H76L66 114H24Z" fill="url(#rm-gold)" stroke="${INK}" stroke-width="2.500"/>${[150, 226, 302].map((y) => `<ellipse cx="45" cy="${y}" rx="15" ry="10" fill="url(#rm-gold)" stroke="${INK}" stroke-width="2.500"/>`).join('')}<path d="M45 340Q22 366 8 392H24Q36 376 45 374Q54 376 66 392H82Q68 366 45 340Z" fill="url(#rm-gold)" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>
  <path d="M34 34Q45 29 56 34V101H34Z" fill="#efe2c2" stroke="#6b5334" stroke-width="2"/><path d="M37 37V52Q39 57 41 52V40" fill="#fff8e4"/><path d="M45 33V25" stroke="#2a1608" stroke-width="2.500"/>`) + '<i class="r-kruh"></i>' + flame();

// bronzová pánev na trojnožce, v ní vyhaslé uhlí
const brazier = () => svg(220, 210, `<ellipse cx="110" cy="200" rx="100" ry="10" fill="#0a0508" opacity=".45"/><g fill="url(#rm-bronz)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M42 84Q50 140 26 190Q22 200 30 201H50Q56 199 52 191Q64 150 66 96ZM178 84Q170 140 194 190Q198 200 190 201H170Q164 199 168 191Q156 150 154 96Z"/><path d="M99 110Q102 160 96 192Q94 203 102 204H118Q126 203 124 192Q118 160 121 110Z"/><path d="M58 150Q110 166 162 150V158Q110 174 58 158Z"/></g>
  <path d="M14 58Q22 124 110 127Q198 124 206 58Z" fill="url(#rm-bronz)" stroke="${INK}" stroke-width="3"/><path d="M34 86Q110 118 186 86" fill="none" stroke="#e8bd78" stroke-width="3" opacity=".6"/><g fill="#e3b663" stroke="${INK}" stroke-width="1.500">${[52, 81, 110, 139, 168].map((x, i) => `<circle cx="${x}" cy="${[99, 107, 110, 107, 99][i]}" r="5"/>`).join('')}</g>
  <ellipse cx="110" cy="58" rx="97" ry="21" fill="#d39c50" stroke="${INK}" stroke-width="3"/><ellipse cx="110" cy="59" rx="85" ry="16" fill="#140c0c"/>
  <g class="r-uhli" stroke="#0c0707" stroke-width="1.500"><path d="M40 60L48 50L62 51L66 61L56 67L44 66Z"/><path d="M62 58L72 46L88 48L92 58L80 66L66 65Z"/><path d="M88 60L96 45L114 44L122 56L112 67L94 67Z"/><path d="M118 59L128 47L144 48L148 60L136 67L122 66Z"/><path d="M144 60L154 51L168 53L176 61L164 67L150 66Z"/><path d="M78 66L88 59L102 61L104 70L92 73L80 71Z"/><path d="M112 68L122 60L136 62L138 70L126 73Z"/></g>`)
  + `<i class="r-kruh"></i><div class="r-ohen">${['a', 'b', 'c', 'd', 'e'].map((c) => flame('f' + c)).join('')}</div>`;

// ---------- stavba ----------
const plane = (w, h, o, ex, ey, inner, cls = '') => {
  const n = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]];
  const m = [...ex, 0, ...ey, 0, ...n, 0, ...o, 1].map((v) => +v.toFixed(5)).join(',');
  return `<div class="r-p ${cls}" style="width:${w}px;height:${h}px;transform:matrix3d(${m})">${inner}</div>`;
};
const X = [1, 0, 0], Y = [0, 1, 0], IN = [0, 0, -1], OUT = [0, 0, 1];
// prvek otočený k hráči: stojí na podlaze v (x, z)
const stand = (w, h, x, z, inner, cls, lift = 0) => plane(w, h, [x - w / 2, FLOOR - h - lift, z], X, Y, inner, cls);

function build() {
  const out = [
    plane(W, H, [-W / 2, FLOOR - H, FAR], X, Y, farWall() + '<i class="r-rose"></i>', 'r-far'),
    plane(L, S, [-W / 2, SPRING, NEAR], IN, Y, sideWall(true)),
    plane(L, S, [W / 2, SPRING, FAR], OUT, Y, sideWall(false)),
    plane(W, L, [-W / 2, FLOOR, FAR], X, OUT, floor() + '<i class="r-odraz"></i>', 'r-floor'),
  ];
  for (let i = 0; i < VAULT.N; i++) {
    const [x0, y0] = VAULT.at(i), [x1, y1] = VAULT.at(i + 1), h = Math.hypot(x0 - x1, y0 - y1), ey = [(x0 - x1) / h, (y0 - y1) / h, 0];
    out.push(plane(L, h + 1.5, [x1, y1, NEAR], IN, ey, sky(L, h + 1.5, true, i)), plane(L, h + 1.5, [-x1, y1, FAR], OUT, [-ey[0], ey[1], 0], sky(L, h + 1.5, false, i)));
  }
  // stupeň a oltář u zadní stěny
  const step = rect(0, 0, 600, 190, MAR) + `<g transform="translate(14 0)">${rect(0, 0, 572, 176, 'url(#rm-q)')}</g>`;
  out.push(plane(600, 190, [-300, FLOOR - 34, FAR], X, OUT, svg(600, 190, step)), plane(600, 34, [-300, FLOOR - 34, FAR + 190], X, Y, svg(600, 34, rect(0, 0, 600, 34, '#efe6d2') + `<g transform="translate(0 8)">${rect(8, 0, 584, 20, 'url(#rm-t)')}</g>`)));
  out.push(plane(392, 104, [-196, FLOOR - 34 - 176, FAR], X, OUT, svg(392, 104, rect(0, 0, 392, 104, '#f1e8d6') + `<path d="M0 88H392" stroke="${RED}" stroke-width="6"/>`)), stand(400, 176, 0, FAR + 104, altar(), '', 34));
  // tři páry svícnů podél stěn a pánev uprostřed
  for (const z of [-600, -330, -40]) for (const x of [-415, 415]) out.push(stand(90, 400, x, z, candelabrum(), 'r-svice'));
  out.push(stand(220, 210, 0, -170, brazier(), 'r-panev'));
  return out.join('');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function enter({ quest, calmMotion, door }) {
  await sheet('room');
  const dlg = document.createElement('dialog'), calm = calmMotion();
  dlg.className = 'room';
  dlg.setAttribute('aria-label', 'Místnost');
  dlg.innerHTML = `${DEFS}<div class="r-stage" tabindex="-1" autofocus><div class="r-world">${build()}</div></div><i class="r-paprsek"></i><i class="r-noc"></i><i class="r-teplo"></i><i class="r-zare"></i>
    <div class="r-lucerna" hidden></div><button type="button" class="btn small r-zpet">Zpět</button><div class="r-ruka"></div>`;
  document.body.appendChild(dlg);
  const world = dlg.querySelector('.r-world'), hand = dlg.querySelector('.r-ruka'), lamp = dlg.querySelector('.r-lucerna'), stage = dlg.querySelector('.r-stage');

  // ---------- pohled ----------
  // Zadní stěna má na výšku i na šířku vždycky stejné místo v okně; zbytek místnosti se rozkládá kolem ní
  const fit = () => { const s = Math.min(innerHeight / 900, innerWidth / 560); dlg.style.setProperty('--s', s.toFixed(4)); };
  fit();
  const cur = { x: 0, y: 0, lx: innerWidth / 2, ly: innerHeight * 0.62 }, to = { ...cur };
  let raf = 0, last = 0, lit = false; // lit: hráč drží lucernu
  // Světlo lucerny; proměnné mají jen vrstvy, které je potřebují, jinak by se při každém pohybu přepočítával styl celé místnosti
  const beams = dlg.querySelectorAll('.r-noc, .r-zare');
  const shine = () => {
    for (const e of beams) { e.style.setProperty('--lx', cur.lx.toFixed(1) + 'px'); e.style.setProperty('--ly', cur.ly.toFixed(1) + 'px'); }
    lamp.style.transform = `translate(${cur.lx.toFixed(1)}px, ${cur.ly.toFixed(1)}px)`;
  };
  const draw = (t) => {
    const k = calm ? 1 : 1 - Math.exp(-Math.min(60, t - (last || t - 16)) / 170);
    last = t;
    let far = 0;
    for (const n of Object.keys(cur)) { const d = to[n] - cur[n]; cur[n] += d * (n[0] === 'l' ? Math.min(1, k * 1.9) : k); far = Math.max(far, Math.abs(d) * (n[0] === 'l' ? 0.02 : 1)); }
    world.style.transform = `translateZ(${F}px) rotateX(${(-cur.y * 3).toFixed(3)}deg) rotateY(${(cur.x * 5.5).toFixed(3)}deg) translate3d(${(-cur.x * 42).toFixed(2)}px, ${(-cur.y * 16).toFixed(2)}px, ${-F}px)`;
    if (lit) shine();
    raf = far > 0.002 ? requestAnimationFrame(draw) : (last = 0);
  };
  const aim = (x, y) => {
    to.x = calm ? 0 : (x / innerWidth) * 2 - 1; to.y = calm ? 0 : (y / innerHeight) * 2 - 1;
    to.lx = x; to.ly = y;
    if (!raf) raf = requestAnimationFrame(draw);
  };
  dlg.addEventListener('pointermove', (e) => aim(e.clientX, e.clientY));
  dlg.addEventListener('pointerdown', (e) => aim(e.clientX, e.clientY));
  draw(performance.now());

  // ---------- co má hráč v ruce ----------
  const look = () => {
    dlg.classList.toggle('hori', quest.has('ohen'));
    if (lit && !quest.has('lucerna')) lit = false;
    dlg.classList.toggle('svetlo', lit);
    lamp.hidden = !lit;
    if (lit) shine();
    if (lit && !lamp.firstChild) lamp.innerHTML = quest.art('lucerna');
    hand.innerHTML = quest.inHand().map((id) => (id === 'klice' ? `<span data-t="${id}">${quest.art(id)}</span>` : `<button type="button" data-t="${id}" aria-label="${id === 'uhlik' ? 'Žhavý uhlík' : 'Lucerna'}"${id === 'lucerna' ? ` aria-pressed="${lit}"` : ''}>${quest.art(id)}</button>`)).join('');
  };
  let burning = false;
  // Uhlík přeletí do pánve, vzplane oheň a od něj postupně chytnou svíce
  async function ignite() {
    if (burning || quest.has('ohen') || !quest.has('uhlik')) return;
    burning = true;
    const e = hand.querySelector('[data-t="uhlik"]'), pan = dlg.querySelector('.r-panev').getBoundingClientRect(), a = e.getBoundingClientRect();
    e.style.visibility = 'hidden';
    if (!calm) {
      const fly = document.createElement('div');
      fly.className = 'r-leti';
      fly.innerHTML = quest.art('uhlik');
      fly.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px`;
      dlg.appendChild(fly);
      const dx = pan.left + pan.width / 2 - a.left - a.width / 2, dy = pan.top + pan.height * 0.2 - a.top - a.height / 2;
      try { await fly.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 90}px) scale(1.1)`, offset: 0.55 }, { transform: `translate(${dx}px, ${dy}px) scale(.45)` }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' }).finished; } catch (x) { /* bez animace oheň vzplane rovnou */ }
      fly.remove();
    }
    sfx.ignis(0);
    dlg.classList.add('vzplane');
    quest.set('ohen');
    await wait(1600);
    dlg.classList.remove('vzplane');
    burning = false;
  }
  tap(hand, (e) => {
    const b = e.target.closest('button[data-t]');
    if (!b) return;
    if (b.dataset.t === 'uhlik') { ignite(); return; }
    lit = !lit;
    look();
  });
  tap(dlg.querySelector('.r-panev'), () => { if (quest.has('uhlik') && !quest.has('ohen')) ignite(); else if (!quest.has('ohen')) sfx.press(0.6); });

  // ---------- příchod a odchod ----------
  let open = true, leave;
  const left = new Promise((r) => { leave = r; });
  const go = () => {
    if (!open) return;
    open = false;
    if (history.state && history.state.mistnost) history.back(); // tlačítko Zpět v prohlížeči a Esc dělají totéž
    leave();
  };
  const off = quest.onChange(() => { look(); if (!quest.has('dvere')) go(); });
  look();
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); go(); });
  dlg.addEventListener('close', go);
  tap(dlg.querySelector('.r-zpet'), go);
  addEventListener('resize', fit);
  addEventListener('popstate', go);
  history.pushState({ mistnost: 1 }, '');
  unlock();
  echo(true);
  sfx.steps(4, 0.42);
  dlg.showModal();
  const r = door && door.getBoundingClientRect(), hole = r && r.width ? `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round ${r.width / 2}px ${r.width / 2}px 0 0)` : 'inset(50%)';
  const walk = (back) => { // průchod dveřmi: otvor se roztáhne přes celé okno
    const f = calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ clipPath: hole, opacity: 0.2 }, { clipPath: hole, opacity: 1, offset: 0.25 }, { clipPath: 'inset(0px round 0px)', opacity: 1 }];
    const s = calm ? null : stage.animate([{ transform: 'scale(calc(var(--s) * .72))' }, { transform: 'scale(var(--s))' }], { duration: 1500, easing: 'cubic-bezier(.3, 0, .2, 1)', direction: back ? 'reverse' : 'normal' });
    const a = dlg.animate(f, { duration: calm ? 250 : back ? 700 : 1300, easing: 'cubic-bezier(.5, 0, .2, 1)', direction: back ? 'reverse' : 'normal', fill: 'both' });
    return a.finished.then(() => { a.cancel(); if (s && back) s.cancel(); }).catch(() => {});
  };
  await walk(false);
  await left;
  off();
  sfx.steps(2, 0.4);
  await walk(true);
  cancelAnimationFrame(raf);
  removeEventListener('resize', fit);
  removeEventListener('popstate', go);
  dlg.close();
  dlg.remove();
  echo(false);
}
