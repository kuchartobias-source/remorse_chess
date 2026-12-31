// Schizma – krypta a kaple za dveřmi na klíč, postavené doopravdy: jsou vidět škvírou pootevřených dveří a hráč do nich vejde pěšky.
// Rozměry i malby na stěnách jsou z kreslených místností (js/crypt.js, js/chapel.js). Když se na konci cesty kresba přes obraz prolne, všechno proto sedí.
import { DETAIL, Mesh, lathe, cyl, ball, rod, tube, plate, torus, skin, card, roundBox } from './shapes.js?v=77';
import { chain, cross, norm, sub, mul, trans as T, rot, scale } from './mat.js?v=77';
import { R, DRAWN as D, FY, at, flat, column, candlestick, wax, archivolt, wall, recess, wing } from './nave.js?v=77';
import { svg, rect, FLOOR, MID, FAR, snuffed } from '../space.js?v=77';

const PI = Math.PI, TAU = PI * 2, FLIP = rot(PI / 2, 1, 0, 0);
const LONG = 2070; // jak dlouhé boční stěny a podlaha se malují: od zadní stěny až za šikmý práh (v jednotkách kresby)
const V = (X, Y, Z) => [X * D, FY + (FLOOR - Y) * D, Z * D]; // místo z kreslené místnosti

// ---------- malby ----------
// Kresby se převedou na jedno plátno. Barvy figurek a písma nápisů mají v místnosti ze stylů stránky, obrázek si je musí nést s sebou.
const LOOK = `<style>.pc{--pb:#f3ead6;--pt:#c99a36;--pl:#3a2817;--pd:#7d1f26;overflow:visible}.pc.cerna{--pb:#2f2a31;--pl:#d8c49a;--pd:#a3121f}.pb{fill:var(--pb);stroke:var(--pl);stroke-width:2.4;stroke-linejoin:round}.pt{fill:var(--pt);stroke:var(--pl);stroke-width:1.3;stroke-linejoin:round}.pd{fill:var(--pd)}.ps{fill:none;stroke:var(--pt);stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}.pl{fill:none;stroke:var(--pl);stroke-width:2.6;stroke-linecap:round}.pf{fill:#f07a1a;stroke:var(--pl);stroke-width:1.3}.pf2{fill:#ffd34d}</style>`;
const LETTERS = { 'r-jmeno': [25], 'r-leta': [23], 'r-napis': [33, '#e9c25d'], 'r-kolem': [22, '#6b2422'] };
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const rest = () => new Promise((r) => (self.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30))); // malovat se má v klidu, ne v jednom kuse
function write(x, a, t) {
  const get = (k) => (a.match(new RegExp(`(?:^|\\s)${k}="([^"]*)"`)) || [])[1], [size, color] = LETTERS[get('class')] || [24], long = +get('textLength') || 0; x.save();
  for (const [, f, v] of (get('transform') || '').matchAll(/(\w+)\(([^)]*)\)/g)) { const n = v.split(/[ ,]+/).map(Number); if (f === 'rotate') x.rotate(n[0] * PI / 180); else x.translate(n[0], n[1] || 0); }
  x.font = `700 ${size}px Cinzel, serif`; x.fillStyle = get('fill') || color || '#2b2019'; const w = x.measureText(t).width; x.translate(+get('x') || 0, +get('y') || 0); if (long) x.scale(long / w, 1); x.fillText(t, get('text-anchor') === 'middle' ? -w / 2 : 0, 0); x.restore();
}
// list: { n: { src, x, y, w, h, turn } } v jednotkách kresby; vrátí plátno a pro každou malbu funkci (místo na malbě) → místo na plátně
async function canvasOf(list, defs, W, H, q) {
  const c = document.createElement('canvas'), uv = {}, inner = defs.replace(/^\s*<svg[^>]*>|<\/svg>\s*$/g, ''); c.width = Math.ceil(W * q); c.height = Math.ceil(H * q); const x = c.getContext('2d');
  for (const [n, p] of Object.entries(list)) {
    const words = [], src = typeof p.src === 'string' ? p.src.replace(/<text([^>]*)>([^<]*)<\/text>/g, (m, a, t) => { words.push([a, t]); return ''; }) : null;
    const img = src ? await load(p.raw ? src : 'data:image/svg+xml,' + encodeURIComponent(src.replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.w} ${p.h}" width="${Math.ceil(p.w * q)}" height="${Math.ceil(p.h * q)}">${LOOK}${inner}`))) : null; await rest();
    x.save(); x.scale(q, q); x.translate(p.x, p.y); if (p.turn) { x.translate(0, p.w); x.rotate(-PI / 2); } x.beginPath(); x.rect(0, 0, p.w, p.h); x.clip(); if (img) x.drawImage(img, 0, 0, p.w, p.h); for (const w of words) write(x, ...w); x.restore();
    uv[n] = p.turn ? (X, Y) => [(p.x + Y) / W, 1 - (p.y + p.w - X) / H] : (X, Y) => [(p.x + X) / W, 1 - (p.y + Y) / H];
  }
  return { canvas: c, uv };
}
const stack = (strips) => { let y = 0, out = ''; for (const [s, h] of strips) { out += s.replace('<svg ', `<svg y="${y.toFixed(2)}" `); y += h; } return svg(LONG, Math.ceil(y), out); }; // pruhy klenby pod sebe, vrchol nahoře

const cache = {}; // namalováno jednou, stavět se může víckrát (telefon na šířku, ztracená grafika)
export function paintings(i, small) { return (cache[i + (small ? 'm' : '')] ||= paint(i, small)); }
async function paint(i, small) {
  const A = (await (i ? import('../chapel.js?v=77') : import('../crypt.js?v=77'))).paint, q = small ? 0.5 : i ? 0.9 : 1, G = 6, { S, H } = A, N = i ? A.VAULT.N : A.N, at = i ? A.VAULT.at : A.at, strips = [];
  for (let k = N - 1; k >= 0; k--) { const [a, b] = at(k), [c, d] = at(k + 1), h = Math.hypot(a - c, b - d); strips.push([A.sky(LONG, h, true, k), h]); } const up = Math.ceil(strips.reduce((a, s) => a + s[1], 0)), X2 = LONG + G;
  const list = { left: { src: A.sideWall(true, LONG), x: 0, y: 0, w: LONG, h: S }, right: { src: A.sideWall(false, LONG), x: 0, y: S + G, w: LONG, h: S }, floor: { src: A.floor(LONG), x: 0, y: 2 * (S + G), w: 1000, h: LONG, turn: true }, far: { src: A.farWall(), x: X2, y: 0, w: 1000, h: H }, vault: { src: stack(strips), x: X2, y: H + G, w: LONG, h: up } };
  if (i) { const glass = getComputedStyle(document.documentElement).getPropertyValue('--glass-rose').match(/url\("(.*)"\)/s), X3 = X2 + 1000 + G;
    list.altar = { src: A.altar(), x: X3, y: 0, w: 400, h: 176 }; list.step = { src: svg(600, 190, rect(0, 0, 600, 190, '#e2d6bd') + `<g transform="translate(14 0)">${rect(0, 0, 572, 176, 'url(#rm-q)')}</g>`), x: X3, y: 176 + G, w: 600, h: 190 }; list.rise = { src: svg(600, 34, rect(0, 0, 600, 34, '#efe6d2') + `<g transform="translate(0 8)">${rect(8, 0, 584, 20, 'url(#rm-t)')}</g>`), x: X3, y: 372 + G, w: 600, h: 34 };
    if (glass) list.rose = { src: glass[1].replace(/\\"/g, '"'), raw: true, x: X3, y: 412 + G, w: 392, h: 392 }; }
  const o = await canvasOf(list, A.DEFS, X2 + LONG, Math.max(2 * (S + G) + 1000, H + G + up), q); return { ...o, A, up, N, at };
}

// ---------- pomůcky ----------
// Rovná plocha z bodů; to = kam má hledět, uv a normály po bodech
function face(g, P, m, to = null, uv = null, nor = null) {
  let n = [0, 0, 0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
  n = norm(n); const back = to && n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0; if (back) n = n.map((v) => -v);
  const v = P.map((p, i) => g.vert(p, nor ? nor[i] : n, uv ? uv[i] : [0, 0], m)); for (let i = 1; i + 1 < v.length; i++) back ? g.tri(v[0], v[i + 1], v[i]) : g.tri(v[0], v[i], v[i + 1]);
}
// Těleso o n rovných bocích, patra [poloměr k hraně, výška, materiál]
function facet(P, n, m, turn = 0) { const g = new Mesh(); for (let k = 0; k + 1 < P.length; k++) { const [r0, y0, mm = m] = P[k], [r1, y1] = P[k + 1]; for (let i = 0; i < n; i++) { const a = turn + (i - 0.5) * TAU / n, b = a + TAU / n, p = (r, y, t) => [Math.sin(t) * r, y, Math.cos(t) * r]; face(g, [p(r0, y0, a), p(r0, y0, b), p(r1, y1, b), p(r1, y1, a)], mm); } } return g; }
// Věc, na kterou dopadá jediný paprsek ve tmě (materiál GLINT); k = jak je vidět
const glint = (g, k = 1) => { for (let i = 8; i < g.v.length; i += 10) { g.v[i - 2] = g.v[i]; g.v[i - 1] = typeof k === 'function' ? k(g.v[i - 7]) : k; g.v[i] = R.GLINT; } return g; };
const basis = (o, x, y, z) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1]);
// Malba se na reliéf promítne zepředu: každý bod dostane kus malby, před kterým stojí
function project(g, uv, X0, S) { for (let k = 0; k < g.v.length; k += 10) if (g.v[k + 8] === R.FRESCO) [g.v[k + 6], g.v[k + 7]] = uv(g.v[k] / D + X0, S - (g.v[k + 1] - FY) / D); return g; }
// Kvádr vystupující ze stěny: líc nese malbu, boky jsou z kamene; x a v = místo na malbě (v shora), S = její výška
const slab = (g, S, x0, x1, v0, v1, d, m, { z = 0, front = R.FRESCO, r = 1.5, X0 = 0 } = {}) => { const w = Math.abs(x1 - x0) * D, h = Math.abs(v1 - v0) * D; g.add(roundBox(w, h, d * D, Math.min(Math.max(r, 0.6) * D, w / 2.1, h / 2.1, d * D / 2.1), { mat: m, face: (i) => (i === 3 ? front : m), n: 1 }), T(((x0 + x1) / 2 - X0) * D, FY + (S - (v0 + v1) / 2) * D, (z + d / 2) * D)); };
const ring = (g, r0, r1, y, m, n = 48) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, p = (r, t) => [Math.sin(t) * r, y, Math.cos(t) * r]; face(g, [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], m, [0, 1, 0]); } };
// Řetěz z oválných ok, střídavě natočených
function links(g, p, q, size, m) { const d = sub(q, p), L = Math.hypot(...d), n = Math.max(1, Math.round(L / (size * 1.5))), z = norm(d), a = norm(cross(Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], z)), b = cross(z, a), one = torus(size * 0.5, size * 0.13, { mat: m, seg: 7, sides: 4 }); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, o = p.map((v, k) => v + d[k] * t); g.add(one, mul(i % 2 ? basis(o, a, b, z) : basis(o, b, a.map((v) => -v), z), scale(0.8, 1, 1.75))); } }

// Plášť: podlaha, zadní stěna a klenba, všechno až k prahu (e). ribs = kde jsou pasy klenby
function shell(O, pic, { S, H, e, hole = 0, ribs, rib, stone, mid }) {
  const { uv, up, at } = pic, top = FLOOR - S, end = Math.min(e / D, FAR + LONG - 2), n = 16, N = pic.N;
  const ground = (L) => face(O, L.map(([X, Z]) => V(X, FLOOR, Z)), R.POLISHED, [0, 1, 0], L.map(([X, Z]) => uv.floor(X + 500, Z - FAR)));
  if (!hole) ground([[-500, FAR], [500, FAR], [500, end], [-500, end]]);
  else { const b = hole + 16, a = MID - b, c = MID + b, P = (k, r) => [Math.sin(k) * r, MID + Math.cos(k) * r], sq = (k) => P(k, b / Math.max(Math.abs(Math.sin(k)), Math.abs(Math.cos(k)))); ground([[-500, FAR], [500, FAR], [500, a], [-500, a]]); ground([[-500, a], [-b, a], [-b, c], [-500, c]]); ground([[b, a], [500, a], [500, c], [b, c]]); ground([[-500, c], [500, c], [500, end], [-500, end]]); for (let i = 0; i < 48; i++) { const k = i / 48 * TAU, l = (i + 1) / 48 * TAU; ground([P(k, hole), P(l, hole), sq(l), sq(k)]); } }
  // oblouk klenby: body levé půlky od paty k vrcholu; mid = střed oblouku
  const arc = Array.from({ length: n + 1 }, (_, i) => { const f = i / n, [X0, Y0] = at(0), [X1, Y1] = at(N), a0 = Math.atan2(Y0 - top, X0 - mid), a1 = Math.atan2(Y1 - top, X1 - mid), r = Math.hypot(X0 - mid, Y0 - top), a = (a0 > 0 ? a0 : a0 + TAU) + ((a1 > 0 ? a1 : a1 + TAU) - (a0 > 0 ? a0 : a0 + TAU)) * f; return { X: mid + r * Math.cos(a), Y: top + r * Math.sin(a), n: [-Math.cos(a), Math.sin(a)], f }; });
  const strip = (s, i, z0, z1, off, m = R.FRESCO) => { const p = arc[i], q = arc[i + 1], pt = (w, z) => { const v = V(-s * (w.X + w.n[0] * off), w.Y - w.n[1] * off, z); return v; }, nn = (w) => [-s * w.n[0], w.n[1], 0], tex = (w, z) => uv.vault(LONG - (z - FAR), up * (1 - w.f)), z2 = z1 ?? end; face(O, [pt(p, z0), pt(p, z2), pt(q, z2), pt(q, z0)], m, nn(p).map((v, k) => v + nn(q)[k]), [tex(p, z0), tex(p, z2), tex(q, z2), tex(q, z0)], [nn(p), nn(p), nn(q), nn(q)]); };
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { strip(s, i, FAR, null, 0);
    for (const d of ribs) { const z = FAR + d; if (z + rib > end) continue; strip(s, i, z - rib, z + rib, 9); for (const w of [-1, 1]) { const p = arc[i], q = arc[i + 1], k = (u, o) => V(-s * (u.X + u.n[0] * o), u.Y - u.n[1] * o, z + w * rib); face(O, [k(p, 0), k(p, 9), k(q, 9), k(q, 0)], stone, [0, 0, w]); } } }
  const edge = [[-500, FLOOR], [500, FLOOR], ...arc.map((p) => [-p.X, p.Y]), ...arc.slice(0, -1).reverse().map((p) => [p.X, p.Y])]; face(O, edge.map(([X, Y]) => V(X, Y, FAR)), R.FRESCO, [0, 0, 1], edge.map(([X, Y]) => uv.far(X + 500, Y - FLOOR + H)));
  return { end, arc };
}
// Boční stěna se staví rovně zepředu a na místo se teprve otočí: s = −1 vlevo, 1 vpravo. X(d) = kde je na malbě místo vzdálené d od zadní stěny
const side = (s) => ({ X: (d) => (s < 0 ? LONG - d : d), M: s < 0 ? chain(T(-500 * D, 0, 0), rot(PI / 2, 0, 1, 0), T(-(LONG + FAR) * D, 0, 0)) : chain(T(500 * D, 0, 0), rot(-PI / 2, 0, 1, 0), T(FAR * D, 0, 0)) });
const into = (M, [x, y, z]) => [0, 1, 2].map((r) => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]);

// ---------- krypta ----------
function skull(hot) { // lebka z oblých kusů, měřítko kresby; hledí k +z
  const g = new Mesh(), b = (c, r, m, seg) => g.add(ball(1, { mat: m, seg }), chain(T(...c), scale(...r)));
  b([0, 29, -2], [17.5, 17, 21], R.BONE, 18); b([0, 21, 8.5], [13.6, 11.5, 10.6], R.BONE, 14); for (const s of [-1, 1]) { b([s * 9, 15, 11], [4.4, 3.8, 5.6], R.BONE, 9); b([s * 6, 21, 17], [4.1, 4.7, 3], R.BLACK, 11); if (hot) b([s * 6, 20.6, 19.2], [2, 2.3, 1.4], R.EMBER, 8); } b([0, 10.5, 12], [8.2, 6.4, 7.8], R.BONE, 12); b([0, 4.6, 10], [7.6, 4.4, 8.4], R.BONE, 11); b([0, 14.6, 18.9], [1.8, 2.8, 1.3], R.BLACK, 7);
  flat(g, 10.4, 0.6, 1, R.BLACK, T(0, 7.6, 18.9)); for (let i = -2; i <= 2; i++) flat(g, 0.5, 4.4, 1, R.BLACK, T(i * 2.1, 7.8, 19 - Math.abs(i) * 0.5)); return g;
}
function crypt(S, O, pic, P, view) {
  const { uv, A, more } = pic, { S: SH, H, B, LID } = A, lit = view !== 'noc', open = view === 'schody', flames = [], y = (v) => FY + (SH - v) * D, up = open ? A.HUNG.high : A.HUNG.low, C = more.censer, hole = more.HOLE;
  const { end } = shell(O, pic, { S: SH, H, e: P.e, hole, ribs: [262, 524, 786, 1048, 1310], rib: 22, stone: R.GREY, mid: 0 });
  // boční stěny: skutečné výklenky, před nimi náhrobky, mezi nimi polosloupy
  for (const s of [-1, 1]) {
    const { X, M } = side(s), g = new Mesh(), far = end - FAR, stone = s < 0 ? R.MARBLE : R.BLACKWAX, a = X(0), b = X(far), holes = [0, 1, 2, 3].map((k) => ({ x: X((k + 0.5) * B) * D, r: 88 * D, y0: y(LID + 4), ys: y(188) }));
    wall(g, Math.min(a, b) * D, Math.max(a, b) * D, FY, y(0), 0, holes, R.FRESCO); holes.forEach((h) => { recess(g, h, 0, 18 * D, R.FRESCO, R.FRESCO); archivolt(g, h, 0, 22 * D, 9 * D, R.FRESCO, h.ys - h.y0); });
    for (let k = 0; k < 4; k++) { const x = Math.min(X(k * B), X((k + 1) * B)), c = x + B / 2; slab(g, SH, x + 24, x + B - 24, LID + 40, 498, 40, stone); slab(g, SH, x + 14, x + B - 14, 498, 520, 50, stone, { front: stone }); slab(g, SH, x + 16, x + B - 16, LID + 26, LID + 41, 52, stone, { front: stone, r: 3 }); { const q = new Mesh(), w0 = (B / 2 - 18) * D, w1 = (B / 2 - 32) * D, y0 = y(LID + 26), y1 = y(LID + 4), z1 = 34 * D, z0 = 50 * D, cx = c * D; face(q, [[cx - w0, y0, z0], [cx + w0, y0, z0], [cx + w1, y1, z1], [cx - w1, y1, z1]], stone); face(q, [[cx - w1, y1, 0], [cx - w1, y1, z1], [cx + w1, y1, z1], [cx + w1, y1, 0]], stone, [0, 1, 0]); for (const e of [-1, 1]) face(q, [[cx + e * w0, y0, 0], [cx + e * w0, y0, z0], [cx + e * w1, y1, z1], [cx + e * w1, y1, 0]], stone, [e, 0, 0]); g.add(q); }
      for (const [n, cx] of A.CANDLES.entries()) { const w = `${s < 0 ? 'kl' : 'kp'}${k}${n}`, p = [(x + cx) * D, y(LID + 4), 18 * D]; g.add(lathe([[0, 0], [11 * D, 1 * D], [12 * D, 4 * D], [8 * D, 5 * D]], { seg: 14, mat: R.GOLD }), T(...p)); g.add(lathe([[6 * D, 4 * D], [6 * D, 31 * D], [3 * D, 32 * D], [0, 31 * D]], { seg: 12, mat: R.WAX }), T(...p)); flames.push({ p: into(M, [p[0], p[1] + 34 * D, p[2]]), s: 0.5, o: 0.95, w, lit, on: lit && !snuffed.has(w) ? 1 : 0, l: s < 0 ? 0 : 1 }); } }
    for (let d = 0; d < far - 30; d += B) { g.add(column(468 * D, 17 * D, R.MARBLE, { cap: R.GREY, seg: 14, low: true }), T(X(d) * D, FY, 4 * D)); }
    slab(g, SH, Math.min(a, b), Math.max(a, b), 0, 52, 8, R.PORPHYRY); for (const v of [0, 47]) slab(g, SH, Math.min(a, b), Math.max(a, b), v, v + 5, 12, R.GOLD, { front: R.GOLD, r: 0 });
    S.add(project(g, uv[s < 0 ? 'left' : 'right'], 0, SH), M);
  }
  // zadní stěna: obrazy v rámech, kostnice, prázdný stolec
  { const g = new Mesh(), o = { X0: 500 }, q = { ...o, front: R.GOLD, r: 0 }, one = ball(1, { mat: R.FRESCO, seg: 14 }); slab(g, H, 0, 1000, 500, 562, 9, R.PORPHYRY, o); for (const v of [500, 557]) slab(g, H, 0, 1000, v, v + 5, 13, R.GOLD, q); archivolt(g, { x: 0, r: 474 * D, ys: FY + (H - 500) * D }, 0, 25 * D, 12 * D, R.FRESCO, 0);
    for (const x of [18, 610]) { for (const [a, b, c, d] of [[x - 5, x + 377, 575, 584], [x - 5, x + 377, 780, 789], [x - 5, x + 4, 575, 789], [x + 368, x + 377, 575, 789]]) slab(g, H, a, b, c, d, 9, R.ROSSOG, o); // tanec smrti
      for (const [a, b, c, d] of [[x - 8, x + 380, 792, 803], [x - 8, x + 380, 1003, 1016], [x - 8, x + 3, 792, 1016], [x + 369, x + 380, 792, 1016]]) slab(g, H, a, b, c, d, 50, R.GREY, { ...o, front: R.GREY }); for (const v of [847, 898, 949]) slab(g, H, x, x + 372, v, v + 6, 44, R.WOOD2, { ...o, front: R.WOOD2 });
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) g.add(one, chain(T((x + 22.5 + i * 41 - 500) * D, FY + (H - 825 - r * 51) * D, 6 * D), scale(20 * D, 23 * D, 24 * D))); }
    const c = 500; slab(g, H, c - 126, c + 126, 984, 1020, 108, R.MARBLE, { ...o, front: R.MARBLE }); slab(g, H, c - 106, c + 106, 962, 984, 92, R.MARBLE, { ...o, front: R.MARBLE }); slab(g, H, c - 70, c + 70, 868, 962, 62, R.MARBLE, o); slab(g, H, c - 70, c + 70, 846, 868, 68, R.VELVET, { ...o, front: R.VELVET, r: 8 }); for (const s of [-1, 1]) slab(g, H, c + s * 84 - 14, c + s * 84 + 14, 806, 962, 72, R.MARBLE, { ...o, r: 5 });
    const back = [[-74, 58], [74, 58], [74, 330], [66, 372], [42, 406], [0, 428], [-42, 406], [-66, 372], [-74, 330]].map(([a, b]) => [a * D, FY + b * D]); g.add(plate(back, 18 * D, 2 * D, R.FRESCO, { edge: R.MARBLE, back: false }), T(0, 0, 10 * D)); flat(g, 12 * D, 42 * D, 8 * D, R.GOLD, T(0, FY + (H - 571) * D, 10 * D)); flat(g, 36 * D, 10 * D, 8 * D, R.GOLD, T(0, FY + (H - 567) * D, 10 * D)); S.add(project(g, uv.far, 500, H), T(0, 0, FAR * D)); }
  // kámen pod kadidelnicí; když je otevřený, vede z něj točité schodiště
  { const g = new Mesh(), N = 12, w = TAU / N, first = 5 * PI / 12, q = (r, a, d) => [-r * Math.sin(a) * D, -d * D, r * Math.cos(a) * D]; for (let i = 0; i < N; i++) { const a = first + i * w, d = open ? (i + 1) * 18 : 0, m = i % 2 ? R.MARBLE : R.PORPHYRY, h = open ? -d : 0.6; for (let k = 0; k < 6; k++) { const u = a + w * k / 6, v = a + w * (k + 1) / 6; for (const [r0, r1, M] of [[14, 26, m], [26, 28.4, R.GOLD], [28.4, 90, m], [90, 92.4, R.GOLD], [92.4, hole + 0.5, m]]) face(g, [q(r0, u, -h), q(r1, u, -h), q(r1, v, -h), q(r0, v, -h)], M, [0, 1, 0]); }
      if (open) { const b = a + w; if (i + 1 < N) face(g, [q(14, b, d), q(hole, b, d), q(hole, b, d + 18), q(14, b, d + 18)], R.GREY, [-Math.cos(b), 0, -Math.sin(b)]); else face(g, [q(14, a + w, 18), q(hole, a + w, 18), q(hole, a + w, d), q(14, a + w, d)], R.STONE, [Math.cos(b), 0, Math.sin(b)]); } }
    ring(g, 0, 14 * D, 0.7 * D, R.GOLD, 24); ring(g, 0, 7 * D, 1 * D, R.PORPHYRY, 20); if (open) { g.add(cyl(14 * D, 230 * D, { mat: R.MARBLE, seg: 18 }), T(0, -230 * D, 0)); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU; face(g, [q(hole, a, 0), q(hole, b, 0), q(hole, b, 262), q(hole, a, 262)], R.STONE, [Math.sin(a), 0, -Math.cos(a)]); for (let k = 1; k < 9; k++) face(g, [q(hole - 0.6, a, k * 18), q(hole - 0.6, b, k * 18), q(hole - 0.6, b, k * 18 + 1.6), q(hole - 0.6, a, k * 18 + 1.6)], R.BLACK, [Math.sin(a), 0, -Math.cos(a)]); } const f = new Mesh(); ring(f, 0, hole * D, 0, R.GIALLO, 40); g.add(f, T(0, -260 * D, 0)); }
    S.add(g, T(0, FY, MID * D)); }
  // kruh lebek na točnách s trnem; dokud je tma, nejsou vidět
  if (lit) { const one = skull(open), seat = new Mesh(); seat.add(lathe([[25.5, 0], [25.5, 2], [23, 9], [0, 9]], { seg: 24, mat: R.GIALLO })); { const p = [[0, 8, 21], [0, 1.5, 48], [-8.5, 0, 19], [8.5, 0, 19]]; face(seat, [p[0], p[2], p[1]], R.GOLD, [-1, 1, 0]); face(seat, [p[0], p[1], p[3]], R.GOLD, [1, 1, 0]); face(seat, [p[0], p[3], p[2]], R.GOLD, [0, 0, -1]); }
    more.THORNS.forEach((v, k) => { const a = (k + 0.5) * TAU / 12, M = chain(T(-more.RING * Math.sin(a) * D, FY, (MID + more.RING * Math.cos(a)) * D), rot(-a + (open && v ? PI : 0), 0, 1, 0), scale(D)); S.add(seat, M); S.add(one, mul(M, T(0, 9, 0))); }); }
  // kadidelnice na řetězech přes kladky, na druhém konci závaží
  { const k = C.K * D, foot = FY + up * D, crownY = FLOOR - up - (C.TOP - 8) * C.K, restY = FLOOR - A.HUNG.low - (C.TOP - 8) * C.K, g = censer(C, lit), dark = (q, fade) => (lit ? q : glint(q, fade)); S.add(dark(g, 0.9), chain(T(0, foot, MID * D), scale(k))); const { AXLE, way, pulled, wheel: W } = more, { touch } = way(crownY), { eye: hook } = pulled(crownY, restY);
    for (const s of [-1, 1]) { const p = (x, y) => V(s * x, y, MID); { const c = new Mesh(), y0 = p(0, crownY)[1]; links(c, p(0, crownY), p(touch[0], touch[1]), 0.115, R.SILVER); S.add(dark(c, (v) => 0.7 * Math.max(0, 1 - (v - y0) / 1.7))); } links(S, p(AXLE[0] + W.RUN, AXLE[1]), p(AXLE[0] + W.RUN, hook - 6), 0.115, R.SILVER);
      const q = new Mesh(); q.add(torus(27, 4.5, { mat: R.WOOD, seg: 34, sides: 8 }), FLIP); q.add(torus(W.RUN, 2.6, { mat: R.SILVER, seg: 34, sides: 6, arc: PI }), rot(-PI / 2, 1, 0, 0)); q.add(cyl(8, 20, { mat: R.IRON, seg: 14 }), chain(T(0, 0, -10), FLIP)); for (let i = 0; i < W.SPOKES; i++) { const a = i * TAU / W.SPOKES + 0.4; q.add(rod([0, 0, 0], [Math.cos(a) * 25, Math.sin(a) * 25, 0], 3.2, { mat: R.WOOD, seg: 6 })); } for (const z of [-12.5, 12.5]) flat(q, 9, 50, 3, R.IRON, T(0, 21, z)); flat(q, 13, 9, 30, R.IRON, T(0, 43, 0)); q.add(torus(7, 2, { mat: R.IRON, seg: 16, sides: 6 }), chain(T(0, 53, 0), FLIP)); S.add(q, chain(T(...p(...AXLE)), scale(D)));
      const w = new Mesh(), prof = W.LOAD.flatMap(([id, L]) => L.map(([r, h]) => [r, h, id === 'kl-k' ? R.STONE : R.IRON])); w.add(lathe(prof, { seg: 26, mat: R.STONE })); w.add(torus(6.5, 1.8, { mat: R.IRON, seg: 16, sides: 6 }), chain(T(0, W.LOOP, 0), FLIP)); S.add(w, chain(T(...p(AXLE[0] + W.RUN, hook + W.LOOP)), scale(D))); } }
  // okénko, kterým svítí měsíc, a jeho světlo
  const f = 2.5 / 7 * PI / 2, moon = V(500 * Math.cos(f), FLOOR - SH - 500 * Math.sin(f), MID), n = [-Math.cos(f), -Math.sin(f), 0]; { const g = new Mesh(), Z = [0, 0, 1], M = basis(moon, Z, cross(n, Z), n); g.add(torus(46 * D, 9 * D, { mat: R.GREY, seg: 34, sides: 8 }), FLIP); { const m = new Mesh(); ring(m, 0, 40 * D, 0, R.MOON, 28); g.add(m, chain(T(0, 0, 3 * D), FLIP)); } flat(g, 80 * D, 4 * D, 4 * D, R.BLACK, T(0, 0, 5 * D)); flat(g, 4 * D, 80 * D, 4 * D, R.BLACK, T(0, 0, 5 * D)); O.add(g, M); }
  const cup = V(0, FLOOR - up - 118, MID), ax = norm(sub(cup, moon)), hit = moon.map((v, i) => v + ax[i] * (moon[1] - FY) / -ax[1]), away = moon.map((v, i) => v - ax[i] * 571 * D), ray = { a: moon, b: hit.map((v, i) => v + ax[i] * 0.3), w0: 47 * D, w1: 138 * D, col: [0.84, 0.88, 1] };
  const base = { sun: 0, win: 0, box: [[-500 * D, FY, FAR * D], [500 * D, FY + H * D, P.e]], conch: [0, FY + 3, FAR * D + 2, 3], light: [[-4.3, FY + 3.1, -2.4], [4.3, FY + 3.1, -2.4]], flames, boxes: [...[-1, 1].flatMap((s) => [[s * 475 * D, FY + 0.7, 0, 0.55], [25 * D, 0.7, 14, 0]]), [0, FY, (FAR + 54) * D, 0.5], [126 * D, 36 * D, 54 * D, 0]] };
  if (!lit) return { ...base, gild: 0, dim: 0.02, tone: [0.5, 0.66, 1.25], lamp: away, aim: ax.map((v) => -v), cone: [Math.cos(0.057), Math.cos(0.03)], lampCol: [0.72, 0.84, 1.2], lampK: 15, shade: 0.2, fill: [0, 0], rays: [{ ...ray, k: 0.5 }] };
  const glow = open ? { lamp: [0.15, FY - 130 * D, MID * D + 0.5], aim: [0, 1, 0], cone: [-3, -2], lampCol: [1, 0.66, 0.26], lampK: 0.2, rays: [{ ...ray, k: 0.12 }] } : { lamp: [cup[0], cup[1] - 0.2, cup[2]], aim: [0, 1, 0], cone: [-3, -2], lampCol: [1, 0.62, 0.32], lampK: 0.4, rays: [{ ...ray, k: 0.12 }] };
  return { ...base, gild: 0.1, dim: 0.74, tone: [1.69, 1.91, 2.76], candCol: [1.11, 0.87, 0.71], ...glow, smoke: { p: V(0, FLOOR - up - 246 * C.K, MID), h: 4.6 }, embers: { p: cup, s: 1.5 } };
}
function censer(C, lit) { // stříbrná kadidelnice jako gotická věž, měřítko a počátek jako v js/censer.js
  const g = new Mesh(), hot = lit ? R.EMBER : R.BLACK, SV = R.SILVER, n = C.SIDES, face8 = (r, k) => [r * Math.cos(PI / n), k * TAU / n], put = (q, r, h, k) => { const [d, a] = face8(r, k); g.add(q, chain(rot(a, 0, 1, 0), T(0, h, d))); };
  g.add(lathe([...C.BOWL, [70, 116], [66, 108], [0, 104]], { seg: 44, mat: SV })); g.add(lathe([[60, 116], ...C.LID, [70, 133], [0, 133]], { seg: 44, mat: SV })); const pr = (r0, h0, r1, h1) => facet([[r0, h0], [r1, h1]], n, SV); g.add(pr(C.TOWER.r, C.TOWER.from, C.TOWER.r, C.TOWER.to)); g.add(facet([[C.TOWER.r + 4, 180], [C.TOWER.r + 4, 186], [C.ROOF[0][0], 186]], n, SV)); g.add(pr(C.ROOF[0][0], C.ROOF[0][1], C.ROOF[1][0], C.ROOF[1][1])); g.add(facet([[C.LAMPA.r + 3, 217], [C.LAMPA.r + 3, 221], [C.LAMPA.r, 221], [C.LAMPA.r, 246], [C.SPIRE[0][0], 246], [C.SPIRE[1][0], C.SPIRE[1][1]]], n, SV)); g.add(lathe(C.KNOB.map(([r, h]) => [r, h]), { seg: 14, mat: SV })); g.add(lathe(C.PLATE, { seg: 30, mat: SV })); g.add(torus(8, 2.6, { mat: SV, seg: 20, sides: 7 }), chain(T(0, C.TOP - 6, 0), FLIP));
  const arch = (w, h, k = 8) => [[-w, 0], [w, 0], ...Array.from({ length: k + 1 }, (_, i) => { const t = i / k; return [w * (1 - t) * (1 + 0.55 * t), h * (0.62 + 0.38 * Math.sin(t * PI / 2))]; }), ...Array.from({ length: k }, (_, i) => { const t = (k - 1 - i) / k; return [-w * (1 - t) * (1 + 0.55 * t), h * (0.62 + 0.38 * Math.sin(t * PI / 2))]; })];
  for (let k = 0; k < n; k++) { put(plate(arch(14, 40), 1.6, 0, hot), C.TOWER.r, 139, k); put(rod([0, 0, 1], [0, 38, 1], 1.1, { mat: SV, seg: 5 }), C.TOWER.r, 139, k); put(rod([-14, 21, 1], [14, 21, 1], 1.1, { mat: SV, seg: 5 }), C.TOWER.r, 139, k); put(plate([[-28, 0], [28, 0], [0, 27]], 4, 0.8, SV), C.TOWER.r + 3, 181, k); put(ball(3.8, { mat: hot, seg: 8 }), C.TOWER.r + 4, 189, k); put(plate(arch(5.4, 18, 5), 1.2, 0, hot), C.LAMPA.r, 224, k);
    const a = (k + 0.5) * TAU / n, r = C.TOWER.r - 3; g.add(facet([[7, 168], [7, 201], [0.1, 222]], 4, SV), chain(rot(a, 0, 1, 0), T(0, 0, r))); g.add(ball(1, { mat: hot, seg: 9 }), chain(rot(k * TAU / n + PI / 16, 0, 1, 0), T(0, 88, 79), scale(8, 8, 2.4))); }
  for (let k = 0; k < 16; k++) { const a = k * PI / 8; g.add(tube(C.BOWL.slice(7, 12).map(([r, h]) => [Math.sin(a) * (r + 0.4), h, Math.cos(a) * (r + 0.4)]), 1.3, { mat: SV, sides: 5 })); }
  for (let k = 0; k < 4; k++) { const a = (k + 0.5) * PI / 2, p = (r, h) => [Math.sin(a) * r, h, Math.cos(a) * r]; links(g, p(92, 113), p(35, 434), 8.6, SV); g.add(ball(5, { mat: SV, seg: 10 }), T(...p(91, 110))); } links(g, [0, 325, 0], [0, 434, 0], 7.6, SV); return g;
}

// ---------- kaple ----------
// Šest křídel z ohně. Pera jsou tatáž jako v kreslené místnosti (cesty ze js/items.js), jen rozprostřená do prostoru; uv = vzdálenost od srdce a krycí peří
function fireWings(wing, C) {
  const g = new Mesh(), at = ([x, y], z) => { const d = Math.hypot(x - 320, y - 330); return g.vert([(x - 320) * D, (C + 330 - y) * D, (z - d * d * 0.00055) * D], [0, 0, 1], [d / 268, z > 0 ? 1 : 0], R.FIRE); };
  const feather = (path, z) => { const p = path.match(/-?[\d.]+/g).map(Number), P = Array.from({ length: 7 }, (_, i) => [p[2 * i], p[2 * i + 1]]), n = 9, c = (a, b, e, d, t) => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * e[k] + t ** 3 * d[k]);
    for (const m of [0, 1]) { const pt = (q) => at(m ? [640 - q[0], q[1]] : q, z); let a = null, b = null; for (let i = 0; i <= n; i++) { const t = i / n, u = pt(c(P[0], P[1], P[2], P[3], t)), v = pt(c(P[6], P[5], P[4], P[3], t)); if (a !== null) for (const [x, y, w] of [[a, b, v], [a, v, u]]) { g.tri(x, y, w); g.tri(x, w, y); } a = u; b = v; } } };
  [[288, 366, 118, 190, { n: 6, fan: 11, w: 14, bend: -18 }], [286, 330, 188, 258, { n: 8, fan: -8, w: 15, bend: 26 }], [300, 300, 249, 262, { n: 7, fan: -8, w: 15, bend: 24 }]].forEach(([x, y, a, l, o], k) => { const [far, near] = wing(x, y, a, l, o); far.split('M').filter(Boolean).forEach((p, i) => feather(p, -34 + k * 4 + i * 0.3)); near.split('M').filter(Boolean).forEach((p, i) => feather(p, 1 + k * 0.6 + i * 0.05)); });
  return g;
}
function chapel(S, O, pic, P, view) {
  const { uv, A, more } = pic, { S: SH, H, BAY, ROSE, VAULT } = A, lit = view === 'ohen', flames = []; let glass = null; const y = (v) => FY + (SH - v) * D, E = more.relic;
  const { end, arc } = shell(O, pic, { S: SH, H, e: P.e, ribs: [28, 430, 860, 1290], rib: 28, stone: R.MARBLE, mid: VAULT.c - 500 });
  const pillar = (() => { const h = SH * D, r = 15 * D, g = column(h, r, R.MARBLE, { cap: R.GOLD, seg: 14, twist: 4, low: true }), y0 = r * 1.4, y1 = h - r * 2.7, n = 46; for (const [k, m, w] of [[0, R.ROSSOG, 0.42], [PI, R.GOLD, 0.24]]) g.add(tube(Array.from({ length: n + 1 }, (_, i) => { const a = k + i / n * TAU * 7; return [Math.cos(a) * r * 0.98, y0 + (y1 - y0) * i / n, Math.sin(a) * r * 0.98]; }), r * w, { mat: m, sides: 5 })); return g; })();
  const post = () => { const g = new Mesh(); g.add(cyl(6 * D, 152 * D, { mat: R.MARBLE, seg: 12 }), T(0, 9 * D, 0)); flat(g, 20 * D, 9 * D, 16 * D, R.GOLD, T(0, 4.5 * D, 0)); g.add(facet([[6.5, 160], [12, 172], [12, 176], [0, 176]], 4, R.GOLD, PI / 4), scale(D)); return g; }, folds = (g, S0, x0, x1, X0) => { const n = Math.max(1, Math.round((x1 - x0) / 108)), s = (x1 - x0) / n, k = n * 8, row = (v, a) => Array.from({ length: k + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / k; return [(x - X0) * D, FY + (S0 - v) * D, (6 + a * Math.cos((x - x0) / s * TAU * 2)) * D]; }); g.add(skin([row(590, 5.5), row(470, 4), row(374, 2)], R.FRESCO, { close: false, flip: true })); };
  for (const s of [-1, 1]) {
    const { X, M } = side(s), g = new Mesh(), far = end - FAR, a = Math.min(X(0), X(far)), b = Math.max(X(0), X(far)), old = s < 0 ? LONG - 1240 : 0; wall(g, a * D, b * D, FY, y(0), 0, [], R.FRESCO);
    slab(g, SH, a, b, 8, 58, 7, R.PORPHYRY); for (const v of [8, 53]) slab(g, SH, a, b, v, v + 5, 11, R.GOLD, { front: R.GOLD, r: 0 }); slab(g, SH, a, b, 342, 366, 6, R.MARBLE); slab(g, SH, a, b, 596, 640, 15, R.MARBLE); folds(g, SH, Math.max(a, old), Math.min(b, old + 1240), 0); if (b - a > 1240) folds(g, SH, s < 0 ? a : 1240, s < 0 ? old : b, 0);
    const p = post(); for (let i = 0; i * BAY < far; i++) for (const k of [29, 211, 218, 400]) { const d = i * BAY + k; if (d < far - 10) g.add(p, T(X(d) * D, y(334), 5 * D)); } for (let d = 0; d < far - 20; d += BAY) g.add(pillar, T(X(d) * D, FY, 24 * D)); S.add(project(g, uv[s < 0 ? 'left' : 'right'], 0, SH), M);
  }
  // zadní stěna: rozeta, pět výklenků, schránka uprostřed, stupeň a oltář
  { const g = new Mesh(), o = { X0: 500 }, v0 = H - SH, y1 = (v) => FY + (H - v) * D; slab(g, H, 0, 1000, v0 + 8, v0 + 58, 7, R.PORPHYRY, o); for (const v of [8, 53]) slab(g, H, 0, 1000, v0 + v, v0 + v + 5, 11, R.GOLD, { ...o, front: R.GOLD, r: 0 }); slab(g, H, 0, 1000, v0 + 342, v0 + 366, 6, R.MARBLE, o); slab(g, H, 0, 1000, v0 + 596, v0 + 640, 15, R.MARBLE, o); folds(g, SH, 0, 1000, 500);
    const p = post(); for (let i = 0; i < 5; i++) for (const k of [0, 180]) g.add(p, T((32 + i * 189 + k - 500) * D, y1(v0 + 334), 5 * D)); for (const s of [-1, 1]) g.add(pillar, T(s * 478 * D, FY, 24 * D));
    const c = [(ROSE[0] - 500) * D, y1(ROSE[1]), 0], loop = (r, z) => Array.from({ length: 65 }, (_, i) => { const a = i / 64 * TAU; return [c[0] + Math.cos(a) * r * D, c[1] + Math.sin(a) * r * D, z * D]; }), L = [loop(ROSE[2], 1), loop(ROSE[2], 16), loop(ROSE[2] + 35, 16), loop(ROSE[2] + 35, 0)]; for (let i = 0; i < 3; i++) g.add(skin([L[i], L[i + 1]], R.FRESCO, { close: false }));
    g.add(tube([...arc.map((q) => [q.X * D, FY + (FLOOR - q.Y) * D, 6 * D]), ...arc.slice(0, -1).reverse().map((q) => [-q.X * D, FY + (FLOOR - q.Y) * D, 6 * D])], 9 * D, { mat: R.GOLD, sides: 6 })); project(g, uv.far, 500, H);
    if (uv.rose) { const q = new Mesh(), r = ROSE[2]; face(q, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return [c[0] + Math.cos(a) * r * D, c[1] + Math.sin(a) * r * D, 4 * D]; }), lit ? R.STAINED : R.BLACK, [0, 0, 1], Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return uv.rose(196 + 188 * Math.cos(a), 196 - 188 * Math.sin(a)); })); g.add(q); }
    if (lit) for (const s of [-1, 1]) { const w = 77 * D, h = 236 * D; g.add(card(w, h, [0, 0, 1, 1], R.BLUEG), chain(T(s * w, y1(v0 + 82) - h / 2, 5 * D), rot(s * 0.9, 0, 1, 0), T(s * w / 2, 0, 0))); }
    S.add(g, T(0, 0, FAR * D)); }
  { const q = (X, Y, Z) => V(X, Y, FAR + Z), t = 34; face(S, [q(-300, FLOOR - t, 0), q(300, FLOOR - t, 0), q(300, FLOOR - t, 190), q(-300, FLOOR - t, 190)], R.POLISHED, [0, 1, 0], [[0, 0], [600, 0], [600, 190], [0, 190]].map((p) => uv.step(...p))); face(S, [q(-300, FLOOR, 190), q(300, FLOOR, 190), q(300, FLOOR - t, 190), q(-300, FLOOR - t, 190)], R.FRESCO, [0, 0, 1], [[0, 34], [600, 34], [600, 0], [0, 0]].map((p) => uv.rise(...p))); for (const s of [-1, 1]) face(S, [q(s * 300, FLOOR, 0), q(s * 300, FLOOR, 190), q(s * 300, FLOOR - t, 190), q(s * 300, FLOOR - t, 0)], R.MARBLE, [s, 0, 0]);
    flat(S, 360 * D, 152 * D, 90 * D, R.MARBLE, T(...q(0, FLOOR - t - 76, 47))); S.add(roundBox(396 * D, 26 * D, 112 * D, 1.5 * D, { mat: R.CREAM, n: 1 }), T(...q(0, FLOOR - t - 163, 54))); for (const [a, b, c, d, z] of [[21, 379, 175, 27, 93], [5, 395, 25, 1, 110.5]]) face(S, [q(a - 200, FLOOR - t - 176 + c, z), q(b - 200, FLOOR - t - 176 + c, z), q(b - 200, FLOOR - t - 176 + d, z), q(a - 200, FLOOR - t - 176 + d, z)], R.FRESCO, [0, 0, 1], [[a, c], [b, c], [b, d], [a, d]].map((p) => uv.altar(...p))); }
  // tři páry svícnů
  { const k = 4.64 / 6.7, st = candlestick(6.6), wx = wax(null, 1.22); for (const [n, z] of [-600, -330, -40].entries()) for (const s of [-1, 1]) { const w = `s${s < 0 ? 'l' : 'p'}${n}`, M = chain(T(s * 415 * D, FY, z * D), scale(k)); S.add(st, mul(M, scale(1, 1.03, 1))); S.add(wx, mul(M, T(0, 6.18, 0))); flames.push({ p: into(M, [0, 6.26, 0]), s: 0.72, o: 0.95, w, lit, on: lit && !snuffed.has(w) ? 1 : 0, l: s < 0 ? 0 : 1 }); } }
  // relikviář: osmiboký podstavec, zlatá monstrance s paprsky a v ní místo pro srdce
  { const g = new Mesh(); g.add(facet([[66, 0], [66, 11], [54, 11], [47, 18], [46, 18], [46, 92], [47, 92], [60, 101], [60, 112], [0, 112]], 8, R.MARBLE)); for (let k = 0; k < 8; k++) { const M = chain(rot(k * PI / 4, 0, 1, 0), T(0, 55, 46 * Math.cos(PI / 8) + 0.2)); g.add(plate([[-11, -30], [11, -30], [11, 30], [-11, 30]], 1.6, 0.4, k % 2 ? R.PORPHYRY : R.VERDE), M); g.add(plate([[0, -14], [6.5, 0], [0, 14], [-6.5, 0]], 2.6, 0.5, R.GOLD), M); }
    g.add(lathe(E.FOOT, { seg: 34, mat: R.GOLD })); const cc = (L) => { let a = 0; for (let i = 0; i < L.length; i++) { const [p, q] = [L[i], L[(i + 1) % L.length]]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0 ? L : [...L].reverse(); }; for (const r of E.RAYS) g.add(plate(cc(r), 7, 1.2, R.GOLD), T(0, 0, -5.5)); g.add(plate(cc(E.CROSS), 8, 1.4, R.GOLD)); g.add(plate(cc(E.HOLE), 2, 0, R.PORPHYRY, { back: R.GOLD }), T(0, 0, -11));
    const F = cc(E.FRAME), I = cc(E.HOLE), w = [[F, -12], [F, 10], [F.map(([a, b], i) => [a * 0.94 + I[i][0] * 0.06, b * 0.94 + I[i][1] * 0.06]), 12.5], [I.map(([a, b], i) => [a * 0.9 + F[i][0] * 0.1, b * 0.9 + F[i][1] * 0.1]), 12.5], [I, 10], [I, -12]].map(([L, z]) => [...L, L[0]].map(([a, b]) => [a, b, z])); g.add(skin(w, R.GOLD, { close: false, flip: true })); E.BEADS.filter((_, i) => i % 3 === 0).forEach(([a, b]) => g.add(ball(3.2, { mat: R.CREAM, seg: 8 }), T(a, b, 12)));
    if (lit) { const L = cc(E.HOLE).map(([a, b]) => [a * 0.9, E.C + (b - E.C) * 0.9]); g.add(plate(L, 26, 9, R.HEART), T(0, 0, 2)); glass = fireWings(more.wing, E.C); }
    S.add(lit ? g : glint(g, 1), chain(T(0, FY, MID * D), scale(D))); }
  // trnová koruna na podušce ve schránce
  if (lit) { const g = new Mesh(); [[0, 0], [2.1, 0.1], [4.2, -0.12]].forEach(([a, b], i) => g.add(torus(35 + i * 1.5, 3.2, { mat: R.WOOD2, seg: 30, sides: 6 }), chain(T(0, i * 4 - 4, 0), rot(a, 0, 1, 0), rot(0.12 + b, 1, 0, 0)))); for (let i = 0; i < 26; i++) { const a = i * 2.4, u = Math.sin(i * 5.3) * 0.9, r = 37, p = [Math.cos(a) * r, Math.sin(i * 3.1) * 5, Math.sin(a) * r]; g.add(rod(p, [p[0] * (1 + 0.32 * u), p[1] + 11 * Math.cos(i * 1.9), p[2] * (1 + 0.32 * u)], 1.3, { mat: R.WOOD2, seg: 5 })); } S.add(g, chain(T(0, FY + 418 * D, (FAR + 48) * D), rot(0.42, 1, 0, 0), scale(D))); }
  const h = V(0, FLOOR - E.C, MID), ray = { a: [0, FY + H * D * 0.985, MID * D - 0.35], b: [0, FY, MID * D - 0.35], w0: 50 * D, w1: 200 * D, col: [0.86, 0.9, 1] }, lampY = FY + 1677 * D, base = { sun: 0, win: 0, box: [[-500 * D, FY, FAR * D], [500 * D, FY + H * D, P.e]], conch: [0, FY + 4, FAR * D + 1.5, 4], light: [[-4.2, FY + 4.6, -3.6], [4.2, FY + 4.6, -3.6]], flames, boxes: [[0, FY + 0.6, MID * D, 0.8], [52 * D, 0.6, 52 * D, 0], [0, FY, (FAR + 95) * D, 0.5], [300 * D, 34 * D, 95 * D, 0]] };
  if (!lit) return { ...base, gild: 0, dim: 0.018, tone: [0.75, 0.82, 1.1], fill: [0, 0], lamp: [0, lampY, MID * D], aim: [0, 1, 0], cone: [Math.cos(0.128), Math.cos(0.075)], lampCol: [0.98, 0.98, 1.08], lampK: 5.5, rays: [{ ...ray, k: 0.55 }] };
  return { ...base, glass: glass && { mesh: glass, at: V(0, FLOOR, MID) }, gild: 0.6, dim: 0.95, tone: [1.11, 1.31, 2.27], candCol: [0.87, 0.7, 0.6], lamp: [h[0], h[1] + 1.1, h[2] + 1.7], aim: [0, 1, 0], cone: [-3, -2], lampCol: [1, 0.66, 0.34], lampK: 0.42, fire: [{ p: [h[0], h[1] + 0.33, h[2] + 0.3], s: 0.7, h: 1.4, a: 1, seed: 3 }], embers: { p: [h[0], h[1], h[2] - 0.6], s: 2.4, a: 0.2 }, rays: [{ ...ray, k: 0.14 }] };
}

// Postaví místnost i (0 = krypta, 1 = kaple) tak, jak právě vypadá: view = noc, dym, schody / tma, ohen
export function build(i, pic, P, view) {
  DETAIL.k = 0.68; try { const S = new Mesh(), O = new Mesh(), o = (i ? chapel : crypt)(S, O, pic, P, view); return { static: S, outer: O, boxes: [], ...o }; } finally { DETAIL.k = 1; }
}
// Co se z kreslených místností ještě hodí: tvary kadidelnice, kladek, lebek a relikviáře
export async function prepare(i, small, again) {
  if (again) delete cache[i + (small ? 'm' : '')]; // plátno se po nahrání do grafické karty zahazuje
  const pic = await paintings(i, small); if (!pic.more) pic.more = i ? await Promise.all([import('../reliquary.js?v=77'), import('../items.js?v=77')]).then(([r, w]) => ({ relic: r.SHAPE, wing: w.wing })) : await Promise.all([import('../censer.js?v=77'), import('../pulleys.js?v=77'), import('../skulls.js?v=77'), import('../crown.js?v=77')]).then(([c, p, s, t]) => ({ censer: c.SHAPE, HOLE: c.HOLE, AXLE: p.AXLE, way: p.way, pulled: p.pulled, wheel: p.SHAPE, RING: s.RING, THORNS: t.THORNS }));
  return pic;
}
