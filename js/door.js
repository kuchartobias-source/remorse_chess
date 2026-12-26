// Schizma – dvoje dveře místo oken vedle desky v partii na jednom zařízení: pravé na zlatý klíč, levé na stříbrný.
// Bez klíčů se jen pohne klika a dveře drnčí o závoru; nikde nic nestojí. S klíči se odemknou a zůstanou pootevřené
// navždy, klíč trčí v zámku. Klepnutí na pootevřené dveře vede do místnosti za nimi (js/room.js).
import { METAL, flyingKey, lockTassel } from './items.js?v=70';
import { sheet } from './puzzle.js?v=70';
import { sfx, unlock, tap } from './sound.js?v=70';

// ---------- dveře v prostoru ----------
// Počítají se jako těleso: x doprava, y dolů, z od zdi k hráči. Kreslí se pravé, levé jsou jejich zrcadlový obraz.
// Hráč stojí uprostřed u desky, takže je vidí zešikma. Otvor sahá od 13 do 91, práh je na 236, panty na vnější straně;
// křídlo se otvírá k hráči.
const D = 520, EYE = [-150, 100], BACK = -10, DEEP = -34, THICK = 7, WIDE = 78, SILL = 236;
const see = (x, y, z) => { const k = D / (D - z); return [EYE[0] + (x - EYE[0]) * k, EYE[1] + (y - EYE[1]) * k]; };
const line = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
const facing = (pts) => pts.reduce((s, [x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; return s + x * b - a * y; }, 0) > 0;
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// výška oblouku ve vzdálenosti d od ostění (hrotitý jako u oken)
const rise = (d) => { const t = Math.sqrt(Math.max(0, Math.min(d, WIDE - d)) / (WIDE / 2)); return (1 - t) ** 2 * 86 + 2 * t * (1 - t) * 25 + t * t * 15; };
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const bow = steps(0, 1, 26).map((t) => (WIDE / 2) * (1 - Math.cos(Math.PI * t))); // hustší u ostění, kde je oblouk strmý

// křivky z cest rozložené na body, aby se daly promítnout
const bezier = (P, t) => { let p = P; while (p.length > 1) p = p.slice(1).map((q, i) => [p[i][0] + (q[0] - p[i][0]) * t, p[i][1] + (q[1] - p[i][1]) * t]); return p[0]; };
function flat(d) {
  const out = [];
  let x = 0, y = 0, cur;
  for (const [, c, a] of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) {
    const n = (a.match(/-?[\d.]+/g) || []).map(Number), step = c === 'Q' ? 4 : 6;
    if (c === 'M') out.push((cur = [[(x = n[0]), (y = n[1])]]));
    else if (c === 'L') for (let i = 0; i < n.length; i += 2) cur.push([(x = n[i]), (y = n[i + 1])]);
    else if (c === 'H') cur.push([(x = n[0]), y]);
    else if (c === 'V') cur.push([x, (y = n[0])]);
    else if (c !== 'Z') for (let i = 0; i < n.length; i += step) {
      const P = [[x, y]];
      for (let j = 0; j < step; j += 2) P.push([n[i + j], n[i + j + 1]]);
      for (let s = 1; s <= 6; s++) cur.push(bezier(P, s / 6));
      [x, y] = P[P.length - 1];
    }
  }
  return out;
}
const ring = (x, y, r, n = 12) => [steps(0, 2 * Math.PI, n).slice(1).map((a) => [x + r * Math.cos(a), y + r * Math.sin(a)])];

// ---------- křídlo ----------
// Souřadnice na křídle: u od pantů k volné hraně, y dolů, w kolmo ven z líce. Každý díl: body, výška nad lícem, barvy.
const leaf = [[0, SILL - 2], ...bow.map((u) => [u, rise(u)]), [WIDE, SILL - 2]];
const WOOD = ['#6a4226', '#764a2a', '#6d4428', '#7b4e2d', '#6f4628'];
const IRON = '#2a2523', PIN = '#8a7e74';
const strap = (y) => `M0 ${y - 3.5}H45Q50 ${y - 9} 55 ${y - 6}Q51 ${y - 3} 53 ${y}Q51 ${y + 3} 55 ${y + 6}Q50 ${y + 9} 45 ${y + 3.5}H0Z`;
const boards = () => {
  const out = [], put = (d, w, o) => { for (const p of typeof d === 'string' ? flat(d) : d) out.push({ p, w, ...o }); };
  WOOD.forEach((fill, i) => { const a = (WIDE / 5) * i, b = a + WIDE / 5; put([[[a, SILL - 2], ...steps(a, b, 7).map((u) => [u, rise(u)]), [b, SILL - 2]]], 0, { fill }); });
  put('M7 60C9 90 5 120 8 160M11 170C9 190 12 210 10 234M23 45C21 70 26 100 23 130M27 140C25 165 28 200 25 234M39 24C37 60 41 90 38 124M42 150C40 180 43 205 40 234M55 45C57 70 53 90 55 112M53 170C55 190 52 215 55 234M70 66C68 80 72 100 70 116M71 190C69 205 72 220 70 234', 0, { stroke: '#3a2111', sw: 0.9, op: 0.75, open: true });
  put([...ring(38, 172, 2.4, 9), ...ring(8, 131, 2, 9)], 0, { fill: '#3a2111', op: 0.7 });
  for (let i = 1; i < 5; i++) { const u = (WIDE / 5) * i; put([[[u, SILL - 2], [u, rise(u)]]], 0, { stroke: '#1f1109', sw: 1.8, open: true }); put([[[u - 1.3, SILL - 2], [u - 1.3, rise(u - 1.3) + 1]]], 0, { stroke: '#a3713f', sw: 0.8, op: 0.55, open: true }); }
  for (const y of [84, 206]) {
    put(strap(y + 1.8), 0, { fill: '#0c0604', op: 0.45 }); // stín kování na dřevě
    put(strap(y), 1.4, { fill: IRON, stroke: '#0f0b0a', sw: 1 });
    put(`M1 ${y - 2}H44`, 1.4, { stroke: '#7a6f66', sw: 0.9, open: true });
    for (const u of [7, 19, 31, 42]) put(ring(u, y, 1.8, 9), 2.2, { fill: PIN, stroke: '#0f0b0a', sw: 0.6 });
  }
  return out;
};
const PLATE = 'M57 124Q64.5 118 72 124V170Q64.5 176 57 170Z', HOLE = 'M63 152Q64.5 149 66 152Q67.2 155 66 156.5L67.5 163.5H61.5L63 156.5Q61.8 155 63 152Z';
const LEVER = 'M64.5 131.5L46 133.5Q40 134 38.5 138.5Q37.5 142.5 41 143Q44 143 43.5 139.8Q45.5 139.5 47 139.3L64.5 139Z';
const [PU, PV, KV] = [64.5, 135.2, 156]; // osa kliky a klíčová dírka
const spin = (pts, u, v, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [u + (x - u) * c - (y - v) * s, v + (x - u) * s + (y - v) * c]); };
const LOCK = { plate: flat(PLATE)[0], hole: flat(HOLE)[0], lever: flat(LEVER)[0], shine: flat('M63 133.6L46.5 135.4')[0] };
let wood = null;

// Co je právě vidět: open = pootevření ve stupních, lever = stisk kliky, turn = pootočení klíče (null: v zámku není)
export function leafSVG({ open = 0, lever = 0, turn = null, metal = METAL.gold, light = '#8f97ad' } = {}) {
  wood = wood || boards();
  const a = (open * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), far = Math.min(1, s * 1.35);
  const L = (u, v, w) => see(91 - u * c + w * s, v, BACK + u * s + w * c);
  const P = (pts, w) => pts.map(([u, v]) => L(u, v, w));
  const el = (d, { fill = 'none', stroke, sw = 1, op = 1, rule }) => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}${rule ? ' fill-rule="evenodd"' : ''}/>`;
  let out = '';
  // tloušťka: volná hrana a oblouk nad ní; svítí na ni světlo z místnosti
  if (open > 0.5) {
    const edge = [[WIDE, SILL - 2], ...[...bow].reverse().map((u) => [u, rise(u)])];
    let n = 1;
    while (n + 1 < edge.length && facing([L(...edge[n], 0), L(...edge[n], -THICK), L(...edge[n + 1], -THICK), L(...edge[n + 1], 0)])) n++;
    const rim = (from, to, k) => el(line([...edge.slice(from, to + 1).map((e) => L(...e, 0)), ...edge.slice(from, to + 1).reverse().map((e) => L(...e, -THICK))]) + 'Z', { fill: mix('#8a5c36', light, k), stroke: '#24140a', sw: 0.8 });
    out += rim(1, n, 0.24) + rim(0, 1, 0.42);
    const lock = (y0, y1, w0, w1) => line([L(WIDE, y0, w0), L(WIDE, y0, w1), L(WIDE, y1, w1), L(WIDE, y1, w0)]) + 'Z';
    out += el(lock(126, 170, -1.4, -5.6), { fill: mix(metal.base, light, 0.35), stroke: metal.line, sw: 0.8 }) + el(lock(139, 146, -2.3, -4.7), { fill: metal.line }) + el(lock(151, 161, -2.3, -4.7), { fill: metal.line });
  }
  for (const { p, w, fill, stroke, sw, op, open: thin } of wood) out += el(line(P(p, w)) + (thin ? '' : 'Z'), { fill, stroke, sw, op });
  for (const y of [84, 206]) out += el(line([L(-1.6, y - 7, 1.4), L(1.6, y - 7, 1.4), L(1.6, y + 7, 1.4), L(-1.6, y + 7, 1.4)]) + 'Z', { fill: '#463d38', stroke: '#0f0b0a', sw: 0.9 });
  const face = line(P(leaf, 0)) + 'Z';
  if (open > 0.5) out += el(face, { fill: '#0b0508', op: 0.5 * far }); // odvrácené líce je ve stínu
  out += el(face, { stroke: '#160c06', sw: 1.8 });
  // zámek a klika
  const M = { fill: metal.base, stroke: metal.line, sw: 1.1 };
  out += el(line(P(LOCK.plate.map(([u, v]) => [u + 0.6, v + 1.6]), 0)) + 'Z', { fill: '#0c0604', op: 0.45 }) + el(line(P(LOCK.plate, 1.2)) + 'Z', M) + el(line(P([[59, 125.5], [64.5, 122.4], [70, 125.5]], 1.2)), { stroke: metal.lit, sw: 1.1 });
  out += el(line(P(LOCK.hole, 1.3)) + 'Z', { fill: '#170b05' });
  const neck = [[-3, 1.6], [-3, 6.6], [3, 6.6], [3, 1.6]].map(([q, w]) => L(PU, PV + q, w));
  out += el(line(P(ring(PU, PV, 5.6, 16)[0], 1.6)) + 'Z', { ...M, fill: metal.dim }) + el(line(neck) + 'Z', M) + el(line(P(ring(PU, PV, 4.4, 14)[0], 6.6)) + 'Z', M);
  out += el(line(P(spin(LOCK.lever, PU, PV, lever), 7)) + 'Z', { ...M, sw: 1.2 }) + el(line(P(spin(LOCK.shine, PU, PV, lever), 7.4)), { stroke: metal.lit, sw: 1.3 }) + el(line(P(ring(PU, PV, 1.9, 8)[0], 7.6)) + 'Z', { fill: metal.lit });
  // klíč trčí kolmo ze zámku; oko je plochý kroužek kolem osy dříku
  if (turn !== null) {
    const t = (turn * Math.PI) / 180, bowAt = (p, q) => L(PU + q * Math.sin(t), KV + q * Math.cos(t), 25 + p), oval = (r, k = 0) => steps(0, 2 * Math.PI, 28).map((f) => { const m = r + k * Math.cos(4 * f); return bowAt(m * Math.cos(f), m * Math.sin(f)); });
    const rod = [[-1.9, 1.4], [-1.9, 16], [1.9, 16], [1.9, 1.4]].map(([q, w]) => L(PU + q * Math.sin(t), KV + q * Math.cos(t), w));
    out += el(line(rod) + 'Z', M) + el(line(oval(10)) + 'Z' + line(oval(4.6, 1.7).reverse()) + 'Z', { ...M, rule: true });
    for (const [p, q] of [[10.6, 0], [0, 10.6], [0, -10.6]]) { const [x, y] = bowAt(p, q); out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2" fill="${metal.lit}" stroke="${metal.line}" stroke-width=".8"/>`; }
    const [x, y] = bowAt(0, 8 * Math.sign(Math.cos(t) || 1));
    out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(.36)">${lockTassel()}</g>`;
  }
  return out;
}

// ---------- portál ----------
const HOLE_PATH = 'M13 236V86Q13 25 52 15Q91 25 91 86V236Z';
const stones = () => {
  let d = '';
  for (let i = 1; i < 6; i++) d += `M1 ${86 + i * 25}H13M91 ${86 + i * 25}H103`; // ostění
  for (const [a, b, c, e] of [[1.5, 72, 13.5, 76], [6, 47, 17, 55], [17, 25, 26, 36], [33, 9, 38, 21]]) d += `M${a} ${b}L${c} ${e}M${104 - a} ${b}L${104 - c} ${e}`; // klenáky
  return d;
};
const FRAME = `<path d="M1 236V86Q1 12 52 1Q103 12 103 86V236H91V86Q91 25 52 15Q13 25 13 86V236Z" fill="#40352e" stroke="#7a6857" stroke-width="1.400" fill-rule="evenodd"/>
  <path d="${stones()}" stroke="#231b16" stroke-width="1.300"/><path d="M13 236V86Q13 25 52 15Q91 25 91 86V236" fill="none" stroke="#1a1210" stroke-width="2"/><path d="M3 236V87Q3 14 52 3.200" fill="none" stroke="#9a8671" stroke-width="1" opacity=".6"/>
  <path d="M46.500 14L48 2H56L57.500 14L52 17Z" fill="#554840" stroke="#7a6857" stroke-width="1"/><path d="M52 4.500V12M49.500 7H54.500" stroke="#b39a7b" stroke-width="1.300"/>`;
// vnitřní stěny otvoru od líce zdi k hloubce z: vidět jsou jen ty, které se natáčejí k hráči
function reveal(from, to, light, k) {
  const edge = [[91, SILL], ...[...bow].map((u) => [91 - u, rise(u)]), [13, SILL]];
  let out = '';
  for (let i = 0; i + 1 < edge.length; i++) {
    const [a, b] = [edge[i], edge[i + 1]], q = [see(...a, from), see(...a, to), see(...b, to), see(...b, from)];
    if (facing(q)) out += `<path d="${line(q)}Z" fill="${mix(i ? '#2b221d' : '#584a40', light, k)}" ${i % 3 ? '' : ' stroke="#1a1210" stroke-width=".7"'}/>`;
  }
  return out + `<path d="${line([see(13, SILL, from), see(91, SILL, from), see(91, SILL, to), see(13, SILL, to)])}Z" fill="${mix('#4a3f37', light, k * 1.4)}"/>`;
}

// ---------- co je vidět škvírou ----------
// tma s kuželem světla na pánvi / zlatý oheň; krypta v měsíčním světle / doutnající kadidelnice
const LIGHT = { tma: '#6d7488', ohen: '#ffcf6b', noc: '#93a7dd', dym: '#ff9d50' };
const SCENE = {
  tma: () => '<path d="M0 0H104V240H0Z" fill="#050308"/><path d="M29 14H35L49 199H15Z" fill="url(#dv-kuz)"/><ellipse cx="32" cy="199" rx="19" ry="5" fill="#dfe4f6" opacity=".34"/><path d="M23 184Q24 194 32 194Q40 194 41 184ZM26 193L23 202M38 193L41 202M32 194V203" fill="#7d5a2c" stroke="#1a0f08" stroke-width="1.400"/><ellipse cx="32" cy="184" rx="9" ry="2" fill="#c4924c"/>',
  ohen: () => '<path d="M0 0H104V176H0Z" fill="#9a6a24"/><path d="M0 176H104V240H0Z" fill="#c08a35"/><path d="M4 176V70Q18 40 32 70V176M32 176V70Q46 40 60 70V176" fill="none" stroke="#6b4312" stroke-width="2.500"/><circle cx="32" cy="168" r="60" fill="url(#dv-zar)"/><path d="M23 184Q24 194 32 194Q40 194 41 184ZM26 193L23 202M38 193L41 202M32 194V203" fill="#7d5a2c" stroke="#2a1406" stroke-width="1.400"/><path d="M32 150C24 164 22 172 24 184H40C42 172 38 164 32 150Z" fill="#ffe08a"/><path d="M32 164C28 172 27 178 28 184H36C37 178 36 172 32 164Z" fill="#fffbe6"/>',
  noc: () => '<path d="M0 0H104V176H0Z" fill="#1b2136"/><path d="M0 176H104V240H0Z" fill="#262d47"/><path d="M4 176V96Q18 74 32 96V176M32 176V96Q46 74 60 96V176" fill="#121627" stroke="#39425f" stroke-width="2"/><path d="M60 20L74 28L36 206L10 206Z" fill="url(#dv-kuz)" opacity=".7"/><path d="M8 20L31 88L54 20M31 88L22 126M31 88L40 126" fill="none" stroke="#aab2c4" stroke-width="1"/><path d="M22 126L31 104L40 126ZM21 127Q22 141 31 141Q40 141 41 127ZM27 141H35V144H27Z" fill="#dfe4ee" stroke="#23242c" stroke-width="1.200" stroke-linejoin="round"/>',
  dym: () => '<path d="M0 0H104V176H0Z" fill="#4a2a26"/><path d="M0 176H104V240H0Z" fill="#5d352a"/><path d="M4 176V96Q18 74 32 96V176M32 176V96Q46 74 60 96V176" fill="#2c1716" stroke="#7d4c36" stroke-width="2"/><circle cx="31" cy="126" r="52" fill="url(#dv-zar)" opacity=".85"/><path d="M30 102C22 90 38 82 30 68C24 56 40 48 33 32" fill="none" stroke="#e9ddd0" stroke-width="5" opacity=".35" stroke-linecap="round"/><path d="M8 20L31 88L54 20M31 88L22 126M31 88L40 126" fill="none" stroke="#c7b9ae" stroke-width="1"/><path d="M22 126L31 104L40 126ZM21 127Q22 141 31 141Q40 141 41 127ZM27 141H35V144H27Z" fill="#e3ddd4" stroke="#2a1a18" stroke-width="1.200" stroke-linejoin="round"/><path d="M27 121H35M26 132H36" stroke="#ff8a2a" stroke-width="2.400"/>',
};
const DEFS = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><clipPath id="dv-otvor"><path d="${HOLE_PATH}"/></clipPath>
  <linearGradient id="dv-kuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1ff" stop-opacity=".62"/><stop offset="1" stop-color="#cfd8ff" stop-opacity=".16"/></linearGradient>
  <radialGradient id="dv-zar"><stop offset="0" stop-color="#fff0b8" stop-opacity=".95"/><stop offset=".4" stop-color="#ffb84a" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a30" stop-opacity="0"/></radialGradient></defs></svg>`;

// celé dveře; pootevřené křídlo je před portálem, zavřené za ním
export function doorSVG({ view = 'tma', metal = METAL.gold, open = 0, ...rest }) {
  const light = LIGHT[view], out = open > 7, body = leafSVG({ open, metal, light, ...rest }), wide = Math.min(1, open / 40), gap = see(91 - WIDE * Math.cos((open * Math.PI) / 180), SILL, 0)[0];
  const beam = open > 2 ? `<path d="${line([[13, SILL], [Math.max(14, Math.min(60, gap - 4)), SILL], see(Math.max(20, 91 - WIDE * Math.cos((open * Math.PI) / 180) + 4), SILL, 24), see(8, SILL, 24)])}Z" fill="${light}" opacity="${(0.55 * wide).toFixed(2)}"/>` : '';
  const slab = `<path d="${line([see(6, SILL, 0), see(98, SILL, 0), see(98, SILL, 24), see(6, SILL, 24)])}Z" fill="#4d423a" stroke="#1a1210" stroke-width="1"/>${beam}<path d="${line([see(6, SILL, 24), see(98, SILL, 24), see(98, SILL + 8, 24), see(6, SILL + 8, 24)])}Z" fill="#2d2520" stroke="#1a1210" stroke-width="1"/>`;
  return `<g clip-path="url(#dv-otvor)">${open > 0.5 ? SCENE[view]() + reveal(BACK, DEEP, light, 0.42 * wide) : ''}${out ? '' : body}${reveal(0, BACK, light, open > 0.5 ? 0.2 * wide : 0)}${open > 0.5 ? '' : `<path d="${HOLE_PATH}" fill="none" stroke="#000" stroke-width="7" opacity=".3"/>`}</g>${FRAME}${slab}${out ? body : ''}`;
}
export { DEFS as DOOR_DEFS };

// ---------- chování ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const smooth = (t) => t * t * (3 - 2 * t);
// průběh po úsečkách: [[čas v ms, hodnota], …]
const along = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + (v - u) * smooth((t - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };
const AJAR = 40, WIDER = 50, WIDE_OPEN = 82;
const SIDES = [
  { id: 'door-l', cls: 'leve', open: 'leve', use: 'dym', metal: METAL.silver, views: ['noc', 'dym'], axis: '27.4% 68.4%', turn: 45 },
  { id: 'door', cls: 'prave', open: 'dvere', use: 'ohen', metal: METAL.gold, views: ['tma', 'ohen'], axis: '72.6% 68.4%', turn: -45 },
];

export async function setupDoors({ quest, calmMotion }) {
  await sheet('puzzle');
  if (history.state && history.state.mistnost) history.replaceState(null, ''); // stránka se načetla znovu, když byla místnost otevřená
  const box = document.createElement('div');
  box.className = 'doors';
  box.innerHTML = DEFS;
  document.querySelector('footer.foot').before(box);
  for (const s of SIDES) box.appendChild(oneDoor(s, { quest, calmMotion }));
}

function oneDoor(side, { quest, calmMotion }) {
  const door = document.createElement('button');
  door.type = 'button';
  door.id = side.id;
  door.className = 'door ' + side.cls;
  door.setAttribute('aria-label', 'Dveře');
  door.innerHTML = '<svg viewBox="0 0 104 236" aria-hidden="true"><g class="dv-vse"></g><circle class="dv-zamek" r="10" fill="none"/></svg>';
  const all = door.querySelector('.dv-vse'), lock = door.querySelector('.dv-zamek'), [lx, ly] = see(91 - PU, KV, BACK);
  lock.setAttribute('cx', lx.toFixed(1)); lock.setAttribute('cy', ly.toFixed(1));
  const has = () => quest.has(side.open), now = { open: has() ? AJAR : 0, lever: 0, turn: has() ? 0 : null };
  const paint = () => { all.innerHTML = doorSVG({ view: side.views[quest.has(side.use) ? 1 : 0], metal: side.metal, ...now }); };
  let busy = false, raf = 0, goal = now.open;

  // Pohyb křídla k cíli (najetí myší pootevřené dveře otevře o kousek víc)
  const glide = (t0) => {
    let last = t0;
    const f = (t) => {
      now.open += (goal - now.open) * (1 - Math.exp(-(t - last) / 110));
      last = t;
      if (Math.abs(goal - now.open) < 0.15) now.open = goal;
      paint();
      raf = now.open === goal || busy ? 0 : requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  };
  const lean = (more) => {
    if (!has() || busy) return;
    goal = more ? WIDER : AJAR;
    if (calmMotion()) { now.open = goal; paint(); } else if (!raf && now.open !== goal) glide(performance.now());
  };
  // Děj o více průbězích najednou: { open: [[ms, hodnota], …], … }
  const play = (tracks) => new Promise((done) => {
    const t0 = performance.now(), end = Math.max(...Object.values(tracks).map((p) => p[p.length - 1][0]));
    const f = (t) => {
      const at = Math.max(0, Math.min(end, t - t0));
      for (const [k, p] of Object.entries(tracks)) now[k] = along(p, at);
      paint();
      if (at < end) requestAnimationFrame(f); else done();
    };
    requestAnimationFrame(f);
  });

  const warm = () => door.classList.toggle('teplo', has() && quest.has(side.use)); // záře kolem dveří do rozsvícené místnosti
  const look = () => {
    goal = now.open = has() ? (door.matches(':hover, :focus-visible') ? WIDER : AJAR) : 0;
    now.turn = has() ? 0 : null;
    now.lever = 0;
    door.classList.toggle('ajar', has());
    warm();
    paint();
    if (has()) fetchRoom().catch(() => {});
  };
  const fetchRoom = () => import('./room.js?v=70').then((m) => m.load(side.open).then(() => m)); // místnost se stáhne, jakmile do ní hráč může

  // Zamčeno: klika se zmáčkne a dveře třikrát narazí na závoru (stejné časy má sfx.rattle)
  async function locked() {
    busy = true;
    sfx.rattle();
    door.classList.add('lomcuje');
    if (calmMotion()) { now.lever = -32; paint(); await wait(780); now.lever = 0; paint(); } // bez pohybu: klika zůstane chvíli stisknutá
    else await play({ lever: [[0, 0], [86, -34], [640, -34], [702, -6], [780, 0]], open: [[0, 0], [101, 0], [133, 3], [187, 0], [250, 0], [281, 3.8], [343, 0], [413, 0], [445, 2.4], [515, 0]] });
    door.classList.remove('lomcuje');
    busy = false;
  }

  // Klíč vyletí z rohu do zámku, dvakrát se otočí a dveře se pootevřou. Uloží se to hned, ne až po animaci.
  async function unlockIt() {
    busy = true;
    const calm = calmMotion(), from = document.querySelector('.bag [data-t="klice"]'), a = from && from.getBoundingClientRect();
    quest.set(side.open);
    if (!calm && a && a.width) {
      const to = lock.getBoundingClientRect(), fly = document.createElement('div'), [bx, by] = side.axis.split(' ').map((x) => parseFloat(x) / 100);
      fly.className = 'bag-fly';
      fly.innerHTML = flyingKey(side.metal === METAL.silver);
      fly.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;transform-origin:${side.axis}`; // otáčí se kolem oka
      document.body.appendChild(fly);
      sfx.jingle(0);
      const move = `translate(${to.left + to.width / 2 - a.left - a.width * bx}px, ${to.top + to.height / 2 - a.top - a.width * 0.96 * by}px)`, k = Math.min(1.4, (to.width * 0.95) / (a.width * 0.34));
      try {
        await fly.animate([{ transform: 'none' }, { transform: `${move} rotate(${side.turn}deg) scale(${k})`, offset: 0.86 }, { transform: `${move} rotate(${side.turn}deg) scale(${k}, ${k * 0.12})` }], { duration: 1150, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'forwards' }).finished;
      } catch (e) { /* bez animace je klíč v zámku rovnou */ }
      fly.remove();
    }
    now.turn = 0;
    paint();
    sfx.bolt();
    if (calm) await wait(300); else await play({ turn: [[0, 0], [300, 0], [520, 180], [720, 180], [945, 360], [1350, 360]] });
    now.turn = 0;
    sfx.door(true);
    if (calm) { look(); await wait(60); } else await play({ open: [[0, 0], [1450, AJAR]] });
    busy = false;
    look();
  }

  async function enter() {
    busy = true;
    const swing = (to, ms) => (calmMotion() ? null : play({ open: [[0, now.open], [ms, to]] }));
    try {
      const [m] = await Promise.all([fetchRoom(), swing(WIDE_OPEN, 420)]); // křídlo se rozevře dokořán a hráč projde
      await m.enter({ id: side.open, quest, calmMotion, door });
    } catch (e) { /* místnost se nestáhla: zkusí se to při dalším klepnutí */ }
    if (has()) await swing(AJAR, 700);
    busy = false;
    look();
  }

  quest.onChange(() => { warm(); if (!busy) look(); });
  for (const [ev, more] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) door.addEventListener(ev, (e) => { if (e.pointerType !== 'touch') lean(more && (ev !== 'focus' || door.matches(':focus-visible'))); });
  tap(door, () => {
    if (busy) return;
    unlock();
    if (has()) enter(); else if (quest.has('klice')) unlockIt(); else locked();
  });
  look();
  return door;
}
