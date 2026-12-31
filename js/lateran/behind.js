// Schizma – krypta a kaple za dveřmi na klíč, postavené doopravdy: jsou vidět škvírou pootevřených dveří, hráč do nich vejde pěšky a všechno v nich zůstává ve 3D.
// Rozměry, malby na stěnách i to, co se v nich dá dělat, jsou z kreslených místností (js/crypt.js, js/chapel.js); co se v nich děje, hraje js/lateran/inside.js.
import { DETAIL, Mesh, lathe, cyl, ball, rod, tube, plate, torus, skin, roundBox, triangulate } from './shapes.js?v=81';
import { chain, cross, norm, sub, mul, trans as T, rot, scale } from './mat.js?v=81';
import { R, DRAWN as D, FY, at, flat, column, candlestick, wax, archivolt, wall, recess, wing } from './nave.js?v=81';
import { svg, rect, FLOOR, MID, FAR, snuffed } from '../space.js?v=81';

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
  for (const [, f, v] of (get('transform') || '').matchAll(/(\w+)\(([^)]*)\)/g)) { const n = v.split(/[ ,]+/).map(Number); if (f === 'rotate') x.rotate(n[0] * PI / 180); else if (f === 'scale') x.scale(n[0], n[1] ?? n[0]); else x.translate(n[0], n[1] || 0); }
  x.font = `700 ${size}px Cinzel, serif`; x.fillStyle = get('fill') || color || '#2b2019'; const w = x.measureText(t).width; x.translate(+get('x') || 0, +get('y') || 0); if (long) x.scale(long / w, 1); x.fillText(t, get('text-anchor') === 'middle' ? -w / 2 : 0, 0); x.restore();
}
// list: { n: { src, x, y, w, h, turn, box: odkud z kresby se vezme výřez, k: kolikrát podrobněji } } v jednotkách kresby; vrátí plátno a pro každou malbu funkci (místo na malbě) → místo na plátně
async function canvasOf(list, defs, W, H, q) {
  const c = document.createElement('canvas'), uv = {}, inner = defs.replace(/^\s*<svg[^>]*>|<\/svg>\s*$/g, ''); c.width = Math.ceil(W * q); c.height = Math.ceil(H * q); const x = c.getContext('2d');
  for (const [n, p] of Object.entries(list)) {
    const k = p.k || 1, [bx, by] = p.box || [0, 0], words = [], src = typeof p.src === 'string' ? p.src.replace(/<text([^>]*)>([^<]*)<\/text>/g, (m, a, t) => { words.push([a, t]); return ''; }) : null;
    const img = src ? await load(p.raw ? src : 'data:image/svg+xml,' + encodeURIComponent(src.replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bx} ${by} ${p.w} ${p.h}" width="${Math.ceil(p.w * q * k)}" height="${Math.ceil(p.h * q * k)}">${LOOK}${inner}`))) : null; await rest();
    x.save(); x.scale(q, q); x.translate(p.x, p.y); if (p.turn) { x.translate(0, p.w); x.rotate(-PI / 2); } x.scale(k, k); x.beginPath(); x.rect(0, 0, p.w, p.h); x.clip(); if (img) x.drawImage(img, 0, 0, p.w, p.h); x.translate(-bx, -by); for (const w of words) write(x, ...w); x.restore();
    uv[n] = p.turn ? (X, Y) => [(p.x + Y) / W, 1 - (p.y + p.w - X) / H] : (X, Y) => [(p.x + X * k) / W, 1 - (p.y + Y * k) / H];
  }
  return { canvas: c, uv };
}
const stack = (strips) => { let y = 0, out = ''; for (const [s, h] of strips) { out += s.replace('<svg ', `<svg y="${y.toFixed(2)}" `); y += h; } return svg(LONG, Math.ceil(y), out); }; // pruhy klenby pod sebe, vrchol nahoře

const cache = {}; // namalováno jednou, stavět se může víckrát (telefon na šířku, ztracená grafika)
export function paintings(i, small) { return (cache[i + (small ? 'm' : '')] ||= paint(i, small)); }
async function paint(i, small) {
  const A = (await (i ? import('../chapel.js?v=81') : import('../crypt.js?v=81'))).paint, q = small ? 0.5 : i ? 0.9 : 1, G = 6, { S, H } = A, N = i ? A.VAULT.N : A.N, at = i ? A.VAULT.at : A.at, strips = [];
  for (let k = N - 1; k >= 0; k--) { const [a, b] = at(k), [c, d] = at(k + 1), h = Math.hypot(a - c, b - d); strips.push([A.sky(LONG, h, true, k), h]); } const up = Math.ceil(strips.reduce((a, s) => a + s[1], 0)), X2 = LONG + G;
  const list = { left: { src: A.sideWall(true, LONG, true), x: 0, y: 0, w: LONG, h: S }, right: { src: A.sideWall(false, LONG, true), x: 0, y: S + G, w: LONG, h: S }, floor: { src: A.floor(LONG), x: 0, y: 2 * (S + G), w: 1000, h: LONG, turn: true }, far: { src: A.farWall(true), x: X2, y: 0, w: 1000, h: H }, vault: { src: stack(strips), x: X2, y: H + G, w: LONG, h: up } };
  if (!i) list.ring = { src: A.floor(LONG), box: [252, MID - FAR - 248], w: 496, h: 496, k: 2, x: X2 + 1000 + G, y: 0 }; // kruh lebek si hráč prohlíží zblízka
  if (i) { const glass = getComputedStyle(document.documentElement).getPropertyValue('--glass-rose').match(/url\("(.*)"\)/s), X3 = X2 + 1000 + G;
    list.altar = { src: A.altar(), x: X3, y: 0, w: 400, h: 176 }; list.step = { src: svg(600, 190, rect(0, 0, 600, 190, '#e2d6bd') + `<g transform="translate(14 0)">${rect(0, 0, 572, 176, 'url(#rm-q)')}</g>`), x: X3, y: 176 + G, w: 600, h: 190 }; list.rise = { src: svg(600, 34, rect(0, 0, 600, 34, '#efe6d2') + `<g transform="translate(0 8)">${rect(8, 0, 584, 20, 'url(#rm-t)')}</g>`), x: X3, y: 372 + G, w: 600, h: 34 };
    for (const j of [0, 1]) for (const [n, back] of [['lic', false], ['rub', true]]) { const l = A.leaf(!j, back); list[n + j] = { ...l, k: 2, x: X3 + 606 + j * (2 * l.w + G), y: back ? 2 * l.h + G : 0 }; }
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
const basis = (o, x, y, z) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1]);
// Malba se na reliéf promítne zepředu: každý bod dostane kus malby, před kterým stojí
function project(g, uv, X0, S) { for (let k = 0; k < g.v.length; k += 10) if (g.v[k + 8] === R.FRESCO) [g.v[k + 6], g.v[k + 7]] = uv(g.v[k] / D + X0, S - (g.v[k + 1] - FY) / D); return g; }
// Kvádr vystupující ze stěny: líc nese malbu, boky jsou z kamene; x a v = místo na malbě (v shora), S = její výška
const slab = (g, S, x0, x1, v0, v1, d, m, { z = 0, front = R.FRESCO, r = 1.5, X0 = 0 } = {}) => { const w = Math.abs(x1 - x0) * D, h = Math.abs(v1 - v0) * D; g.add(roundBox(w, h, d * D, Math.min(Math.max(r, 0.6) * D, w / 2.1, h / 2.1, d * D / 2.1), { mat: m, face: (i) => (i === 3 ? front : m), n: 1 }), T(((x0 + x1) / 2 - X0) * D, FY + (S - (v0 + v1) / 2) * D, (z + d / 2) * D)); };
const ring = (g, r0, r1, y, m, n = 48) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, p = (r, t) => [Math.sin(t) * r, y, Math.cos(t) * r]; face(g, [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], m, [0, 1, 0]); } };
// Řetěz z oválných ok, střídavě natočených; tied = drží na místě p a oka mají pořád stejnou rozteč, druhý konec mizí na kladce
function links(g, p, q, size, m, tied = false) { const to = sub(q, p), L0 = Math.hypot(...to), n = Math.max(1, (tied ? Math.ceil : Math.round)(L0 / (size * 1.5))), L = tied ? n * size * 1.5 : L0, d = to.map((v) => v * L / L0), z = norm(d), a = norm(cross(Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], z)), b = cross(z, a), one = torus(size * 0.5, size * 0.13, { mat: m, seg: 7, sides: 4 }); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, o = p.map((v, k) => v + d[k] * t); g.add(one, mul(i % 2 ? basis(o, a, b, z) : basis(o, b, a.map((v) => -v), z), scale(0.8, 1, 1.75))); } }

// Plášť: podlaha, zadní stěna a klenba, všechno až k prahu (e). ribs = kde jsou pasy klenby
function shell(O, pic, { S, H, e, hole = 0, ribs, rib, deep = 9, stone, mid, niche = null }) {
  const { uv, up, at } = pic, top = FLOOR - S, end = Math.min(e / D, FAR + LONG - 2), n = 16, N = pic.N;
  const ground = (L, ring) => face(O, L.map(([X, Z]) => V(X, FLOOR, Z)), R.POLISHED, [0, 1, 0], L.map(([X, Z]) => (ring ? uv.ring(X + 248, Z - MID + 248) : uv.floor(X + 500, Z - FAR))));
  if (!hole) ground([[-500, FAR], [500, FAR], [500, end], [-500, end]]);
  else { const b = 240, a = MID - b, c = MID + b, P = (k, r) => [Math.sin(k) * r, MID + Math.cos(k) * r], sq = (k) => P(k, b / Math.max(Math.abs(Math.sin(k)), Math.abs(Math.cos(k)))); ground([[-500, FAR], [500, FAR], [500, a], [-500, a]]); ground([[-500, a], [-b, a], [-b, c], [-500, c]]); ground([[b, a], [500, a], [500, c], [b, c]]); ground([[-500, c], [500, c], [500, end], [-500, end]]); for (let i = 0; i < 48; i++) { const k = i / 48 * TAU, l = (i + 1) / 48 * TAU; ground([P(k, hole), P(l, hole), sq(l), sq(k)], true); } }
  // oblouk klenby: body levé půlky od paty k vrcholu; mid = střed oblouku
  const arc = Array.from({ length: n + 1 }, (_, i) => { const f = i / n, [X0, Y0] = at(0), [X1, Y1] = at(N), a0 = Math.atan2(Y0 - top, X0 - mid), a1 = Math.atan2(Y1 - top, X1 - mid), r = Math.hypot(X0 - mid, Y0 - top), a = (a0 > 0 ? a0 : a0 + TAU) + ((a1 > 0 ? a1 : a1 + TAU) - (a0 > 0 ? a0 : a0 + TAU)) * f; return { X: mid + r * Math.cos(a), Y: top + r * Math.sin(a), n: [-Math.cos(a), Math.sin(a)], f }; });
  const strip = (s, i, z0, z1, off, m = R.FRESCO) => { const p = arc[i], q = arc[i + 1], pt = (w, z) => { const v = V(-s * (w.X + w.n[0] * off), w.Y - w.n[1] * off, z); return v; }, nn = (w) => [-s * w.n[0], w.n[1], 0], tex = (w, z) => uv.vault(LONG - (z - FAR), up * (1 - w.f)), z2 = z1 ?? end; face(O, [pt(p, z0), pt(p, z2), pt(q, z2), pt(q, z0)], m, nn(p).map((v, k) => v + nn(q)[k]), [tex(p, z0), tex(p, z2), tex(q, z2), tex(q, z0)], [nn(p), nn(p), nn(q), nn(q)]); };
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { strip(s, i, FAR, null, 0);
    for (const d of ribs) { const z = FAR + d; if (z + rib > end) continue; strip(s, i, z - rib, z + rib, deep); for (const w of [-1, 1]) { const p = arc[i], q = arc[i + 1], k = (u, o) => V(-s * (u.X + u.n[0] * o), u.Y - u.n[1] * o, z + w * rib); face(O, [k(p, 0), k(p, deep), k(q, deep), k(q, 0)], stone, [0, 0, w]); } } }
  const edge = [[-500, FLOOR], [500, FLOOR], ...arc.map((p) => [-p.X, p.Y]), ...arc.slice(0, -1).reverse().map((p) => [p.X, p.Y])]; const back = (L) => face(O, L.map(([X, Y]) => V(X, Y, FAR)), R.FRESCO, [0, 0, 1], L.map(([X, Y]) => uv.far(X + 500, Y - FLOOR + H)));
  if (!niche) back(edge); else { // zeď se rozřeže kolem obdélníku a ten se vyplní až k obrysu výklenku
    const { L, x0, x1, y0, y1, cx } = niche, cut = (P, f) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], a = f(p), b = f(q), o = a >= 0 ? [p] : []; if (a >= 0 !== b >= 0) { const t = a / (a - b); o.push(p.map((v, k) => v + (q[k] - v) * t)); } return o; }), X = (x) => x - 500, Y = (y) => y + FLOOR - H, mid = cut(cut(edge, (p) => p[0] - X(x0)), (p) => X(x1) - p[0]);
    back(cut(edge, (p) => X(x0) - p[0])); back(cut(edge, (p) => p[0] - X(x1))); back(cut(mid, (p) => Y(y0) - p[1])); back(cut(mid, (p) => p[1] - Y(y1)));
    for (const s of [-1, 1]) { const half = L.filter((p) => s * (p[0] - cx) >= -1e-6), e = s < 0 ? x0 : x1, foot = L[0][1], P = s < 0 ? [[cx, y0], [e, y0], [e, y1], [cx, y1], [cx, foot], ...half] : [[e, y0], [cx, y0], ...half, [cx, foot], [cx, y1], [e, y1]], Q = P.map(([u, v]) => [u, -v]); for (const t of triangulate(Q)) back(t.map((k) => [X(P[k][0]), Y(P[k][1])])); }
  }
  return { end, arc };
}
// Boční stěna se staví rovně zepředu a na místo se teprve otočí: s = −1 vlevo, 1 vpravo. X(d) = kde je na malbě místo vzdálené d od zadní stěny
const side = (s) => ({ X: (d) => (s < 0 ? LONG - d : d), M: s < 0 ? chain(T(-500 * D, 0, 0), rot(PI / 2, 0, 1, 0), T(-(LONG + FAR) * D, 0, 0)) : chain(T(500 * D, 0, 0), rot(-PI / 2, 0, 1, 0), T(FAR * D, 0, 0)) });
const into = (M, [x, y, z]) => [0, 1, 2].map((r) => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]);
const fine = (f) => { const k = DETAIL.k; DETAIL.k = 1; try { return f(); } finally { DETAIL.k = k; } }; // co si hráč prohlíží zblízka, má být oblé doopravdy
// Na co se dá klepnout: hranol kolem místa c do vzdálenosti r, od výšky y0 do y1
const spot = (to, c, r, y0, y1) => ({ to, lo: [c[0] - r, c[1] + y0, c[2] - r], hi: [c[0] + r, c[1] + y1, c[2] + r] });

// Obě místnosti vracejí { meshes, items, hits, looks, rest, arrange, … }:
// items = pohyblivé věci; looks = jak se v místnosti v které chvíli svítí (mezi nimi světlo přechází, js/lateran/stage.js: mood);
// rest(st, view) = v jakém stavu je místnost v klidu; arrange(st, stage, Q) posadí věci tam, kam podle stavu patří.

// ---------- krypta ----------
function skull() { // lebka z oblých kusů na točně s trnem, který míří tam, kam lebka hledí; měřítko kresby, hledí k +z a trochu vzhůru, protože se na ni hledí shora
  const g = new Mesh(), h = new Mesh(), b = (c, r, m, seg) => h.add(ball(1, { mat: m, seg }), chain(T(...c), scale(...r))), C = [0, 28.5, -2], Q = [17.2, 16.5, 20.6];
  b(C, Q, R.BONE, 30); b([0, 21, 8.5], [13.4, 11, 10.4], R.BONE, 22); b([0, 26.6, 12.4], [12.2, 3.8, 7.4], R.BONE, 20); for (const s of [-1, 1]) { b([s * 9.4, 14.6, 11], [4.5, 3.8, 5.6], R.BONE, 12); b([s * 6.3, 20.6, 16.4], [5, 5.5, 3.5], R.BLACK, 18); b([s * 6.3, 20.4, 18.6], [2.7, 3, 1.7], R.EMBER, 12); } b([0, 10.5, 12], [8.2, 6.4, 7.8], R.BONE, 16); b([0, 4.6, 10], [7.6, 4.6, 8.4], R.BONE, 14); b([0, 4, 0], [9, 7, 9], R.BONE, 14); b([0, 14.4, 18.8], [2, 3, 1.4], R.BLACK, 8);
  const seam = (n, f) => h.add(tube(Array.from({ length: n + 1 }, (_, i) => { const d = norm(f(i / n, i % 2 ? 0.035 : -0.035)); return C.map((c, k) => c + Q[k] * d[k] * 1.002); }), 0.42, { mat: R.ROPE, sides: 5 })); // švy na temeni a v týle
  seam(26, (t, w) => [Math.sin((t - 0.5) * 2.5), Math.cos((t - 0.5) * 2.5), 0.3 + w]); seam(20, (t, w) => [w, Math.cos(1.36 * t - 0.28), -Math.sin(1.36 * t - 0.28)]); for (const s of [-1, 1]) seam(12, (t, w) => [s * t * 0.75 + w, 0.47 - t * 0.42, -0.88]);
  flat(h, 10.4, 0.6, 1, R.BLACK, T(0, 7.6, 18.9)); for (let i = -2; i <= 2; i++) flat(h, 0.5, 4.4, 1, R.BLACK, T(i * 2.1, 7.8, 19 - Math.abs(i) * 0.5)); g.add(h, chain(T(0, 9, 0), rot(-0.2, 1, 0, 0)));
  g.add(lathe([[25.5, 0], [25.5, 2], [23, 9], [0, 9]], { seg: 32, mat: R.GIALLO })); { const p = [[0, 8, 21], [0, 1.5, 48], [-8.5, 0, 19], [8.5, 0, 19]]; face(g, [p[0], p[2], p[1]], R.GOLD, [-1, 1, 0]); face(g, [p[0], p[1], p[3]], R.GOLD, [1, 1, 0]); face(g, [p[0], p[3], p[2]], R.GOLD, [0, 0, -1]); }
  return g;
}
// Kámen pod kadidelnicí je z dvanácti klínů. Když je otevřený, je z nich točité schodiště: každý klesne o 18 hlouběji než předchozí.
const STEPS = 12, WEDGE = TAU / STEPS, FIRST = 5 * PI / 12, round = (r, a, d) => [-r * Math.sin(a) * D, -d * D, r * Math.cos(a) * D];
function wedge(m, hole, back) { // back = jak vysoká je strana k předchozímu klínu
  const g = new Mesh(), a = FIRST, b = a + WEDGE, n = 8; for (let k = 0; k < n; k++) { const u = a + WEDGE * k / n, v = a + WEDGE * (k + 1) / n; for (const [r0, r1, M] of [[14, 26, m], [26, 28.4, R.GOLD], [28.4, 90, m], [90, 92.4, R.GOLD], [92.4, hole + 0.5, m]]) face(g, [round(r0, u, -0.6), round(r1, u, -0.6), round(r1, v, -0.6), round(r0, v, -0.6)], M, [0, 1, 0]); }
  face(g, [round(14, b, -0.6), round(hole, b, -0.6), round(hole, b, 46), round(14, b, 46)], R.GREY, [-Math.cos(b), 0, -Math.sin(b)]); face(g, [round(14, a, -0.6), round(hole, a, -0.6), round(hole, a, back), round(14, a, back)], back > 50 ? R.STONE : R.GREY, [Math.cos(a), 0, Math.sin(a)]); return g;
}
function crypt(S, O, pic, P) {
  const { uv, A, more } = pic, { S: SH, H, B, LID, HUNG } = A, flames = [], hits = [], meshes = {}, items = {}, y = (v) => FY + (SH - v) * D, C = more.censer, hole = more.HOLE;
  const { end } = shell(O, pic, { S: SH, H, e: P.e, hole, ribs: [262, 524, 786, 1048, 1310], rib: 22, stone: R.GREY, mid: 0 });
  // boční stěny: skutečné výklenky, před nimi náhrobky, mezi nimi polosloupy
  for (const s of [-1, 1]) {
    const { X, M } = side(s), g = new Mesh(), far = end - FAR, stone = s < 0 ? R.MARBLE : R.BLACKWAX, a = X(0), b = X(far), holes = [0, 1, 2, 3].map((k) => ({ x: X((k + 0.5) * B) * D, r: 88 * D, y0: y(LID + 4), ys: y(188) }));
    wall(g, Math.min(a, b) * D, Math.max(a, b) * D, FY, y(0), 0, holes, R.FRESCO); holes.forEach((h) => { recess(g, h, 0, 18 * D, R.FRESCO, R.FRESCO); archivolt(g, h, 0, 22 * D, 9 * D, R.FRESCO, h.ys - h.y0); });
    for (let k = 0; k < 4; k++) { const x = Math.min(X(k * B), X((k + 1) * B)), c = x + B / 2; slab(g, SH, x + 24, x + B - 24, LID + 40, 498, 40, stone); slab(g, SH, x + 14, x + B - 14, 498, 520, 50, stone, { front: stone }); slab(g, SH, x + 16, x + B - 16, LID + 26, LID + 41, 52, stone, { front: stone, r: 3 }); { const q = new Mesh(), w0 = (B / 2 - 18) * D, w1 = (B / 2 - 32) * D, y0 = y(LID + 26), y1 = y(LID + 4), z1 = 34 * D, z0 = 50 * D, cx = c * D; face(q, [[cx - w0, y0, z0], [cx + w0, y0, z0], [cx + w1, y1, z1], [cx - w1, y1, z1]], stone); face(q, [[cx - w1, y1, 0], [cx - w1, y1, z1], [cx + w1, y1, z1], [cx + w1, y1, 0]], stone, [0, 1, 0]); for (const e of [-1, 1]) face(q, [[cx + e * w0, y0, 0], [cx + e * w0, y0, z0], [cx + e * w1, y1, z1], [cx + e * w1, y1, 0]], stone, [e, 0, 0]); g.add(q); }
      for (const [n, cx] of A.CANDLES.entries()) { const w = `${s < 0 ? 'kl' : 'kp'}${k}${n}`, p = [(x + cx) * D, y(LID + 4), 18 * D], q = into(M, p); g.add(lathe([[0, 0], [11 * D, 1 * D], [12 * D, 4 * D], [8 * D, 5 * D]], { seg: 14, mat: R.GOLD }), T(...p)); g.add(lathe([[6 * D, 4 * D], [6 * D, 31 * D], [3 * D, 32 * D], [0, 31 * D]], { seg: 12, mat: R.WAX }), T(...p)); flames.push({ p: [q[0], q[1] + 34 * D, q[2]], s: 0.5, o: 0.95, w, l: s < 0 ? 0 : 1, d: 1000 + (3 - k) * 280 + n * 120 + (s > 0 ? 140 : 0) }); hits.push(spot('sv_' + w, q, 24 * D, -4 * D, 82 * D)); } }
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
  // šachta pod kamenem a sloup uprostřed schodiště
  { const g = new Mesh(); ring(g, 0, 14 * D, 0.7 * D, R.GOLD, 24); ring(g, 0, 7 * D, 1 * D, R.PORPHYRY, 20); g.add(cyl(14 * D, 260 * D, { mat: R.MARBLE, seg: 18 }), T(0, -260 * D, 0)); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU, to = [Math.sin(a), 0, -Math.cos(a)]; face(g, [round(hole, a, 0), round(hole, b, 0), round(hole, b, 262), round(hole, a, 262)], R.STONE, to); for (let k = 1; k < 9; k++) face(g, [round(hole - 0.6, a, k * 18), round(hole - 0.6, b, k * 18), round(hole - 0.6, b, k * 18 + 1.6), round(hole - 0.6, a, k * 18 + 1.6)], R.BLACK, to); } const f = new Mesh(); ring(f, 0, hole * D, 0, R.GIALLO, 40); g.add(f, T(0, -260 * D, 0)); S.add(g, T(0, FY, MID * D)); }
  meshes.kr_klin0 = wedge(R.PORPHYRY, hole, 200); meshes.kr_klin1 = wedge(R.MARBLE, hole, 46); meshes.kr_klin2 = wedge(R.PORPHYRY, hole, 46); for (let i = 0; i < STEPS; i++) items['kr_kamen' + i] = { mesh: 'kr_klin' + (i % 2 ? 1 : i ? 2 : 0), group: 'kr_kamen' };
  { const c = V(0, FLOOR, MID), r = 240 * D; hits.push({ ...spot('kr_kamen', c, r, -0.04, 0.03), r }); }
  meshes.kr_lebka = fine(skull); const RING = more.RING, seats = more.THORNS.map((_, k) => { const a = (k + 0.5) * TAU / STEPS, p = [-RING * Math.sin(a) * D, FY, (MID + RING * Math.cos(a)) * D]; items['kr_lebka' + k] = { mesh: 'kr_lebka' }; hits.push(spot('kr_lebka' + k, p, 27 * D, 0, 58 * D)); return { a, p }; });
  // kadidelnice na řetězech přes kladky, na druhém konci závaží; ve tmě je na ni vidět jen v paprsku měsíce
  const { AXLE, way, pulled, wheel: W } = more, restY = FLOOR - HUNG.low - (C.TOP - 8) * C.K, low = V(0, restY, MID); [meshes.kr_kad, meshes.kr_viko] = censer(C); items.kr_kad = { group: 'kr_kad', glint: [0.9, 0, 0] }; items.kr_viko = { group: 'kr_kad', glint: [0.9, 0, 0] }; meshes.kr_retez = new Mesh(); items.kr_retez = { group: 'kr_kad', glint: [0.7, low[1], 1 / 1.7] }; meshes.kr_tah = new Mesh(); items.kr_tah = {};
  const parts = [[38, 0, 46], [84, 46, 132], [78, 132, 218], [38, 218, 330], [40, 330, C.TOP]].map(([r, a, b]) => { const h = spot('kr_kad', V(0, FLOOR, MID), r * C.K * D, 0, 0); hits.push(h); return [h, a * C.K * D, b * C.K * D]; });
  { const q = new Mesh(), w = new Mesh(); q.add(torus(27, 4.5, { mat: R.WOOD, seg: 34, sides: 8 }), FLIP); q.add(cyl(8, 20, { mat: R.IRON, seg: 14 }), chain(T(0, 0, -10), FLIP)); for (let i = 0; i < W.SPOKES; i++) { const a = i * TAU / W.SPOKES + 0.4; q.add(rod([0, 0, 0], [Math.cos(a) * 25, Math.sin(a) * 25, 0], 3.2, { mat: R.WOOD, seg: 6 })); } meshes.kr_kolo = q;
    w.add(lathe(W.LOAD.flatMap(([id, L]) => L.map(([r, h]) => [r, h, id === 'kl-k' ? R.STONE : R.IRON])), { seg: 26, mat: R.STONE })); w.add(torus(6.5, 1.8, { mat: R.IRON, seg: 16, sides: 6 }), chain(T(0, W.LOOP, 0), FLIP)); meshes.kr_zavazi = w;
    for (const [i, s] of [-1, 1].entries()) { items['kr_kolo' + i] = { mesh: 'kr_kolo' }; items['kr_zavazi' + i] = { mesh: 'kr_zavazi' }; const c = new Mesh(); c.add(torus(W.RUN, 2.6, { mat: R.SILVER, seg: 34, sides: 6, arc: PI }), rot(-PI / 2, 1, 0, 0)); for (const z of [-12.5, 12.5]) flat(c, 9, 50, 3, R.IRON, T(0, 21, z)); flat(c, 13, 9, 30, R.IRON, T(0, 43, 0)); c.add(torus(7, 2, { mat: R.IRON, seg: 16, sides: 6 }), chain(T(0, 53, 0), FLIP)); S.add(c, chain(T(...V(s * AXLE[0], AXLE[1], MID)), scale(D))); } }
  // okénko, kterým svítí měsíc, a jeho světlo
  const f = 2.5 / 7 * PI / 2, moon = V(-500 * Math.cos(f), FLOOR - SH - 500 * Math.sin(f), FAR + 2.5 * B), n = [Math.cos(f), -Math.sin(f), 0]; /* vlevo, uprostřed pole mezi dvěma pasy klenby */ { const g = new Mesh(), Z = [0, 0, 1], M = basis(moon, Z, cross(n, Z), n); g.add(torus(46 * D, 9 * D, { mat: R.GREY, seg: 34, sides: 8 }), FLIP); { const m = new Mesh(); ring(m, 0, 40 * D, 0, R.MOON, 28); g.add(m, chain(T(0, 0, 3 * D), FLIP)); } flat(g, 80 * D, 4 * D, 4 * D, R.BLACK, T(0, 0, 5 * D)); flat(g, 4 * D, 80 * D, 4 * D, R.BLACK, T(0, 0, 5 * D)); O.add(g, M); }
  const cup = V(0, FLOOR - HUNG.low - 118, MID), ax = norm(sub(cup, moon)), hit = moon.map((v, i) => v + ax[i] * (moon[1] - FY) / -ax[1]), away = moon.map((v, i) => v - ax[i] * 571 * D), glow = [...cup], smoke = V(0, 0, MID), up = [0, 1, 0], open = [-3, -2];
  const lit = { gild: 0.1, dim: 0.74, glint: 0, tone: [1.69, 1.91, 2.76], candCol: [1.11, 0.87, 0.71], aim: up, cone: open, ray: 0.12 };
  const looks = {
    noc: { gild: 0, dim: 0.02, glint: 1, tone: [0.5, 0.66, 1.25], candCol: lit.candCol, lamp: away, aim: ax.map((v) => -v), cone: [Math.cos(0.057), Math.cos(0.03)], lampCol: [0.72, 0.84, 1.2], lampK: 15, shade: 0.2, ray: 0.5 },
    dym: { ...lit, lamp: glow, lampCol: [1, 0.62, 0.32], lampK: 0.4 },
    schody: { ...lit, lamp: [0.15, FY - 130 * D, MID * D + 0.5], lampCol: [1, 0.66, 0.26], lampK: 0.2 },
  };
  const glows = [{ p: cup, s: 1.5, a: 0, c: [1, 0.52, 0.18] }, { p: V(0, FLOOR + 40, MID), s: 1.9, a: 0, c: [1, 0.66, 0.26] }, ...seats.map(() => ({ p: [0, 0, 0], s: 0.3, a: 0, c: [1, 0.5, 0.14] }))], well = { a: V(0, FLOOR, MID), b: V(0, FLOOR - 620, MID), w0: 88 * D, w1: 150 * D, col: [1, 0.74, 0.36], k: 0 }; let hung = null;
  return { high: HUNG.high, deep: more.DEEP, meshes, items, hits, looks, flames, glows, sun: 0, win: 0, box: [[-500 * D, FY, FAR * D], [500 * D, FY + H * D, P.e]], conch: [0, FY + 3, FAR * D + 2, 3], light: [[-4.3, FY + 3.1, -2.4], [4.3, FY + 3.1, -2.4]], smoke: { p: smoke, h: 4.6 },
    rays: [{ a: moon, b: hit.map((v, i) => v + ax[i] * 0.3), w0: 47 * D, w1: 138 * D, col: [0.84, 0.88, 1] }, well], boxes: [...[-1, 1].flatMap((s) => [[s * 475 * D, FY + 0.7, 0, 0.55], [25 * D, 0.7, 14, 0]]), [0, FY, (FAR + 54) * D, 0.5], [126 * D, 36 * D, 54 * D, 0]],
    // up a lid: jak vysoko je kadidelnice a její víko; swing, twist: jak se houpe; sunk: jak hluboko klesl kámen; hot: žár; look, now: kam hledí lebky (0 ven, 1 dovnitř) a jak jsou zrovna natočené; eyes: žár v očích
    rest(st, view) {
      const dark = view === 'noc', done = view === 'schody'; st.look ||= more.THORNS.map(() => 0); if (done !== more.fits(st.look)) st.look = more.THORNS.map((v) => (done ? v : 0));
      return { dark, up: done ? HUNG.high : HUNG.low, lid: 0, swing: 0, twist: 0, sunk: done ? more.DEEP : 0, hot: dark ? 0 : 1, eyes: done ? 1 : 0, heads: dark ? 0 : 1, now: [...st.look] };
    },
    arrange(st, stage, Q) {
      const th = stage.things, crownY = FLOOR - st.up - (C.TOP - 8) * C.K, top = V(0, crownY, MID), foot = FY + st.up * D, body = chain(T(...top), rot(st.swing, 0, 0, 1), rot(st.twist, 0, 1, 0), T(...top.map((v) => -v)), T(0, foot, MID * D), scale(C.K * D));
      th.kr_kad.W = body; th.kr_viko.W = mul(body, T(0, st.lid, 0)); th.kr_kad.lit = th.kr_viko.lit = Q.heat = st.hot; for (const [h, a, b] of parts) { h.lo[1] = foot + a; h.hi[1] = foot + b; }
      cup[1] = V(0, FLOOR - st.up - 118, MID)[1]; glow[1] = cup[1] - 0.2; smoke[1] = V(0, FLOOR - st.up - 246 * C.K, MID)[1]; const deep = st.sunk / more.DEEP; glows[0].a = 0.34 * st.hot; glows[1].a = 0.34 * deep; well.k = 0.2 * deep;
      if (hung !== st.up) { // řetěz přeběhl přes kola: články se posunou s kadidelnicí a na druhé straně se závažím
        hung = st.up; const { touch } = way(crownY), { run, eye: hook } = pulled(crownY, restY), c = new Mesh(), d = new Mesh(); for (const [i, s] of [-1, 1].entries()) { const p = (x, y) => V(s * x, y, MID), x = AXLE[0] + W.RUN; links(c, p(0, crownY), p(...touch), 0.115, R.SILVER, true); links(d, p(x, hook - 6), p(x, AXLE[1]), 0.115, R.SILVER, true); th['kr_kolo' + i].W = chain(T(...p(...AXLE)), rot(-s * run / W.RUN, 0, 0, 1), scale(D)); th['kr_zavazi' + i].W = chain(T(...p(x, hook + W.LOOP)), scale(D)); } stage.up('v_kr_retez', c); stage.up('v_kr_tah', d); }
      for (let i = 0; i < STEPS; i++) th['kr_kamen' + i].W = chain(T(0, FY - Math.min(st.sunk, (i + 1) * 18) * D, MID * D), rot(-i * WEDGE, 0, 1, 0));
      seats.forEach(({ a, p }, k) => { const q = th['kr_lebka' + k]; q.W = chain(T(...p), rot(-a + PI * st.now[k], 0, 1, 0), scale(D)); q.lit = st.eyes; q.hide = !st.heads; const g = glows[2 + k], f = -a + PI * st.now[k]; g.a = 0.4 * st.eyes; g.p = [p[0] + Math.sin(f) * 23 * D, p[1] + 33 * D, p[2] + Math.cos(f) * 23 * D]; });
    },
  };
}
function censer(C) { // stříbrná kadidelnice jako gotická věž, měřítko a počátek jako v js/censer.js: miska se závěsem a zvlášť víko
  const g = new Mesh(), v = new Mesh(), SV = R.SILVER, n = C.SIDES, face8 = (r, k) => [r * Math.cos(PI / n), k * TAU / n], put = (q, r, h, k) => { const [d, a] = face8(r, k); v.add(q, chain(rot(a, 0, 1, 0), T(0, h, d))); };
  g.add(lathe([...C.BOWL, [70, 116], [66, 108], [0, 104]], { seg: 52, mat: SV })); { const c = new Mesh(); c.add(lathe([[62, 108.6], [40, 111], [0, 112]], { seg: 24, mat: R.EMBER })); g.add(c); } v.add(lathe([[60, 116], ...C.LID, [70, 133], [0, 133]], { seg: 52, mat: SV })); v.add(lathe([[0, 131], [70, 131], [76, 118]], { seg: 40, mat: SV }));
  const pr = (r0, h0, r1, h1) => facet([[r0, h0], [r1, h1]], n, SV); v.add(pr(C.TOWER.r, C.TOWER.from, C.TOWER.r, C.TOWER.to)); v.add(facet([[C.TOWER.r + 4, 180], [C.TOWER.r + 4, 186], [C.ROOF[0][0], 186]], n, SV)); v.add(pr(C.ROOF[0][0], C.ROOF[0][1], C.ROOF[1][0], C.ROOF[1][1])); v.add(facet([[C.LAMPA.r + 3, 217], [C.LAMPA.r + 3, 221], [C.LAMPA.r, 221], [C.LAMPA.r, 246], [C.SPIRE[0][0], 246], [C.SPIRE[1][0], C.SPIRE[1][1]]], n, SV)); v.add(lathe(C.KNOB.map(([r, h]) => [r, h]), { seg: 14, mat: SV })); g.add(lathe(C.PLATE, { seg: 30, mat: SV })); g.add(torus(8, 2.6, { mat: SV, seg: 20, sides: 7 }), chain(T(0, C.TOP - 6, 0), FLIP));
  const arch = (w, h, k = 8) => [[-w, 0], [w, 0], ...Array.from({ length: k + 1 }, (_, i) => { const t = i / k; return [w * (1 - t) * (1 + 0.55 * t), h * (0.62 + 0.38 * Math.sin(t * PI / 2))]; }), ...Array.from({ length: k }, (_, i) => { const t = (k - 1 - i) / k; return [-w * (1 - t) * (1 + 0.55 * t), h * (0.62 + 0.38 * Math.sin(t * PI / 2))]; })];
  for (let k = 0; k < n; k++) { put(plate(arch(14, 40), 1.6, 0, R.EMBER), C.TOWER.r, 139, k); put(rod([0, 0, 1], [0, 38, 1], 1.1, { mat: SV, seg: 5 }), C.TOWER.r, 139, k); put(rod([-14, 21, 1], [14, 21, 1], 1.1, { mat: SV, seg: 5 }), C.TOWER.r, 139, k); put(plate([[-28, 0], [28, 0], [0, 27]], 4, 0.8, SV), C.TOWER.r + 3, 181, k); put(ball(3.8, { mat: R.EMBER, seg: 8 }), C.TOWER.r + 4, 189, k); put(plate(arch(5.4, 18, 5), 1.2, 0, R.EMBER), C.LAMPA.r, 224, k);
    const a = (k + 0.5) * TAU / n, r = C.TOWER.r - 3; v.add(facet([[7, 168], [7, 201], [0.1, 222]], 4, SV), chain(rot(a, 0, 1, 0), T(0, 0, r))); g.add(ball(1, { mat: R.EMBER, seg: 9 }), chain(rot(k * TAU / n + PI / 16, 0, 1, 0), T(0, 88, 79), scale(8, 8, 2.4))); }
  for (let k = 0; k < 16; k++) { const a = k * PI / 8; g.add(tube(C.BOWL.slice(7, 12).map(([r, h]) => [Math.sin(a) * (r + 0.4), h, Math.cos(a) * (r + 0.4)]), 1.3, { mat: SV, sides: 5 })); }
  for (let k = 0; k < 4; k++) { const a = (k + 0.5) * PI / 2, p = (r, h) => [Math.sin(a) * r, h, Math.cos(a) * r]; links(g, p(92, 113), p(35, 434), 8.6, SV); g.add(ball(5, { mat: SV, seg: 10 }), T(...p(91, 110))); } links(v, [0, 325, 0], [0, 434, 0], 7.6, SV); return [g, v]; // za prostřední řetěz se víko zvedá, proto patří k němu
}

// ---------- kaple ----------
// Pár křídel z ohně. Pera jsou tatáž jako v kreslené místnosti (cesty ze js/items.js), jen rozprostřená do prostoru; počátek je v srdci, m = 1 je zrcadlově.
// uv = vzdálenost od srdce a krycí peří, normála x = kde je okraj pera
function fireWing(wing, [x, y, a, l, o], m) {
  const g = new Mesh(), at = ([x, y], z, e) => { const d = Math.hypot(x - 320, y - 330); return g.vert([(x - 320) * D * (m ? -1 : 1), (330 - y) * D, (z - d * d * 0.00055) * D], [e, 0, 1], [d / 268, z > 0 ? 1 : 0], R.FIRE); }, [far, near] = wing(x, y, a, l, o);
  const feather = (path, z) => { const p = path.match(/-?[\d.]+/g).map(Number), P = Array.from({ length: 7 }, (_, i) => [p[2 * i], p[2 * i + 1]]), n = 9, c = (a, b, e, d, t) => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * e[k] + t ** 3 * d[k]); let u0 = null, v0 = null;
    for (let i = 0; i <= n; i++) { const t = i / n, u = at(c(P[0], P[1], P[2], P[3], t), z, 1), v = at(c(P[6], P[5], P[4], P[3], t), z, -1); if (u0 !== null) for (const [q, r, s] of [[u0, v0, v], [u0, v, u]]) { const V = (k) => g.v.slice(k * 10, k * 10 + 2), [A, B, C] = [V(q), V(r), V(s)]; (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 ? g.tri(q, r, s) : g.tri(q, s, r); } u0 = u; v0 = v; } };
  far.split('M').filter(Boolean).forEach((p, i) => feather(p, -30 + i * 0.3)); near.split('M').filter(Boolean).forEach((p, i) => feather(p, 1 + i * 0.05)); return g;
}
// [pero v kresbě, z čeho do čeho se křídlo za jak dlouho rozmáchne]
const WINGS = [[[288, 366, 118, 190, { n: 6, fan: 11, w: 14, bend: -18 }], [0.94, 1, 1.05, 1.05], 4.3], [[286, 330, 188, 258, { n: 8, fan: -8, w: 15, bend: 26 }], [0.98, 1.08, 1.04, 0.86], 2.9], [[300, 300, 249, 262, { n: 7, fan: -8, w: 15, bend: 24 }], [1.03, 0.97, 0.93, 1.05], 3.6]];
const PULSE = [[0, 1], [0.08, 1.1], [0.18, 1.01], [0.27, 1.065], [0.44, 1], [1, 1]], pulse = (t) => { for (let i = 1; i < PULSE.length; i++) if (t <= PULSE[i][0]) { const [a, u] = PULSE[i - 1], [b, v] = PULSE[i], k = (t - a) / (b - a); return u + (v - u) * k * k * (3 - 2 * k); } return 1; }; // jeden úder srdce
// Trojlistý oblouk výklenku v souřadnicích malby, od levé paty k pravé; vrchol je přesně uprostřed řady
const trefoil = ({ cx, r, a, sy, foot }, n = 12) => { const arc = (x, y, a0, a1) => Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [x + r * Math.cos(t), y - r * Math.sin(t)]; }); return [[cx - a, foot], ...arc(cx - r, sy, PI, PI / 2), ...arc(cx, sy - r, PI, 0).slice(1), ...arc(cx + r, sy, PI / 2, 0).slice(1), [cx + a, foot]]; };
const DOOR = 128 * PI / 180; // jak daleko se dvířka schránky rozevřou
function bramble(b, order) { // trnová koruna: těleso z js/bramble.js, poloměr 100
  const { pos, nor, tex, idx } = b.mesh(b.spines(order), 0.5), g = new Mesh(); for (let i = 0; i < pos.length / 3; i++) { const kind = tex[4 * i + 2], along = tex[4 * i]; g.vert([pos[3 * i], -pos[3 * i + 1], pos[3 * i + 2]], [nor[3 * i], -nor[3 * i + 1], nor[3 * i + 2]], [0, 0], kind < 3 ? (kind === 1 ? R.WOOD : R.WOOD2) : kind === 3 ? R.LEAF : along < 0.2 ? R.WOOD2 : along < 0.64 ? R.SAND : R.REDWAX); }
  for (let i = 0; i < idx.length; i += 3) { const [p, q, r] = [idx[i], idx[i + 1], idx[i + 2]], v = (k) => g.v.slice(k * 10, k * 10 + 3), n = cross(sub(v(q), v(p)), sub(v(r), v(p))), m = g.v.slice(p * 10 + 3, p * 10 + 6); n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0 ? g.tri(p, q, r) : g.tri(p, r, q); } return g;
}
function chapel(S, O, pic, P) {
  const { uv, A, more } = pic, { S: SH, H, BAY, ROSE, VAULT, door: N } = A, flames = [], hits = [], meshes = {}, items = {}, y = (v) => FY + (SH - v) * D, E = more.relic, up = (v) => FY + (H - v) * D; // up: výška místa na malbě zadní stěny
  const outline = trefoil(N), { end, arc } = shell(O, pic, { S: SH, H, e: P.e, ribs: [28, 430, 860, 1290], rib: 28, deep: 38, stone: R.MARBLE, mid: VAULT.c - 500, niche: { L: outline, x0: 414, x1: 586, y0: 690, y1: 960, cx: N.cx } });
  // sloupy nesou kládí (vlys s nápisem) a na něj nad každým sloupem dosedá pas klenby
  const BEAM = 62, OUT = 46, beam = (g, S0, a, b, v0, o = {}) => { slab(g, S0, a, b, v0 + 8, v0 + 58, OUT, R.PORPHYRY, o); for (const [p, q, d] of [[0, 8, OUT + 6], [53, 58, OUT + 4], [58, BEAM, OUT - 4]]) slab(g, S0, a, b, v0 + p, v0 + q, d, q === BEAM ? R.MARBLE : R.GOLD, { ...o, front: q === BEAM ? R.MARBLE : R.GOLD, r: 0 }); };
  const pillar = (() => { const h = (SH - BEAM) * D, r = 15 * D, g = column(h, r, R.MARBLE, { cap: R.GOLD, seg: 14, twist: 4, low: true }), y0 = r * 1.4, y1 = h - r * 2.7, n = 46; for (const [k, m, w] of [[0, R.ROSSOG, 0.42], [PI, R.GOLD, 0.24]]) g.add(tube(Array.from({ length: n + 1 }, (_, i) => { const a = k + i / n * TAU * 7; return [Math.cos(a) * r * 0.98, y0 + (y1 - y0) * i / n, Math.sin(a) * r * 0.98]; }), r * w, { mat: m, sides: 5 })); return g; })();
  const post = () => { const g = new Mesh(); g.add(cyl(6 * D, 152 * D, { mat: R.MARBLE, seg: 12 }), T(0, 9 * D, 0)); flat(g, 20 * D, 9 * D, 16 * D, R.GOLD, T(0, 4.5 * D, 0)); g.add(facet([[6.5, 160], [12, 172], [12, 176], [0, 176]], 4, R.GOLD, PI / 4), scale(D)); return g; }, folds = (g, S0, x0, x1, X0) => { const n = Math.max(1, Math.round((x1 - x0) / 108)), s = (x1 - x0) / n, k = n * 8, row = (v, a) => Array.from({ length: k + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / k; return [(x - X0) * D, FY + (S0 - v) * D, (6 + a * Math.cos((x - x0) / s * TAU * 2)) * D]; }); g.add(skin([row(590, 5.5), row(470, 4), row(374, 2)], R.FRESCO, { close: false, flip: true })); };
  for (const s of [-1, 1]) {
    const { X, M } = side(s), g = new Mesh(), far = end - FAR, a = Math.min(X(0), X(far)), b = Math.max(X(0), X(far)), old = s < 0 ? LONG - 1240 : 0; wall(g, a * D, b * D, FY, y(0), 0, [], R.FRESCO);
    beam(g, SH, a, b, 0); slab(g, SH, a, b, 342, 366, 6, R.MARBLE); slab(g, SH, a, b, 596, 640, 15, R.MARBLE); folds(g, SH, Math.max(a, old), Math.min(b, old + 1240), 0); if (b - a > 1240) folds(g, SH, s < 0 ? a : 1240, s < 0 ? old : b, 0);
    const p = post(); for (let i = 0; i * BAY < far; i++) for (const k of [29, 211, 218, 400]) { const d = i * BAY + k; if (d < far - 10) g.add(p, T(X(d) * D, y(334), 5 * D)); } for (let d = BAY; d < far - 20; d += BAY) g.add(pillar, /* v rozích stojí sloupy zadní stěny */ T(X(d) * D, FY, 24 * D)); S.add(project(g, uv[s < 0 ? 'left' : 'right'], 0, SH), M);
  }
  // zadní stěna: rozeta, pět výklenků, stupeň a oltář
  { const g = new Mesh(), o = { X0: 500 }, v0 = H - SH; beam(g, H, 0, 1000, v0, o); slab(g, H, 0, 1000, v0 + 342, v0 + 366, 6, R.MARBLE, o); slab(g, H, 0, 1000, v0 + 596, v0 + 640, 15, R.MARBLE, o); folds(g, SH, 0, 1000, 500);
    const p = post(); for (let i = 0; i < 5; i++) for (const k of [0, 180]) g.add(p, T((32 + i * 189 + k - 500) * D, up(v0 + 334), 5 * D)); for (const s of [-1, 1]) g.add(pillar, T(s * 478 * D, FY, 24 * D));
    const c = [(ROSE[0] - 500) * D, up(ROSE[1]), 0], loop = (r, z) => Array.from({ length: 65 }, (_, i) => { const a = i / 64 * TAU; return [c[0] + Math.cos(a) * r * D, c[1] + Math.sin(a) * r * D, z * D]; }), L = [loop(ROSE[2], 1), loop(ROSE[2], 16), loop(ROSE[2] + 35, 16), loop(ROSE[2] + 35, 0)]; for (let i = 0; i < 3; i++) g.add(skin([L[i], L[i + 1]], R.FRESCO, { close: false }));
    g.add(tube([...arc.map((q) => [q.X * D, FY + (FLOOR - q.Y) * D, 6 * D]), ...arc.slice(0, -1).reverse().map((q) => [-q.X * D, FY + (FLOOR - q.Y) * D, 6 * D])], 9 * D, { mat: R.GOLD, sides: 6 })); project(g, uv.far, 500, H);
    if (uv.rose) { const q = new Mesh(), r = ROSE[2]; face(q, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return [c[0] + Math.cos(a) * r * D, c[1] + Math.sin(a) * r * D, 4 * D]; }), R.STAINED, [0, 0, 1], Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return uv.rose(196 + 188 * Math.cos(a), 196 - 188 * Math.sin(a)); })); g.add(q); }
    S.add(g, T(0, 0, FAR * D)); }
  { const q = (X, Y, Z) => V(X, Y, FAR + Z), t = 34; face(S, [q(-300, FLOOR - t, 0), q(300, FLOOR - t, 0), q(300, FLOOR - t, 190), q(-300, FLOOR - t, 190)], R.POLISHED, [0, 1, 0], [[0, 0], [600, 0], [600, 190], [0, 190]].map((p) => uv.step(...p))); face(S, [q(-300, FLOOR, 190), q(300, FLOOR, 190), q(300, FLOOR - t, 190), q(-300, FLOOR - t, 190)], R.FRESCO, [0, 0, 1], [[0, 34], [600, 34], [600, 0], [0, 0]].map((p) => uv.rise(...p))); for (const s of [-1, 1]) face(S, [q(s * 300, FLOOR, 0), q(s * 300, FLOOR, 190), q(s * 300, FLOOR - t, 190), q(s * 300, FLOOR - t, 0)], R.MARBLE, [s, 0, 0]);
    flat(S, 360 * D, 152 * D, 90 * D, R.MARBLE, T(...q(0, FLOOR - t - 76, 47))); S.add(roundBox(396 * D, 26 * D, 112 * D, 1.5 * D, { mat: R.CREAM, n: 1 }), T(...q(0, FLOOR - t - 163, 54))); for (const [a, b, c, d, z] of [[21, 379, 175, 27, 93], [5, 395, 25, 1, 110.5]]) face(S, [q(a - 200, FLOOR - t - 176 + c, z), q(b - 200, FLOOR - t - 176 + c, z), q(b - 200, FLOOR - t - 176 + d, z), q(a - 200, FLOOR - t - 176 + d, z)], R.FRESCO, [0, 0, 1], [[a, c], [b, c], [b, d], [a, d]].map((p) => uv.altar(...p))); }
  // schránka za obrazem Papeže: dutina ve zdi vyložená zlatou mozaikou, na sloupku poduška a na ní koruna; dvířka se otevírají k hráči
  const DEEP = 96, seat = [0, up(N.foot), (FAR - 46) * D], tip = 0.31; { const g = new Mesh(), at = ([u, v], z) => [(u - 500) * D, up(v), z * D], n = outline.length, mid = [N.cx, N.sy + 40]; for (let i = 0; i < n; i++) { const p = outline[i], q = outline[(i + 1) % n], c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; face(g, [at(p, 0), at(q, 0), at(q, -DEEP), at(p, -DEEP)], i === n - 1 ? R.PORPHYRY : R.MOSAIC, [mid[0] - c[0], c[1] - mid[1], 0]); }
    { const half = (s) => { const L = outline.filter((p) => s * (p[0] - N.cx) >= -1e-6); return s < 0 ? [[N.cx, N.foot], ...L] : [...L, [N.cx, N.foot]]; }; for (const s of [-1, 1]) { const L = half(s), W = L.map(([u, v]) => [u, -v]).reverse(); for (const t of triangulate(W)) face(g, t.map((k) => at([W[k][0], -W[k][1]], -DEEP)), R.MOSAIC, [0, 0, 1]); } }
    const c = [N.cx, N.foot - 136]; for (let i = 0; i < 24; i++) { const a = i * TAU / 24, l = i % 2 ? 52 : 70, m = (26 + l) / 2; g.add(roundBox((l - 26) * D, 3.4 * D, 2 * D, 0.9 * D, { mat: R.LIGHT, n: 1 }), chain(T(...at(c, -DEEP + 2)), rot(a, 0, 0, 1), T(m * D, 0, 0))); } g.add(lathe([[0, 0], [22 * D, 0], [20 * D, 2.4 * D], [0, 3 * D]], { seg: 34, mat: R.LIGHT }), chain(T(...at(c, -DEEP + 0.5)), rot(PI / 2, 1, 0, 0)));
    S.add(g, T(0, 0, FAR * D)); const s = new Mesh(); s.add(lathe([[25, 0, R.GOLD], [25, 7, R.GOLD], [19, 9, R.GOLD], [16, 15, R.GOLD], [13.5, 17, R.MARBLE], [13.5, 50, R.MARBLE], [16, 52, R.GOLD], [24, 64, R.GOLD], [25, 70, R.GOLD], [0, 70, R.GOLD]], { seg: 30, mat: R.GOLD }));
    { const q = new Mesh(), w = 84, h = 26, d = 74, tie = (x, z) => [x * w / 2 * (1 - 0.07 * (1 - z * z)), 0, z * d / 2 * (1 - 0.07 * (1 - x * x))]; q.add(roundBox(w, h, d, 12.5, { mat: R.VELVET, n: 4 })); const rim = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.86; rim.push([Math.cos(a) * k * w * 0.492, 0, Math.sin(a) * k * d * 0.492]); } q.add(tube(rim, 1.9, { mat: R.GOLD, sides: 6 })); for (const x of [-1, 1]) for (const z of [-1, 1]) q.add(ball(4.6, { mat: R.GOLD, seg: 12 }), T(...tie(x, z))); s.add(q, chain(T(0, 82, 0), rot(tip, 1, 0, 0))); }
    S.add(s, chain(T(...seat), scale(D))); }
  { const h = N.foot - N.top, a = N.a, L = outline.map(([u, v]) => [u - N.cx, N.foot - v]), rect4 = (f) => [...f(0, h), ...f(a, 0)]; for (const [i, s] of [-1, 1].entries()) { // křídlo dvířek: osa v x = 0, na líci půlka obrazu, na rubu cherub
      const half = L.filter((p) => s * p[0] >= -1e-6).map(([u, v]) => [u - s * a, v]), P0 = s < 0 ? [[0, 0], [a, 0], ...half.slice(1).reverse()] : [[-a, 0], [0, 0], ...half.slice(0, -1).reverse()], g = new Mesh(); g.add(plate(P0, 5, 0.8, R.FRESCO, { edge: R.GOLD, back: false, uv: rect4(uv['lic' + i]) })); g.add(plate(P0.map(([u, v]) => [-u, v]).reverse(), 5, 0.8, R.FRESCO, { edge: R.GOLD, back: false, uv: rect4(uv['rub' + i]) }), rot(PI, 0, 1, 0)); meshes['ka_dvirka' + i] = g; items['ka_dvirka' + i] = { group: 'ka_schranka' }; } }
  meshes.ka_koruna = bramble(more.bramble, more.THORNS); const lie = chain(T(...seat), scale(D), T(0, 82, 0), rot(tip, 1, 0, 0), T(0, 16.5, 0), scale(0.36)); items.ka_koruna = { T: lie, group: 'ka_schranka' }; hits.push({ to: 'ka_schranka', lo: [-92 * D, up(N.foot + 12), (FAR - 20) * D], hi: [92 * D, up(N.top - 14), (FAR + 70) * D] });
  // tři páry svícnů
  { const k = 4.64 / 6.7, st = candlestick(6.6), wx = wax(null, 1.22); for (const [n, z] of [-600, -330, -40].entries()) for (const s of [-1, 1]) { const w = `s${s < 0 ? 'l' : 'p'}${n}`, M = chain(T(s * 415 * D, FY, z * D), scale(k)), p = into(M, [0, 6.26, 0]); S.add(st, mul(M, scale(1, 1.03, 1))); S.add(wx, mul(M, T(0, 6.18, 0))); flames.push({ p, s: 0.72, o: 0.95, w, l: s < 0 ? 0 : 1, d: [1500, 1100, 1300][n] + (s > 0 ? 120 : 0) }); hits.push(spot('sv_' + w, p, 0.42, -1.1, 0.75)); } }
  // relikviář: osmiboký podstavec, zlatá monstrance s paprsky a v ní místo pro srdce
  { const g = new Mesh(); g.add(facet([[66, 0], [66, 11], [54, 11], [47, 18], [46, 18], [46, 92], [47, 92], [60, 101], [60, 112], [0, 112]], 8, R.MARBLE)); for (let k = 0; k < 8; k++) { const M = chain(rot(k * PI / 4, 0, 1, 0), T(0, 55, 46 * Math.cos(PI / 8) + 0.2)); g.add(plate([[-11, -30], [11, -30], [11, 30], [-11, 30]], 1.6, 0.4, k % 2 ? R.PORPHYRY : R.VERDE), M); g.add(plate([[0, -14], [6.5, 0], [0, 14], [-6.5, 0]], 2.6, 0.5, R.GOLD), M); }
    g.add(lathe(E.FOOT, { seg: 40, mat: R.GOLD })); const cc = (L) => { let a = 0; for (let i = 0; i < L.length; i++) { const [p, q] = [L[i], L[(i + 1) % L.length]]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0 ? L : [...L].reverse(); }; for (const r of E.RAYS) g.add(plate(cc(r), 7, 1.2, R.GOLD), T(0, 0, -5.5)); g.add(plate(cc(E.CROSS), 8, 1.4, R.GOLD)); g.add(plate(cc(E.HOLE), 2, 0, R.PORPHYRY, { back: R.GOLD }), T(0, 0, -11));
    const F = cc(E.FRAME), I = cc(E.HOLE), w = [[F, -12], [F, 10], [F.map(([a, b], i) => [a * 0.94 + I[i][0] * 0.06, b * 0.94 + I[i][1] * 0.06]), 12.5], [I.map(([a, b], i) => [a * 0.9 + F[i][0] * 0.1, b * 0.9 + F[i][1] * 0.1]), 12.5], [I, 10], [I, -12]].map(([L, z]) => [...L, L[0]].map(([a, b]) => [a, b, z])); g.add(skin(w, R.GOLD, { close: false, flip: true })); E.BEADS.filter((_, i) => i % 3 === 0).forEach(([a, b]) => g.add(ball(3.2, { mat: R.CREAM, seg: 8 }), T(a, b, 12)));
    meshes.ka_relik = g; items.ka_relik = { T: chain(T(0, FY, MID * D), scale(D)), group: 'ka_relik', glint: [1, 0, 0] }; const c = V(0, FLOOR, MID); hits.push(spot('ka_relik', c, 66 * D, 0, 122 * D), spot('ka_relik', c, 42 * D, 122 * D, 180 * D), { to: 'ka_relik', lo: [-104 * D, FY + 128 * D, (MID - 14) * D], hi: [104 * D, FY + 330 * D, (MID + 16) * D] });
    const L = cc(E.HOLE).map(([a, b]) => [a * 0.9, (b - E.C) * 0.9]); meshes.ka_srdce = plate(L, 26, 9, R.HEART); }
  const h = V(0, FLOOR - E.C, MID), heart = [...h], lampY = FY + 1677 * D, lamp = [h[0], h[1] + 1.1, h[2] + 1.7], blaze = { p: [h[0], h[1] + 0.33, h[2] + 0.3], s: 0.7, h: 1.4, a: 1, seed: 3, heart: 0 }, glows = [{ p: [h[0], h[1], h[2] - 0.6], s: 2.4, a: 0, c: [1, 0.52, 0.18] }, { p: [0, seat[1] + 128 * D, (FAR - 84) * D], s: 1.7, a: 0, c: [1, 0.8, 0.45] }, { p: [0, seat[1] + 118 * D, (FAR + 8) * D], s: 2.1, a: 0, c: [1, 0.76, 0.4] }]; // za korunou naplno, před ní jen slabě: přes ni by zář vybělila trny
  items.ka_srdce = { live: (t, st) => chain(T(heart[0], heart[1], heart[2] + 2 * D), scale(D * pulse((t / 2.1) % 1) * (st.knock ?? 1))) };
  WINGS.forEach(([pen, [ax, ay, bx, by], T0], k) => { for (const m of [0, 1]) { const n = 'ka_kridlo' + k + m; meshes[n] = fireWing(more.wing, pen, m); items[n] = { live: (t, st) => { const w = 0.5 - 0.5 * Math.cos(PI * t / T0 + k * 1.3), s = st.wings, f = (0.1 + 0.2 * (w - 0.5) + 0.5 * Math.max(0, 1 - s)) * (m ? 1 : -1); return chain(T(heart[0], heart[1], heart[2] + k * 0.02), rot(f, 0, 1, 0), scale((ax + (bx - ax) * w) * s, (ay + (by - ay) * w) * s, 1)); } }; } });
  const fire = { aim: [0, 1, 0], cone: [-3, -2], lampCol: [1, 0.66, 0.34], lamp }, dark = { gild: 0, dim: 0.018, glint: 1, tone: [0.75, 0.82, 1.1], candCol: [0.87, 0.7, 0.6], ray: 0.55 };
  return { heart: h, meshes, items, hits, flames, glows, fire: [blaze], sun: 0, win: 0, box: [[-500 * D, FY, FAR * D], [500 * D, FY + H * D, P.e]], conch: [0, FY + 4, FAR * D + 1.5, 4], light: [[-4.2, FY + 4.6, -3.6], [4.2, FY + 4.6, -3.6]], rays: [{ a: [0, FY + H * D * 0.985, MID * D - 0.35], b: [0, FY, MID * D - 0.35], w0: 50 * D, w1: 200 * D, col: [0.86, 0.9, 1] }], boxes: [[0, FY + 0.6, MID * D, 0.8], [52 * D, 0.6, 52 * D, 0], [0, FY, (FAR + 95) * D, 0.5], [300 * D, 34 * D, 95 * D, 0]],
    looks: { tma: { ...dark, lamp: [0, lampY, MID * D], aim: [0, 1, 0], cone: [Math.cos(0.128), Math.cos(0.075)], lampCol: [0.98, 0.98, 1.08], lampK: 5.5 }, hvezda: { ...dark, ...fire, dim: 0.03, lampK: 0.5, ray: 0.3 }, ohen: { ...fire, gild: 0.6, dim: 0.95, glint: 0, tone: [1.11, 1.31, 2.27], candCol: dark.candCol, lampK: 0.42, ray: 0.14 } },
    // burn: hoří srdce?; fall: jak vysoko nad relikviářem ještě letí; wings: jak jsou křídla rozepjatá; open: dvířka schránky; knock: úder navíc; held: korunu má hráč v ruce
    rest: (st, view) => { const lit = view === 'ohen'; return { dark: !lit, burn: +lit, fall: 0, wings: +lit, open: +lit, knock: 1, held: 0 }; },
    arrange(st, stage, Q) {
      const th = stage.things; heart[1] = h[1] + st.fall * D; lamp[1] = heart[1] + 1.1; blaze.p[1] = heart[1] + 0.33; blaze.h = 1.4 + 5 * Math.min(1, st.fall / 260); Q.heat = st.burn; glows[0].p[1] = heart[1]; glows[0].a = 0.2 * st.burn; glows[1].a = 0.4 * st.open; glows[2].a = 0.13 * st.open;
      th.ka_srdce.hide = !st.burn; for (let k = 0; k < 3; k++) for (const m of [0, 1]) th['ka_kridlo' + k + m].hide = st.wings < 0.02; for (const [i, s] of [-1, 1].entries()) th['ka_dvirka' + i].W = chain(T(s * N.a * D, up(N.foot), (FAR + 3.2) * D), rot(s * DOOR * st.open, 0, 1, 0), scale(D)); th.ka_koruna.hide = st.open < 0.01 || !!st.held;
    },
  };
}

// Postaví místnost i (0 = krypta, 1 = kaple) i se vším, co se v ní dá dělat; jak zrovna vypadá, se nastaví až pak
export function build(i, pic, P, tol = 0) {
  DETAIL.k = 0.68; DETAIL.tol = tol; try { const S = new Mesh(), O = new Mesh(), o = (i ? chapel : crypt)(S, O, pic, P); for (const h of o.hits) h.room = h.fr = 3 + i; for (const f of o.flames) { f.on = 0; f.out = () => snuffed.has(f.w); } return { static: S, outer: O, ...o }; } finally { DETAIL.k = 1; DETAIL.tol = 0; }
}
// Co se z kreslených místností ještě hodí: tvary kadidelnice, kladek, lebek, relikviáře a koruny
export async function prepare(i, small, again) {
  if (again) delete cache[i + (small ? 'm' : '')]; // plátno se po nahrání do grafické karty zahazuje
  const pic = await paintings(i, small); if (!pic.more) pic.more = i ? await Promise.all([import('../reliquary.js?v=81'), import('../items.js?v=81'), import('../bramble.js?v=81'), import('../crown.js?v=81')]).then(([r, w, b, t]) => ({ relic: r.SHAPE, wing: w.wing, bramble: b, THORNS: t.THORNS })) : await Promise.all([import('../censer.js?v=81'), import('../pulleys.js?v=81'), import('../skulls.js?v=81'), import('../crown.js?v=81')]).then(([c, p, s, t]) => ({ censer: c.SHAPE, HOLE: c.HOLE, DEEP: c.DEEP, AXLE: p.AXLE, way: p.way, pulled: p.pulled, wheel: p.SHAPE, RING: s.RING, THORNS: t.THORNS, fits: t.fits }));
  return pic;
}
