// Schizma – dvoje dveře místo oken vedle desky v partii na jednom zařízení: pravé na zlatý klíč, levé na stříbrný.
// Bez klíčů se jen pohne klika a dveře drnčí o závoru; nikde nic nestojí. S klíči se odemknou a zůstanou pootevřené
// navždy, klíč trčí v zámku. Klepnutí na pootevřené dveře vede do místnosti za nimi (js/room.js).
import { METAL, flyingKey, lockTassel } from './items.js?v=80';
import { sheet } from './puzzle.js?v=80';
import { sfx, unlock, tap, prepareEcho } from './sound.js?v=80';
import { steps, mix, pts, line, facing, minus, dot, lens, flat, ring, prismSVG } from './solid.js?v=80';

// ---------- dveře v prostoru ----------
// Počítají se jako těleso: x doprava, y dolů, z od zdi k hráči. Kreslí se pravé, levé jsou jejich zrcadlový obraz.
// Hráč stojí uprostřed u desky, takže je vidí zešikma. Otvor sahá od 13 do 91, práh je na 236, panty na vnější straně;
// křídlo se otvírá k hráči.
const D = 520, EYE = [-150, 100], BACK = -10, DEEP = -34, THICK = 7, WIDE = 78, SILL = 236;
const CAM = lens([...EYE, D], 0), { see, eye: HERE } = CAM, prism = (...a) => prismSVG(CAM, ...a);
// výška oblouku ve vzdálenosti d od ostění (hrotitý jako u oken)
const rise = (d) => { const t = Math.sqrt(Math.max(0, Math.min(d, WIDE - d)) / (WIDE / 2)); return (1 - t) ** 2 * 86 + 2 * t * (1 - t) * 25 + t * t * 15; };
const bow = steps(0, 1, 26).map((t) => (WIDE / 2) * (1 - Math.cos(Math.PI * t))); // hustší u ostění, kde je oblouk strmý

// ---------- křídlo ----------
// Souřadnice na křídle: u od pantů k volné hraně, y dolů, w kolmo ven z líce. Každý díl: obrysy, výška nad lícem, barvy.
// Co má stejnou barvu a nepřekrývá se, je jeden díl: při otevírání se křídlo kreslí v každém snímku.
const leaf = [[0, SILL - 2], ...bow.map((u) => [u, rise(u)]), [WIDE, SILL - 2]];
const WOOD = ['#6a4226', '#764a2a', '#6d4428', '#7b4e2d', '#6f4628'];
const IRON = '#2a2523', PIN = '#8a7e74';
const strap = (y) => `M0 ${y - 3.5}H45Q50 ${y - 9} 55 ${y - 6}Q51 ${y - 3} 53 ${y}Q51 ${y + 3} 55 ${y + 6}Q50 ${y + 9} 45 ${y + 3.5}H0Z`;
const boards = () => {
  const out = [], put = (d, w, o) => out.push({ list: typeof d === 'string' ? flat(d) : d, w, ...o }), both = (f) => [84, 206].flatMap(f), gaps = [1, 2, 3, 4].map((i) => (WIDE / 5) * i);
  WOOD.forEach((fill, i) => { const a = (WIDE / 5) * i, b = a + WIDE / 5; put([[[a, SILL - 2], ...steps(a, b, 7).map((u) => [u, rise(u)]), [b, SILL - 2]]], 0, { fill }); });
  put('M7 60C9 90 5 120 8 160M11 170C9 190 12 210 10 234M23 45C21 70 26 100 23 130M27 140C25 165 28 200 25 234M39 24C37 60 41 90 38 124M42 150C40 180 43 205 40 234M55 45C57 70 53 90 55 112M53 170C55 190 52 215 55 234M70 66C68 80 72 100 70 116M71 190C69 205 72 220 70 234', 0, { stroke: '#3a2111', sw: 0.9, op: 0.75, open: true });
  put([...ring(38, 172, 2.4, 9), ...ring(8, 131, 2, 9)], 0, { fill: '#3a2111', op: 0.7 });
  put(gaps.map((u) => [[u, SILL - 2], [u, rise(u)]]), 0, { stroke: '#1f1109', sw: 1.8, open: true });
  put(gaps.map((u) => [[u - 1.3, SILL - 2], [u - 1.3, rise(u - 1.3) + 1]]), 0, { stroke: '#a3713f', sw: 0.8, op: 0.55, open: true });
  put(both((y) => flat(strap(y + 1.8))), 0, { fill: '#0c0604', op: 0.45 }); // stín kování na dřevě
  put(both((y) => flat(strap(y))), 1.4, { fill: IRON, stroke: '#0f0b0a', sw: 1 });
  put(both((y) => flat(`M1 ${y - 2}H44`)), 1.4, { stroke: '#7a6f66', sw: 0.9, open: true });
  put(both((y) => [7, 19, 31, 42].flatMap((u) => ring(u, y, 1.8, 9))), 2.2, { fill: PIN, stroke: '#0f0b0a', sw: 0.6 });
  return out;
};
const PLATE = 'M57 124Q64.5 118 72 124V170Q64.5 176 57 170Z', HOLE = 'M63 152Q64.5 149 66 152Q67.2 155 66 156.5L67.5 163.5H61.5L63 156.5Q61.8 155 63 152Z';
const LEVER = 'M64.5 131.5L46 133.5Q40 134 38.5 138.5Q37.5 142.5 41 143Q44 143 43.5 139.8Q45.5 139.5 47 139.3L64.5 139Z';
const [PU, PV, KV] = [64.5, 135.2, 156]; // osa kliky a klíčová dírka
const spin = (pts, u, v, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [u + (x - u) * c - (y - v) * s, v + (x - u) * s + (y - v) * c]); };
const LOCK = { plate: flat(PLATE)[0], hole: flat(HOLE)[0], lever: flat(LEVER)[0], shine: flat('M63 133.6L46.5 135.4')[0] };

// ---------- kov jako těleso ----------
// Klíč, klika i štítek jsou hranoly (solid.js) ve světle, které jde od desky shora.
const ball = (p, r, m) => { const [x, y] = see(...p), R = (r * D) / (D - p[2]), c = (dx, dy, k, fill) => `<circle cx="${(x + dx * R).toFixed(1)}" cy="${(y + dy * R).toFixed(1)}" r="${(k * R).toFixed(2)}" fill="${fill}"/>`; return c(0, 0, 1 + 0.9 / R, m.line) + c(0, 0, 1, m.dim) + c(-0.16, -0.2, 0.76, m.base) + c(-0.34, -0.4, 0.34, m.lit); };

// Klíč trčí kolmo ze zámku: p vede po dříku ven, q napříč v rovině oka, r kolmo k oku
const RING = 11, KEY = 28.5, HALF = 2.2, PUSH = 26; // poloměr oka, jak daleko je jeho střed od líce, půlka tloušťky; o kolik je klíč venku, než se zasune
const disc = (r, n) => steps(0, 2 * Math.PI, n).slice(1).map((a) => [r * Math.cos(a), r * Math.sin(a)]);
const EYELET = steps(0, 2 * Math.PI, 24).slice(1).map((a) => { const b = ((a + Math.PI / 4) % (Math.PI / 2)) - Math.PI / 4, r = RING * 0.66 * Math.cos(b); return [r * Math.cos(a), r * Math.sin(a)]; }); // čtyřlist jako na klíči v rohu
function lockKey(at, turn, push, m) {
  const a = (turn * Math.PI) / 180, sn = Math.sin(a), cs = Math.cos(a), K = (p, q, r = 0) => at(PU + q * sn + r * cs, KV + q * cs - r * sn, p + push);
  const rod = (r, from, to, n = 10) => prism([disc(r, n)], (q, h, s) => K(from + (to - from) * s, q, h), m, { inner: 0.4 }), end = KEY - RING;
  const plate = (o) => o.map(([p, q]) => [KEY + p, q]);
  // stín na dřevě: čím dál od líce, tím víc je posunutý
  const fall = (p, q) => { const w = p + push; return see(...at(PU + q * sn - w * 0.3, KV + q * cs + w * 0.44, 0.1)); };
  const shape = line([fall(1 - push, 0), fall(end, 0)]) + line(plate(disc(RING * 0.8, 16)).map((e) => fall(...e))) + 'Z', dark = (w, k) => `<path d="${shape}" fill="none" stroke="#050202" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${k}"/>`;
  let out = dark(5.4, 0.2) + dark(3.4, 0.34);
  out += rod(1.95, Math.min(1, 1 - push), end + 0.6) + rod(3.5, end - 4.4, end - 2.4, 12) + rod(2.7, end - 2.4, end - 0.2);
  out += prism([plate(disc(RING, 24)), plate(EYELET)], (p, q, s) => K(p, q, (2 * s - 1) * HALF), m);
  // hrana vyhlazená do obloučku: ke světlu lesk, od něj stín
  const side = dot(minus(K(KEY, 0, 1), K(KEY, 0, 0)), minus(HERE, K(KEY, 0, 0))) > 0 ? HALF : -HALF, arc = (from, to, r) => line(steps(from, to, 8).map((f) => see(...K(KEY + r * Math.cos(f), r * Math.sin(f), side))));
  const up = Math.atan2(K(KEY, 0)[1] - K(KEY, 1)[1], 0.35); // kde je na oku nahoře
  out += `<path d="${arc(up - 1.15, up + 1.15, RING - 1.5)}" fill="none" stroke="${m.lit}" stroke-width="1.1" stroke-linecap="round"/><path d="${arc(up + Math.PI - 1, up + Math.PI + 1, RING - 1.4)}" fill="none" stroke="${m.dim}" stroke-width="1.1" stroke-linecap="round"/>`;
  const knobs = [[KEY + RING + 1.2, 0], [KEY, RING + 1.2], [KEY, -RING - 1.2]].map((e) => K(...e)).sort((x, y) => x[2] - y[2]);
  out += knobs.map((e) => ball(e, 2.3, m)).join('');
  // třapec: šňůrka vede z oka přes jeho líc a pak visí; při otáčení klouže po oku pořád k nejnižšímu místu
  const low = Math.max(-1, Math.min(1, cs * 3)), f = Math.asin(low), over = (r, h) => see(...K(KEY + r * Math.cos(f - 0.24 * (low < 0 ? -1 : 1)), r * Math.sin(f - 0.24 * (low < 0 ? -1 : 1)), h)), z = K(KEY, RING * low)[2], k = D / (D - z);
  const [ax, ay] = over(RING * 0.62, side), [bx, by] = over(RING + 0.6, side * 1.1);
  return out + lockTassel([ax, ay], [bx, by], k);
}
// Co je právě vidět: open = pootevření ve stupních, lever = stisk kliky, turn = pootočení klíče (null: v zámku není), push = o kolik ještě není zasunutý
// Vrací, co se kreslí pod kováním, kování samo a co je před ním; only = hýbe se jen klíč nebo klika, stačí kování.
let wood = null;
function leafParts({ open = 0, lever = 0, turn = null, push = 0, metal = METAL.gold, light = '#8f97ad', only = false } = {}) {
  wood = wood || boards();
  const a = (open * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), far = Math.min(1, s * 1.35);
  const at = (u, v, w) => [91 - u * c + w * s, v, BACK + u * s + w * c], L = (u, v, w) => see(...at(u, v, w));
  const P = (pts, w) => pts.map(([u, v]) => L(u, v, w));
  const el = (d, { fill = 'none', stroke, sw = 1, op = 1, rule }) => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}${rule ? ' fill-rule="evenodd"' : ''}/>`;
  const shown = dot(minus(at(WIDE / 2, 120, 1), at(WIDE / 2, 120, 0)), minus(HERE, at(WIDE / 2, 120, 0))) > 0; // dokořán je k hráči otočený rub
  // tloušťka: volná hrana a oblouk nad ní; svítí na ni světlo z místnosti
  let rim = '';
  if (open > 0.5 && !only) {
    const edge = [[WIDE, SILL - 2], ...[...bow].reverse().map((u) => [u, rise(u)])];
    let n = 1;
    while (n + 1 < edge.length && facing([L(...edge[n], 0), L(...edge[n], -THICK), L(...edge[n + 1], -THICK), L(...edge[n + 1], 0)])) n++;
    const part = (from, to, k) => el(line([...edge.slice(from, to + 1).map((e) => L(...e, 0)), ...edge.slice(from, to + 1).reverse().map((e) => L(...e, -THICK))]) + 'Z', { fill: mix('#8a5c36', light, k), stroke: '#24140a', sw: 0.8 });
    rim += part(1, n, 0.24) + part(0, 1, 0.42);
    const lock = (y0, y1, w0, w1) => line([L(WIDE, y0, w0), L(WIDE, y0, w1), L(WIDE, y1, w1), L(WIDE, y1, w0)]) + 'Z';
    rim += el(lock(126, 170, -1.4, -5.6), { fill: mix(metal.base, light, 0.35), stroke: metal.line, sw: 0.8 }) + el(lock(139, 146, -2.3, -4.7) + lock(151, 161, -2.3, -4.7), { fill: metal.line });
  }
  // zámek, klika a klíč
  const round = (r, w0, w1, n) => prism([ring(PU, PV, r, n)[0]], (u, v, k) => at(u, v, w0 + (w1 - w0) * k), metal, { inner: 0.4 });
  const shade = (pts, w) => el(line(pts.map(([u, v]) => L(u - w * 0.3, v + w * 0.44, 0.1))) + 'Z', { fill: '#050202', op: 0.36 });
  const metalwork = shade(LOCK.plate, 3.6) + prism([LOCK.plate], (u, v, k) => at(u, v, k * 1.9), metal) + el(line(P([[59, 125.5], [64.5, 122.4], [70, 125.5]], 2)), { stroke: metal.lit, sw: 1 }) + el(line(P(LOCK.hole, 2)) + 'Z', { fill: '#170b05' })
    + shade(spin(LOCK.lever, PU, PV, lever), 9) + round(5.4, 1.9, 3.2, 14) + round(2.9, 3.2, 6, 10) + prism([spin(LOCK.lever, PU, PV, lever)], (u, v, k) => at(u, v, 5.6 + k * 3), metal) + round(4.3, 5.4, 9.3, 12)
    + el(line(P(spin(LOCK.shine, PU, PV, lever), 8.7)), { stroke: metal.lit, sw: 1.2 }) + (turn === null ? '' : lockKey(at, turn, push, metal));
  if (only) return ['', metalwork, ''];
  if (!shown) { // rub: prkna, dva svlaky a skříňka zámku; co trčí z líce, je za křídlem
    const back = (pts, w, o) => el(line(P(pts, w)) + 'Z', o), wide = (y0, y1) => [[4, y0], [WIDE - 4, y0], [WIDE - 4, y1], [4, y1]];
    let out = '';
    for (const { list: [p], fill } of wood.slice(0, 5)) out += back(p, -THICK, { fill: mix(fill, light, 0.12), stroke: '#1f1109', sw: 1.2 });
    for (const [y0, y1] of [[88, 102], [188, 202]]) out += prism([wide(y0, y1)], (u, v, k) => at(u, v, -THICK - 3 * k), { base: '#6a4226', lit: '#a3713f', dim: '#3f2513', line: '#160c06' });
    return ['', metalwork, out + prism([[[55, 124], [76, 124], [76, 172], [55, 172]]], (u, v, k) => at(u, v, -THICK - 3.4 * k), { base: '#463d38', lit: '#7a6f66', dim: '#2a2523', line: '#0f0b0a' }) + rim];
  }
  let out = rim;
  for (const { list, w, fill, stroke, sw, op, open: thin } of wood) out += el(list.map((p) => line(P(p, w)) + (thin ? '' : 'Z')).join(''), { fill, stroke, sw, op });
  out += el([84, 206].map((y) => line([L(-1.6, y - 7, 1.4), L(1.6, y - 7, 1.4), L(1.6, y + 7, 1.4), L(-1.6, y + 7, 1.4)]) + 'Z').join(''), { fill: '#463d38', stroke: '#0f0b0a', sw: 0.9 }); // panty
  const face = line(P(leaf, 0)) + 'Z';
  if (open > 0.5) out += el(face, { fill: '#0b0508', op: 0.5 * far }); // odvrácené líce je ve stínu
  return [out + el(face, { stroke: '#160c06', sw: 1.8 }), metalwork, ''];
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
  let jamb = '', arch = '', seams = '';
  for (let i = 0; i + 1 < edge.length; i++) {
    const [a, b] = [edge[i], edge[i + 1]], q = [see(...a, from), see(...a, to), see(...b, to), see(...b, from)];
    if (!facing(q)) continue;
    const d = line(q) + 'Z';
    if (i) arch += d; else jamb = d;
    if (i % 3 === 0) seams += d;
  }
  return `<path d="${jamb}" fill="${mix('#584a40', light, k)}"/><path d="${arch}" fill="${mix('#2b221d', light, k)}"/><path d="${seams}" fill="none" stroke="#1a1210" stroke-width=".7"/><path d="${line([see(13, SILL, from), see(91, SILL, from), see(91, SILL, to), see(13, SILL, to)])}Z" fill="${mix('#4a3f37', light, k * 1.4)}"/>`;
}

// ---------- co je vidět škvírou ----------
// Vpravo tma s kuželem světla na prázdném relikviáři / hořící srdce ve zlaté kapli. Vlevo tma s měsícem na kadidelnici /
// osvětlená krypta s kruhem lebek / vyzdvižená kadidelnice a pod ní zlaté světlo ze schodiště.
const LIGHT = { tma: '#6d7488', ohen: '#ffcf6b', noc: '#66749c', dym: '#ff9d50', schody: '#ffc257' };
const BLACK = '<path d="M0 0H104V240H0Z" fill="#040307"/>', heart = (k) => `M32 ${162 + 11 * k}C${32 - 7 * k} ${162 + 5 * k} ${32 - 10.5 * k} ${162 + k} ${32 - 10.5 * k} ${162 - 4 * k}C${32 - 10.5 * k} ${162 - 11 * k} ${32 - 2 * k} ${162 - 12 * k} 32 ${162 - 6 * k}C${32 + 2 * k} ${162 - 12 * k} ${32 + 10.5 * k} ${162 - 11 * k} ${32 + 10.5 * k} ${162 - 4 * k}C${32 + 10.5 * k} ${162 + k} ${32 + 7 * k} ${162 + 5 * k} 32 ${162 + 11 * k}Z`;
const relic = (inside) => `<path d="${Array.from({ length: 14 }, (_, i) => { const a = (i * Math.PI) / 7, b = 0.13, r = i % 2 ? 17 : 21, q = (f, l) => `${(32 + l * Math.sin(f)).toFixed(1)} ${(161 - l * Math.cos(f)).toFixed(1)}`; return `M${q(a - b, 8)}L${q(a, r)}L${q(a + b, 8)}`; }).join('')}" fill="#d9a83c" stroke="#3a2208" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M24 204V200H26V187H23V183H41V187H38V200H40V204Z" fill="#e9dfca" stroke="#33241a" stroke-width="1"/><path d="M30 189H34V199H30Z" fill="#8a2730"/><path d="M26 183Q32 175 38 183ZM30.500 178V172H33.500V178Z" fill="#e6b94c" stroke="#3a2208" stroke-width=".8"/>
  <path d="${heart(1.05)}" fill="#e0b045" stroke="#3a2208" stroke-width="1"/><path d="${heart(0.68)}" fill="${inside}" stroke="#3a2208" stroke-width=".7"/>`;
// kadidelnice s hranou víka ve výšce y; okna jsou studená, nebo z nich září oheň
const thurible = (y, hot) => `<path d="M8 ${y - 104}L31 ${y - 36}L54 ${y - 104}M31 ${y - 36}L22 ${y}M31 ${y - 36}L40 ${y}" fill="none" stroke="${hot ? '#c7b9ae' : '#aab2c4'}" stroke-width="1"/>
  <path d="M31 ${y - 29}L33.500 ${y - 19}L38 ${y - 14}V${y - 3}H41V${y}H21V${y - 3}H24V${y - 14}L28.500 ${y - 19}ZM21 ${y + 1}H41Q41 ${y + 13} 34 ${y + 15}L37 ${y + 19}H25L28 ${y + 15}Q21 ${y + 13} 21 ${y + 1}Z" fill="${hot ? '#e6ddd2' : '#dfe4ee'}" stroke="#23242c" stroke-width="1.100" stroke-linejoin="round"/>
  <path d="M25.500 ${y - 4}V${y - 10}L27.200 ${y - 13}L28.900 ${y - 10}V${y - 4}ZM29.800 ${y - 4}V${y - 11}L31.500 ${y - 14}L33.200 ${y - 11}V${y - 4}ZM34.100 ${y - 4}V${y - 10}L35.800 ${y - 13}L37.500 ${y - 10}V${y - 4}Z" fill="${hot ? '#ff8d2c' : '#2a2f3e'}"/>`;
// krypta: stěna s hroby, podlaha a na ní v kruhu lebky
const crypt = (hole) => `<path d="M0 0H104V176H0Z" fill="#6a4a38"/><path d="M0 176H104V240H0Z" fill="#a08663"/><path d="M4 176V96Q18 74 32 96V176M32 176V96Q46 74 60 96V176" fill="#33231f" stroke="#9c7350" stroke-width="2"/>
  <ellipse cx="32" cy="207" rx="27" ry="10" fill="#e3d6b8" stroke="#8a4038" stroke-width="1.600"/><ellipse cx="32" cy="207" rx="13" ry="4.600" fill="${hole ? '#ffd874' : '#a8493c'}" stroke="#3a2a1c" stroke-width=".9"/>`;
const skulls = Array.from({ length: 12 }, (_, k) => { const a = ((k + 0.5) * Math.PI) / 6, y = 207 - 7.6 * Math.cos(a); return [y, `<circle cx="${(32 + 21 * Math.sin(a)).toFixed(1)}" cy="${(y - 3).toFixed(1)}" r="${(2.4 + (y - 207) * 0.06).toFixed(1)}"/>`]; }).sort((a, b) => a[0] - b[0]).map((p) => p[1]).join('');
const SKULLS = `<g fill="#f1e8d0" stroke="#33241a" stroke-width=".8">${skulls}</g>`;
const SCENE = {
  tma: () => `${BLACK}<path d="M29 14H35L49 203H15Z" fill="url(#dv-kuz)"/><ellipse cx="32" cy="204" rx="19" ry="5" fill="#b9a9b4" opacity=".5"/>${relic('#3a0a12')}`,
  ohen: () => `<path d="M0 0H104V176H0Z" fill="#9a6a24"/><path d="M0 176H104V240H0Z" fill="#a5453c"/><path d="M4 176V70Q18 40 32 70V176M32 176V70Q46 40 60 70V176" fill="none" stroke="#6b4312" stroke-width="2.500"/><circle cx="32" cy="160" r="56" fill="url(#dv-zar)"/>
  <path d="M31 160Q14 146 14 122Q28 134 32 156Q36 134 50 122Q50 146 33 160Q50 154 62 162Q50 172 33 166Q46 176 48 192Q36 184 32 168Q28 184 16 192Q18 176 31 166Q14 172 2 162Q14 154 31 160Z" fill="#ff9a3a" stroke="#e4581c" stroke-width="1"/>${relic('#d3231d')}<path d="M32 152Q27 146 32 138Q37 146 32 152Z" fill="#ffe08a"/>`,
  noc: () => `${BLACK}<path d="M60 14L76 20L46 152L14 142Z" fill="url(#dv-kuz)" opacity=".8"/>${thurible(128, false)}`,
  dym: () => `${crypt(false)}<circle cx="31" cy="126" r="46" fill="url(#dv-zar)" opacity=".8"/><path d="M30 96C22 84 38 76 30 62C24 50 40 42 33 26" fill="none" stroke="#e9ddd0" stroke-width="5" opacity=".35" stroke-linecap="round"/>${thurible(128, true)}${SKULLS}`,
  schody: () => `${crypt(true)}<path d="M20 206L2 96H62L44 206Z" fill="url(#dv-zdola)"/><circle cx="32" cy="204" r="44" fill="url(#dv-zar)" opacity=".9"/>${thurible(76, true)}${SKULLS}`,
};
const DEFS = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><clipPath id="dv-otvor"><path d="${HOLE_PATH}"/></clipPath>
  <linearGradient id="dv-kuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1ff" stop-opacity=".62"/><stop offset="1" stop-color="#cfd8ff" stop-opacity=".16"/></linearGradient>
  <linearGradient id="dv-zdola" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe6a0" stop-opacity=".8"/><stop offset="1" stop-color="#ffc75a" stop-opacity="0"/></linearGradient>
  <radialGradient id="dv-zar"><stop offset="0" stop-color="#fff0b8" stop-opacity=".95"/><stop offset=".4" stop-color="#ffb84a" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a30" stop-opacity="0"/></radialGradient></defs></svg>`;

// Celé dveře po vrstvách, aby se při pohybu vkládaly znovu jen ty, které se změnily. Pootevřené křídlo je před portálem,
// zavřené za ním; první čtyři vrstvy jsou oříznuté otvorem, předposlední je kování.
const INSIDE = 4, METALWORK = 7;
function doorParts({ view = 'tma', metal = METAL.gold, open = 0, ...rest }) {
  const light = LIGHT[view], out = open > 7, [body, metalwork, front] = leafParts({ open, metal, light, ...rest }), wide = Math.min(1, open / 40), gap = see(91 - WIDE * Math.cos((open * Math.PI) / 180), SILL, 0)[0];
  const beam = open > 2 ? `<path d="${line([[13, SILL], [Math.max(14, Math.min(60, gap - 4)), SILL], see(Math.max(20, 91 - WIDE * Math.cos((open * Math.PI) / 180) + 4), SILL, 24), see(8, SILL, 24)])}Z" fill="${light}" opacity="${(0.55 * wide).toFixed(2)}"/>` : '';
  const slab = `<path d="${line([see(6, SILL, 0), see(98, SILL, 0), see(98, SILL, 24), see(6, SILL, 24)])}Z" fill="#4d423a" stroke="#1a1210" stroke-width="1"/>${beam}<path d="${line([see(6, SILL, 24), see(98, SILL, 24), see(98, SILL + 8, 24), see(6, SILL + 8, 24)])}Z" fill="#2d2520" stroke="#1a1210" stroke-width="1"/>`;
  return [
    open > 0.5 ? SCENE[view]() : '', open > 0.5 ? reveal(BACK, DEEP, light, 0.42 * wide) : '', out ? '' : body,
    reveal(0, BACK, light, open > 0.5 ? 0.2 * wide : 0) + (open > 0.5 ? '' : `<path d="${HOLE_PATH}" fill="none" stroke="#000" stroke-width="7" opacity=".3"/>`),
    FRAME, slab, out ? body : '', metalwork, front,
  ];
}
const clipped = (parts) => `<g clip-path="url(#dv-otvor)">${parts.slice(0, INSIDE).join('')}</g>${parts.slice(INSIDE).join('')}`;
export const doorSVG = (o) => clipped(doorParts(o));
export { DEFS as DOOR_DEFS };
export const beyondSVG = (view) => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="868" viewBox="1 15 102 221" preserveAspectRatio="none">${DEFS.replace(/^<svg[^>]*>|<\/svg>$/g, '')}${SCENE[view]()}</svg>`; // jen to, co je za dveřmi (dveře v prostoru)

// ---------- chování ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const smooth = (t) => t * t * (3 - 2 * t);
// průběh po úsečkách: [[čas v ms, hodnota], …]
const along = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + (v - u) * smooth((t - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };
const AJAR = 40, WIDER = 50, WIDE_OPEN = 82, REST = -25; // REST: jak pootočený klíč v odemčeném zámku zůstane
const SIDES = [
  { id: 'door-l', cls: 'leve', open: 'leve', use: 'dym', metal: METAL.silver, views: ['noc', 'dym', 'schody'], axis: '27.4% 68.4%', turn: 45 },
  { id: 'door', cls: 'prave', open: 'dvere', use: 'ohen', metal: METAL.gold, views: ['tma', 'ohen'], axis: '72.6% 68.4%', turn: -45 },
];

export async function setupDoors({ quest, calmMotion, secret, here = () => true }) {
  await sheet('puzzle');
  if (!here()) return; // hráč mezitím od desky odešel
  if (history.state && history.state.mistnost) history.replaceState(null, ''); // stránka se načetla znovu, když byla místnost otevřená
  const box = document.createElement('div');
  box.className = 'doors';
  document.querySelector('footer.foot').before(box);
  for (const s of SIDES) box.appendChild(oneDoor(s, { quest, calmMotion, secret }));
}

function oneDoor(side, { quest, calmMotion, secret }) {
  const door = document.createElement('button');
  door.type = 'button';
  door.id = side.id;
  door.className = 'door ' + side.cls;
  door.setAttribute('aria-label', 'Dveře');
  door.innerHTML = '<span></span>';
  // Kresba má vlastní strom: styly stránky (hlavně :has) by se jinak při otevírání přepočítávaly v každém snímku.
  const inner = door.firstChild.attachShadow({ mode: 'open' });
  inner.innerHTML = `<style>.dv { display: block; width: 100%; height: 100%; overflow: visible; }</style>${DEFS}<svg class="dv" viewBox="0 0 104 236" aria-hidden="true">${clipped(Array(METALWORK + 2).fill('<g class="v"></g>'))}<circle class="dv-zamek" fill="none"/></svg>`;
  const layers = inner.querySelectorAll('.v'), lock = inner.querySelector('.dv-zamek'), eye = [91 - PU, KV, BACK + KEY + PUSH], [lx, ly] = see(...eye);
  for (const [k, v] of [['cx', lx], ['cy', ly], ['r', (RING * D) / (D - eye[2])]]) lock.setAttribute(k, v.toFixed(2)); // sem přiletí oko klíče, než se zasune
  const has = () => quest.has(side.open), now = { open: has() ? AJAR : 0, lever: 0, turn: has() ? REST : null, push: 0 };
  // Když se hýbe jen klíč nebo klika, počítá se jen kování.
  const shown = [];
  let drawn = '';
  const paint = () => {
    const view = side.views.filter((v, i) => !i || quest.has(v)).pop(), o = { view, metal: side.metal, ...now }, parts = drawn === (drawn = view + now.open) ? { [METALWORK]: leafParts({ ...o, only: true })[1] } : doorParts(o);
    for (const i in parts) if (shown[i] !== parts[i]) layers[i].innerHTML = shown[i] = parts[i];
  };
  let busy = false, raf = 0, goal = now.open;

  // Pohyb křídla k cíli (najetí myší pootevřené dveře otevře o kousek víc)
  const glide = (t0, tau = 110) => {
    let last = t0;
    const f = (t) => {
      now.open += (goal - now.open) * (1 - Math.exp(-Math.max(0, t - last) / tau));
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
  const look = (tau) => {
    goal = has() ? (door.matches(':hover, :focus-visible') ? WIDER : AJAR) : 0;
    if (!goal || now.open < 1 || calmMotion()) now.open = goal; else if (!raf && now.open !== goal) glide(performance.now(), tau); // otevřené křídlo dojede plynule
    now.turn = has() ? REST : null;
    now.lever = now.push = 0;
    door.classList.toggle('ajar', has());
    warm();
    paint();
    if (has()) ready();
  };
  // místnost se stáhne, jakmile do ní hráč může, a s ní se v klidu připraví i její ozvěna: po klepnutí už na nic čekat nemá
  const fetchRoom = () => import('./room.js?v=80').then((m) => m.load(side.open).then(() => m));
  const ready = () => fetchRoom().then(() => wait(1200)).then(() => (self.requestIdleCallback || setTimeout)(prepareEcho)).catch(() => {});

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

  // Klíč vyletí z rohu, natočí se k zámku, zasune se, dvakrát se otočí a dveře se pootevřou. Uloží se to hned, ne až po animaci.
  async function unlockIt() {
    busy = true;
    const calm = calmMotion(), from = document.querySelector('.bag [data-t="klice"] svg'), r = from && from.getBoundingClientRect(), v = from && from.viewBox.baseVal, unit = r ? r.width / v.width : 0;
    quest.set(side.open);
    if (!calm && unit) {
      const a = { left: r.left - v.x * unit, top: r.top - v.y * unit, width: 200 * unit }; // letí přesně z místa, kde je v rohu nakreslený
      const to = lock.getBoundingClientRect(), fly = document.createElement('div'), [bx, by] = side.axis.split(' ').map((x) => parseFloat(x) / 100);
      fly.className = 'bag-fly';
      fly.innerHTML = flyingKey(side.metal === METAL.silver);
      fly.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;transform-origin:${side.axis}`; // otáčí se kolem oka
      document.body.appendChild(fly);
      sfx.jingle(0);
      const move = `translate(${to.left + to.width / 2 - a.left - a.width * bx}px, ${to.top + to.height / 2 - a.top - a.width * 0.96 * by}px)`, end = `rotate(${side.turn}deg) scale(${to.width / (a.width * 0.28)})`; // oko má na znaku poloměr 28 z 200
      try {
        // zúžení podél dříku na 37 % je týž klíč otočený k zámku, takže na něj prostorový naváže beze švu
        await fly.animate([{ transform: 'translate(0px, 0px) scaleX(1) rotate(0deg) scale(1)' }, { transform: `${move} scaleX(1) ${end}`, offset: 0.74 }, { transform: `${move} scaleX(.37) ${end}` }], { duration: 1200, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'forwards' }).finished;
      } catch (e) { /* bez animace je klíč v zámku rovnou */ }
      now.turn = 0;
      now.push = PUSH;
      paint();
      fly.remove();
    }
    sfx.bolt();
    if (calm) { now.turn = REST; paint(); await wait(300); } else await play({ push: [[0, now.push], [250, 0]], turn: [[0, 0], [300, 0], [520, 180], [720, 180], [945, 360], [1060, 360], [1350, 360 + REST]] });
    now.turn = REST;
    sfx.door(true);
    if (calm) { look(); await wait(60); } else await play({ open: [[0, 0], [1450, AJAR]] });
    busy = false;
    look();
  }

  async function enter() {
    busy = true;
    const swung = calmMotion() ? null : play({ open: [[0, now.open], [120, WIDE_OPEN]] }); // křídlo se rozevře hned, i kdyby se místnost teprve stahovala
    try {
      await (await fetchRoom()).enter({ id: side.open, quest, calmMotion, door, swung, secret });
    } catch (e) { /* místnost se nestáhla: zkusí se to při dalším klepnutí */ }
    busy = false;
    look(190); // křídlo se za hráčem zvolna přivře a hned na něj jde zase klepnout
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
