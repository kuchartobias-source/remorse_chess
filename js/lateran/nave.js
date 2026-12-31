// Lateránská bazilika: stěny, apsida, stolec a věci, na které se dá kliknout. Jednotka je asi čtvrt metru; stůl se šachovnicí má vlastní (1 = pole)
// a do lodi ho zmenší plan().k. Každá věc se staví ve vlastních souřadnicích (střed dole, čelem k +z) a na místo ji posadí plan().
import { DETAIL, Mesh, lathe, roundBox, box as cube, cyl, ball, rod, tube, curve, plate, smooth, loft, storeys, torus, skin, card, panel, trans, rot, scale, mul } from './shapes.js?v=80';
import { chain, cross, norm, sub } from './mat.js?v=80';

export const R = { MARBLE: 10, GREY: 11, VERDE: 12, PORPHYRY: 13, GIALLO: 14, FLOOR: 15, MOSAIC: 17, GOLD: 18, BRONZE: 19, WOOD: 20, WOOD2: 21, VELVET: 22, PURPLE: 23, VELLUM: 24, LEATHER: 25, IRON: 26, WAX: 27, PAINT: 28, TESSERA: 29, CLOTH: 30, GILT: 31, SAND: 32, STONE: 33, SILVER: 34, ROPE: 35, COFFER: 37, WINDOW: 39, STATUE: 40, LIGHT: 41, CREAM: 42, GLASS: 43, BLACK: 44, INK: 45, REDWAX: 46, BLUEG: 47, ROSSOG: 48, LEAF: 49, WHITEWAX: 50, BLACKWAX: 51, WALL: 52, HEART: 54, FRESCO: 56, MOON: 57, EMBER: 58, POLISHED: 59, STAINED: 60, BONE: 61, FIRE: 62 };
export const RMATS = { // barva, drsnost, kov, lak, průsvit
  10: ['#e6dcc8', 0.34, 0, 0.25], 11: ['#b9ad9a', 0.45, 0, 0.1], 12: ['#2f5d49', 0.24, 0, 0.5], 13: ['#6b2230', 0.24, 0, 0.5], 14: ['#b08a58', 0.3, 0, 0.35], 15: ['#ffffff', 0.2, 0, 0], 17: ['#e0a63a', 0.34, 0.6, 0.2], 18: ['#e2b04e', 0.27, 0.92, 0], 19: ['#a8763a', 0.34, 0.85, 0],
  20: ['#6e4425', 0.48, 0, 0.25], 21: ['#46291a', 0.45, 0, 0.3], 22: ['#8c1a22', 0.85, 0, 0], 23: ['#4d2468', 0.85, 0, 0], 24: ['#eadab2', 0.8, 0, 0], 25: ['#6a2a1c', 0.5, 0, 0.25], 26: ['#33302e', 0.5, 0.6, 0], 27: ['#f1e3bd', 0.4, 0, 0.3, 0.5], 28: ['#ffffff', 0.7, 0, 0], 29: ['#ffffff', 0.4, 0, 0.2], 30: ['#ffffff', 0.9, 0, 0, 0.35],
  31: ['#ffffff', 0.45, 0, 0.3], 32: ['#d9a35c', 0.95, 0, 0], 33: ['#8c7d6c', 0.75, 0, 0], 34: ['#c9ccce', 0.24, 0.9, 0], 35: ['#b48a52', 0.95, 0, 0], 37: ['#d9a13c', 0.4, 0.5, 0], 39: ['#fff1d0', 0.5, 0, 0], 40: ['#efe6d6', 0.42, 0, 0.15, 0.12], 41: ['#f2c25a', 0.3, 0, 0], 42: ['#efe4cb', 0.8, 0, 0, 0.2], 43: ['#cfe0dc', 0.05, 0, 1], 44: ['#14100f', 0.8, 0, 0], 45: ['#1a1420', 0.2, 0, 1], 46: ['#a51c1c', 0.3, 0, 0.8],
  47: ['#2f4c8f', 0.4, 0.15, 0.4], 48: ['#a83324', 0.4, 0.15, 0.4], 49: ['#5d7a3c', 0.6, 0, 0.2], 50: ['#f3ead6', 0.35, 0, 0.5], 51: ['#2a2126', 0.35, 0, 0.5], 52: ['#a08f7f', 0.42, 0, 0.12], 54: ['#c4161c', 0.28, 0, 0.8], 55: ['#1d4a56', 0.06, 0, 1], 56: ['#ffffff', 0.7, 0, 0], 57: ['#dfe8ff', 0.5, 0, 0], 58: ['#ff8a2c', 0.6, 0, 0], 59: ['#ffffff', 0.26, 0, 0.1], 60: ['#ffffff', 0.3, 0, 0], 61: ['#e6d8b6', 0.6, 0, 0.1, 0.1], 62: ['#ffb03a', 0.5, 0, 0], 63: ['#e2b04e', 0.3, 0.6, 0],
};
const PI = Math.PI, T = trans, at = (x, y, z, ry = 0, s = 1) => chain(trans(x, y, z), rot(ry, 0, 1, 0), scale(s));
const FLIP = rot(PI / 2, 1, 0, 0), bx = (g, w, h, d, m, M, r = 0.05) => g.add(roundBox(w, h, d, Math.min(r, w / 2.05, h / 2.05, d / 2.05), { mat: m, n: 2 }), M), flat = (g, w, h, d, m, M) => g.add(cube(w, h, d, { mat: m }), M);
export const FY = -6, TF = -5.2; // podlaha v lodi a v místnostech; TF = kde je pod stolem v jednotkách šachovnice

// ---------- stavební články ----------
function column(h, r, m, { cap = R.GOLD, seg = 28, twist = 0, low = false } = {}) { // patka, dřík, hlavice; low = méně plošek (štíhlé a vzdálené sloupy)
  const g = new Mesh(), b = r * 1.45; bx(g, b * 2, r * 0.5, b * 2, R.MARBLE, T(0, r * 0.25, 0), r * 0.08);
  g.add(lathe([[b * 0.98, r * 0.5], [b, r * 0.62], [b * 0.96, r * 0.76], [r * 1.12, r * 0.86, R.MARBLE], [r * 1.12, r * 0.96], [r * 1.2, r * 1.06], [r * 1.12, r * 1.18, R.MARBLE, 1], [r, r * 1.2]], { seg, mat: R.MARBLE }));
  const y0 = r * 1.2, y1 = h - r * 2.5;
  if (twist) { const n = low ? 17 : 26, S = low ? 14 : 24, rows = []; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n, a = twist * i / n * PI * 2; rows.push(Array.from({ length: S }, (_, j) => { const t = j / S * PI * 2, q = r * (0.86 + 0.17 * Math.cos(2 * (t - a))); return [Math.cos(t) * q, y, Math.sin(t) * q]; })); } g.add(skin(rows, (i, j) => m)); }
  else g.add(lathe([[r, y0], [r * 0.99, y0 + (y1 - y0) * 0.35], [r * 0.86, y1, m, 1]], { seg, mat: m }));
  g.add(torus(r * 0.9, r * 0.1, { mat: cap, seg, sides: low ? 5 : 8 }), T(0, y1, 0));
  g.add(loft(storeys([[y1, r * 1.76, r * 1.76], [y1 + r * 0.7, r * 1.9, r * 1.9], [y1 + r * 1.3, r * 2.25, r * 2.25], [y1 + r * 1.9, r * 2.9, r * 2.9]], low ? 2 : 4), cap, { seg: low ? 26 : 40, fold: (t, u) => 1 + 0.10 * Math.cos(8 * t) * (0.35 + u) })); bx(g, r * 3, r * 0.45, r * 3, R.MARBLE, T(0, h - r * 0.28, 0), r * 0.06);
  return g;
}
const cornice = (g, len, M, k = 1, m = R.MARBLE) => { for (const [w, h, y, c] of [[0.35, 0.3, 0, m], [0.62, 0.22, 0.26, R.GOLD], [0.85, 0.32, 0.53, m]]) flat(g, len, h * k, w * k, c, mul(M, T(0, (y + h / 2) * k, w * k / 2))); };
// Stěna v rovině z s otvory zakončenými obloukem: { x, r, y0, ys }
function wall(g, x0, x1, y0, y1, z, holes, m) {
  const H = [...holes].sort((a, b) => a.x - b.x), q = (a, b, c, d) => { if (b - a > 1e-4 && d - c > 1e-4) panel(g, [a, c, z], [b - a, 0, 0], [0, d - c, 0], [0, 0, 1], m); }; let x = x0;
  const cols = [...new Set(H.map((h) => h.x))]; // otvory nad sebou sdílejí sloupec
  for (const cx of cols) { const L = H.filter((h) => h.x === cx).sort((a, b) => a.y0 - b.y0), r = Math.max(...L.map((h) => h.r)); q(x, cx - r, y0, y1); let y = y0;
    for (const h of L) { q(cx - r, cx + r, y, h.y0); if (r - h.r > 1e-4) { q(cx - r, cx - h.r, h.y0, h.ys + h.r); q(cx + h.r, cx + r, h.y0, h.ys + h.r); } const n = 28; for (let i = 0; i < n; i++) { const a = PI * (1 - i / n), b = PI * (1 - (i + 1) / n), P = [[cx + Math.cos(a) * h.r, h.ys + Math.sin(a) * h.r], [cx + Math.cos(b) * h.r, h.ys + Math.sin(b) * h.r]], v = (p) => g.vert([p[0], p[1], z], [0, 0, 1], [0, 0], m); g.quad(v(P[0]), v(P[1]), v([P[1][0], h.ys + h.r]), v([P[0][0], h.ys + h.r])); } y = h.ys + h.r; }
    q(cx - r, cx + r, y, y1); x = cx + r; }
  q(x, x1, y0, y1);
}
function recess(g, { x, r, y0, ys }, z, d, side, top, uv = null) { // výklenek: půlválec a nad ním koncha; uv = obraz viděný zepředu
  const n = 26, c = [], cc = (a) => [x + Math.cos(a) * r, z - Math.sin(a) * d]; for (const y of [y0, ys]) c.push(Array.from({ length: n + 1 }, (_, i) => { const [X, Z] = cc(PI * i / n); return [X, y, Z]; })); g.add(skin(c, side, { close: false }));
  const k = 14, o = []; for (let j = 0; j <= k; j++) { const e = PI / 2 * j / k; o.push(Array.from({ length: n + 1 }, (_, i) => { const a = PI * i / n; return [x + Math.cos(a) * Math.cos(e) * r, ys + Math.sin(e) * r, z - Math.sin(a) * Math.cos(e) * d]; })); }
  const D = skin(o, top, { close: false }); if (uv) for (let i = 0; i < D.v.length; i += 10) { D.v[i + 6] = uv[0] + (uv[2] - uv[0]) * ((D.v[i] - x) / r * 0.5 + 0.5); D.v[i + 7] = uv[1] + (uv[3] - uv[1]) * ((D.v[i + 1] - ys) / r); } g.add(D);
  const f = g.vert([x, y0, z], [0, 1, 0], [0, 0], R.MARBLE), F = Array.from({ length: n + 1 }, (_, i) => { const [X, Z] = cc(PI * i / n); return g.vert([X, y0, Z], [0, 1, 0], [0, 0], R.MARBLE); }); for (let i = 0; i < n; i++) g.tri(f, F[i], F[i + 1]);
}
const archivolt = (g, { x, r, ys }, z, w, d, m, legs = 0) => { const n = 40, rows = []; for (const [q, e] of [[r, 0], [r, d], [r + w, d], [r + w, 0]]) rows.push([...(legs ? [[x + q, ys - legs, z + e]] : []), ...Array.from({ length: n + 1 }, (_, i) => { const a = PI * i / n; return [x + Math.cos(a) * q, ys + Math.sin(a) * q, z + e]; }), ...(legs ? [[x - q, ys - legs, z + e]] : [])]); for (let k = 0; k < 3; k++) g.add(skin([rows[k], rows[k + 1]], m, { close: false })); };

// ---------- socha anděla: čtyři kůry, čtyři síly ----------
function feather(L, w, m, tip = m) { const P = smooth([[-w * 0.35, 0, 1], [w * 0.35, 0, 1], [w * 0.5, L * 0.45], [w * 0.34, L * 0.86], [0, L, 1], [-w * 0.34, L * 0.86], [-w * 0.5, L * 0.45]], 2); return plate(P, 0.07, 0.02, m, { edge: tip, back: false }); }
function wing(len, m, tip, { spread = 1, n = 9 } = {}) { // křídlo roste z ramene nahoru a do strany (+x); tři řady per
  const g = new Mesh(), arm = curve([[0, 0, 0], [0.5, 0.75, -0.12], [1.05, 1.25, -0.2], [1.5, 1.2, -0.24]], 6).map((p) => p.map((v, i) => v * len * (i === 0 ? spread : 1)));
  g.add(tube(arm, (t) => (0.17 - t * 0.09) * len, { mat: m, sides: 9 }));
  [[1.95, 0.36, 0, 1], [1.2, 0.33, 0.07, 0], [0.62, 0.3, 0.13, 0]].forEach(([L, w, z, long], row) => { for (let i = 0; i < n; i++) { const t = (i + 0.4) / n, p = arm[Math.min(arm.length - 1, Math.round(t * (arm.length - 1)))], a = -PI + (0.10 + 0.62 * t ** 1.4) * spread, l = L * len * (long ? 0.62 + 0.55 * t : 0.7 + 0.35 * t); g.add(feather(l, w * len, m, long || row === 1 ? tip : m), chain(T(p[0], p[1], p[2] + z), rot(a, 0, 0, 1), rot(-0.06 * row, 1, 0, 0))); } });
  return g;
}
function angel(kind) { DETAIL.k = 0.5; try { return angel1(kind); } finally { DETAIL.k = 0.68; } }
function angel1(kind) {
  const g = new Mesh(), S = R.STATUE, G = R.GOLD, W = [S, S, R.BLUEG, R.ROSSOG][kind - 1], fold = (t, u) => 1 + 0.10 * (1 - u) ** 0.9 * Math.sin(11 * t + 1.7 * Math.sin(2 * t) + u * 2.6) + 0.035 * (1 - u) * Math.sin(23 * t + u * 3);
  g.add(loft(storeys([[0, 2.35, 1.75], [0.12, 2.45, 1.85], [0.9, 2.1, 1.55], [1.9, 1.78, 1.3], [2.75, 1.55, 1.12], [3.35, 1.36, 0.98], [3.6, 1.4, 1.0]], 5), S, { seg: 72, fold }));
  g.add(loft(storeys([[3.42, 1.4, 1.0], [3.56, 1.6, 1.14], [4.0, 1.56, 1.08], [4.55, 1.68, 1.0], [4.88, 1.42, 0.86], [5.06, 0.86, 0.62], [5.18, 0.46, 0.44], [5.5, 0.38, 0.4]], 4), S, { seg: 56, fold: (t, u) => 1 + 0.05 * Math.sin(9 * t + u * 7) * (1 - u) ** 0.8 }));
  g.add(torus(0.72, 0.07, { mat: G, seg: 40, sides: 8 }), chain(T(0, 3.52, 0), scale(1, 1, 0.75))); g.add(torus(0.44, 0.06, { mat: G, seg: 32, sides: 8 }), chain(T(0, 5.02, 0.03), scale(1, 1, 0.8)));
  for (const s of [-1, 1]) g.add(tube(curve([[s * 0.12, 3.48, 0.56], [s * 0.2, 2.9, 0.68], [s * 0.26, 2.1, 0.82]], 5), 0.055, { mat: G, sides: 7 }));
  // hlava, vlasy, obličej
  g.add(ball(0.5, { mat: S, seg: 30 }), chain(T(0, 5.92, 0.05), scale(0.8, 1.02, 0.88)));
  { const hair = kind > 2 ? G : S; let q = 11 + kind; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; g.add(ball(0.5, { mat: hair, seg: 22 }), chain(T(0, 6.0, -0.06), scale(0.86, 1.0, 0.9))); // kadeře
    for (let j = 0; j < 6; j++) { const e = -0.75 + j * 0.42, n = Math.round(15 * Math.cos(e)) + 1; for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * PI * 2, c = Math.cos(e), z = Math.cos(a) * c, y = Math.sin(e); if (z > 0.42 && y < 0.62) continue; g.add(ball(0.13 + r() * 0.035, { mat: hair, seg: 8 }), chain(T(Math.sin(a) * c * 0.43, 6.02 + y * 0.5, -0.04 + z * 0.45), scale(1, 1.15, 1))); } } }
  g.add(roundBox(0.1, 0.24, 0.14, 0.045, { mat: S, n: 2 }), chain(T(0, 5.9, 0.5), rot(-0.12, 1, 0, 0))); g.add(roundBox(0.2, 0.05, 0.06, 0.02, { mat: S, n: 1 }), T(0, 5.7, 0.47)); for (const s of [-1, 1]) g.add(ball(0.05, { mat: R.GREY, seg: 10 }), chain(T(s * 0.15, 5.98, 0.455), scale(1.2, 0.6, 0.6)));
  const arm = (P, r0 = 0.27, r1 = 0.15) => { g.add(tube(curve(P, 6), (t) => r0 + (r1 - r0) * t + 0.05 * Math.sin(t * 16) * (1 - t), { mat: S, sides: 12 })); const e = P[P.length - 1]; g.add(ball(0.17, { mat: S, seg: 14 }), chain(T(...e), scale(0.9, 1.15, 0.8))); }, sleeve = (p, r) => g.add(ball(r, { mat: S, seg: 16 }), chain(T(...p), scale(1, 1.25, 0.9)));
  const put = (w, x, y, z, r) => { g.add(w, chain(T(x, y, z), rot(r, 0, 0, 1), rot(-0.24, 0, 1, 0))); const m = new Mesh().add(w, scale(-1, 1, 1)); for (let i = 0; i < m.i.length; i += 3) [m.i[i], m.i[i + 1]] = [m.i[i + 1], m.i[i]]; g.add(m, chain(T(-x, y, z), rot(-r, 0, 0, 1), rot(0.24, 0, 1, 0))); };
  if (kind === 1) { // Anděl zvěstuje: lilie a zdvižená ruka
    put(wing(1.1, W, G, { spread: 0.6, n: 8 }), 0.34, 4.35, -0.5, 0.06); arm([[0.72, 4.72, 0], [1.02, 4.1, 0.3], [0.82, 4.45, 0.82], [0.8, 4.95, 0.9]]); arm([[-0.72, 4.72, 0], [-1.05, 4.0, 0.15], [-0.86, 3.62, 0.72]]); sleeve([1.0, 4.12, 0.32], 0.3); sleeve([-1.03, 3.98, 0.2], 0.3);
    g.add(tube(curve([[-0.95, 1.7, 0.95], [-0.86, 3.6, 0.8], [-0.98, 5.1, 0.7], [-1.12, 5.75, 0.66]], 6), 0.035, { mat: G, sides: 7 })); for (const [x, y, a] of [[-1.12, 5.72, 0.1], [-0.82, 5.35, -0.8], [-1.28, 5.05, 0.9]]) for (let i = 0; i < 6; i++) g.add(feather(0.36, 0.16, S, G), chain(T(x, y, 0.68), rot(a, 0, 0, 1), rot(i * 1.047, 0, 1, 0), rot(0.55, 1, 0, 0)));
  } else if (kind === 2) { // Archanděl: meč a váhy
    put(wing(1.2, W, G, { spread: 0.56 }), 0.34, 4.3, -0.52, 0.07); arm([[0.74, 4.72, 0], [1.15, 4.2, 0.2], [1.2, 4.35, 0.75]]); arm([[-0.74, 4.72, 0], [-1.12, 4.05, 0.1], [-0.98, 3.75, 0.75]]); sleeve([1.12, 4.24, 0.24], 0.31); sleeve([-1.1, 4.06, 0.2], 0.31);
    g.add(loft(storeys([[3.55, 1.52, 1.1], [3.8, 1.74, 1.24], [4.3, 1.8, 1.26], [4.72, 1.86, 1.14], [4.95, 1.5, 0.98]], 4), G, { seg: 48 })); // krunýř
    g.add(plate([[-0.09, 0.4], [0.09, 0.4], [0.085, 3.1], [0, 3.45], [-0.085, 3.1]], 0.05, 0.02, R.SILVER), T(1.2, 4.1, 0.8)); bx(g, 0.72, 0.11, 0.13, G, T(1.2, 4.52, 0.8)); g.add(cyl(0.055, 0.5, { mat: R.LEATHER, seg: 10 }), T(1.2, 4.02, 0.8)); g.add(ball(0.1, { mat: G, seg: 12 }), T(1.2, 3.98, 0.8));
    bx(g, 1.5, 0.06, 0.06, G, chain(T(-0.98, 3.52, 0.82), rot(0.09, 0, 0, 1)), 0.02); g.add(cyl(0.02, 0.3, { mat: G, seg: 8 }), T(-0.98, 3.5, 0.82)); for (const s of [-1, 1]) { const y = 3.52 + s * 0.066; for (const [u, v] of [[-0.2, 0], [0.2, 0], [0, 0.2]]) g.add(rod([-0.98 + s * 0.72, y, 0.82], [-0.98 + s * 0.72 + u, y - 0.72, 0.82 + v - 0.05], 0.012, { mat: G, seg: 6 })); g.add(lathe([[0, 0], [0.16, 0.03], [0.27, 0.12], [0.25, 0.12], [0.14, 0.05], [0, 0.03]], { seg: 22, mat: G }), T(-0.98 + s * 0.72, y - 0.84, 0.82)); }
  } else if (kind === 3) { // Cherubín: čtyři modrá křídla a otevřená kniha
    put(wing(1.24, W, G, { spread: 0.55 }), 0.34, 4.45, -0.56, 0.0); put(wing(1.02, W, G, { spread: 0.5, n: 8 }), 0.42, 3.55, -0.42, -0.36); arm([[0.74, 4.72, 0], [1.1, 4.0, 0.25], [0.5, 3.92, 0.95]]); arm([[-0.74, 4.72, 0], [-1.1, 4.0, 0.25], [-0.5, 3.92, 0.95]]); sleeve([1.06, 4.02, 0.3], 0.31); sleeve([-1.06, 4.02, 0.3], 0.31);
    for (const s of [-1, 1]) { const Q = chain(T(s * 0.4, 4.32, 1.02), rot(-0.35, 1, 0, 0), rot(-s * 0.3, 0, 1, 0)); bx(g, 0.84, 1.1, 0.07, R.LEATHER, Q, 0.02); bx(g, 0.76, 1.0, 0.08, R.VELLUM, mul(Q, T(-s * 0.02, 0, 0.05)), 0.02); for (let i = 0; i < 5; i++) flat(g, 0.54, 0.035, 0.012, R.INK, mul(Q, T(-s * 0.02, 0.32 - i * 0.16, 0.095))); }
  } else { // Serafín: šest rudých křídel a plamen v dlaních
    put(wing(1.32, W, G, { spread: 0.36 }), 0.3, 4.6, -0.68, 0.18); put(wing(1.26, W, G, { spread: 0.58 }), 0.36, 4.1, -0.55, -0.08); put(wing(0.98, W, G, { spread: 0.34, n: 8 }), 0.46, 3.0, 0.1, -0.42); arm([[0.74, 4.72, 0], [1.08, 4.0, 0.3], [0.34, 4.15, 1.0]]); arm([[-0.74, 4.72, 0], [-1.08, 4.0, 0.3], [-0.34, 4.15, 1.0]]); sleeve([1.04, 4.02, 0.34], 0.31); sleeve([-1.04, 4.02, 0.34], 0.31);
    g.add(lathe([[0, 0], [0.2, 0.03], [0.34, 0.16], [0.36, 0.26], [0.32, 0.26], [0.2, 0.1], [0, 0.08]], { seg: 26, mat: G }), T(0, 4.22, 1.02));
  }
  return g;
}
function halo(kind) { const g = new Mesh(), r = 0.82 + kind * 0.08; g.add(torus(r, 0.05, { mat: R.LIGHT, seg: 48, sides: 8 }), FLIP); g.add(torus(r * 0.8, 0.022, { mat: R.LIGHT, seg: 44, sides: 6 }), FLIP); const n = [0, 12, 24, 36][kind - 1]; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, L = kind === 4 ? (i % 2 ? 0.5 : 0.28) : 0.26; g.add(lathe([[0.035, 0], [0.028, L * 0.4], [0, L]], { seg: 6, mat: R.LIGHT }), chain(rot(a, 0, 0, 1), T(0, r + 0.04, 0))); } return g; }
function pedestal(uv, asp, w = 3.1, h = 1.7) { const g = new Mesh(); bx(g, w, 0.26, 2.7, R.MARBLE, T(0, 0.13, 0)); flat(g, w - 0.34, h - 0.56, 2.36, R.MARBLE, T(0, h / 2, 0)); bx(g, w - 0.06, 0.3, 2.6, R.MARBLE, T(0, h - 0.15, 0)); const c = Math.min((h - 0.66) / asp, w - 0.44); g.add(card(c, c * asp, uv, R.PAINT), T(0, h / 2 - 0.02, 1.19)); return g; }

// ---------- svatý stolec podle fotografie ----------
const K = 1 / 20.83, sx = (X) => (X - 80) * K, sy = (Y) => (250 - Y) * K;
function throne(uv) {
  const g = new Mesh(), tex = (X0, Y0, X1, Y1) => { const u = (X) => uv[0] + (uv[2] - uv[0]) * X / 160, v = (Y) => uv[1] + (uv[3] - uv[1]) * (1 - Y / 250); return [u(X0), v(Y1), u(X1), v(Y0)]; };
  const face = (X0, Y0, X1, Y1, z, m = R.PAINT) => g.add(card((X1 - X0) * K, (Y1 - Y0) * K, tex(X0, Y0, X1, Y1), m), T(sx((X0 + X1) / 2), sy((Y0 + Y1) / 2), z)), block = (X0, Y0, X1, Y1, z0, z1, m = R.MARBLE) => { flat(g, (X1 - X0) * K, (Y1 - Y0) * K, z1 - z0, m, T(sx((X0 + X1) / 2), sy((Y0 + Y1) / 2), (z0 + z1) / 2)); };
  const bez = (a, b, c, d, n = 9) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
  let P = [[25, 151], [25, 52], ...bez([25, 52], [25, 36], [38, 22], [56, 15.5]), ...bez([56, 15.5], [60, 6.5], [69, 2], [80, 2]), ...bez([80, 2], [91, 2], [100, 6.5], [104, 15.5]), ...bez([104, 15.5], [122, 22], [135, 36], [135, 52]), [135, 151]];
  P = P.map(([X, Y]) => [sx(X), sy(Y)]).reverse(); if (P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) < 0) P.reverse();
  g.add(plate(P, 0.85, 0.05, R.PAINT, { edge: R.MARBLE, back: R.MARBLE, uv: tex(25, 2, 135, 151) }), T(0, 0, -1.55));
  block(27, 146, 133, 180, -1.95, -0.4); block(27, 180, 133, 215, -1.9, 1.5); face(27, 180, 133, 215, 1.505);
  for (const [a, b] of [[13, 28], [132, 147]]) { block(a, 148, b, 215, -1.8, 1.72); face(a, 148, b, 215, 1.725); const s = a < 80 ? -1 : 1; for (const e of [-0.62, 0.62]) g.add(card(1.1, 2.6, tex(27, 24, 34, 60), R.MARBLE), chain(T(sx(a < 80 ? a : b) + s * 0.006, sy(182), e * 1.35), rot(s * PI / 2, 0, 1, 0))); }
  for (const [a, b] of [[9.5, 31.5], [128.5, 150.5]]) { bx(g, (b - a) * K, 0.56, 3.75, R.CREAM, T(sx((a + b) / 2), sy(141.5), -0.02), 0.2); g.add(box4((b - a) * K * 1.02, 0.1, 3.78, R.GOLD), T(sx((a + b) / 2), sy(146.6), -0.02)); }
  bx(g, 88 * K, 0.72, 2.95, R.CREAM, T(0, sy(172.6), 0.1), 0.24); for (const y of [sy(178.2), sy(167.5)]) g.add(box4(86 * K, 0.055, 2.9, R.GOLD), T(0, y, 0.12)); bx(g, 78 * K, 1.9, 0.9, R.CREAM, chain(T(0, sy(148), -0.72), rot(-0.13, 1, 0, 0)), 0.3);
  for (const s of [-1, 1]) g.add(ball(0.13, { mat: R.GOLD, seg: 14 }), T(s * 43.5 * K, sy(172), 1.52));
  block(11.5, 215, 148.5, 223, -1.95, 2.3); face(11.5, 215, 148.5, 223, 2.305); block(8, 223, 152, 250, -1.95, 2.95); face(8, 223, 152, 250, 2.955);
  return g;
}
const box4 = (w, h, d, m) => roundBox(w, h, d, Math.min(w, h, d) * 0.45, { mat: m, n: 2 });

// ---------- věci ----------
function candlestick(h, uv) { // svícen, vosk ve výšce h − 1.7 až h; počátek svíčky (kvůli prosvítání) je u plamene
  const g = new Mesh(), H = h - 1.75; for (let i = 0; i < 3; i++) { const a = i * 2.0944 + PI / 6; g.add(tube(curve([[0, 0.55, 0], [Math.cos(a) * 0.32, 0.36, Math.sin(a) * 0.32], [Math.cos(a) * 0.6, 0.06, Math.sin(a) * 0.6]], 5), (t) => 0.12 - 0.04 * t, { mat: R.GOLD, sides: 8 })); g.add(ball(0.12, { mat: R.GOLD, seg: 12 }), T(Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.6)); }
  const k = H; g.add(lathe([[0, 0.4], [0.24, 0.44], [0.3, 0.55], [0.14, 0.72], [0.1, 0.9], [0.1, k * 0.36], [0.24, k * 0.40], [0.27, k * 0.43], [0.22, k * 0.46], [0.1, k * 0.49], [0.09, k * 0.74], [0.18, k * 0.78], [0.2, k * 0.8], [0.1, k * 0.84], [0.1, k - 0.3], [0.2, k - 0.2], [0.44, k - 0.05], [0.47, k + 0.02], [0.42, k + 0.02], [0.18, k - 0.1], [0, k - 0.1]], { seg: 28, mat: R.GOLD }));
  return g;
}
function wax(uv, L = 1.75) { const g = new Mesh(), r = 0.2; g.add(lathe([[r, -L], [r, -0.1, R.WAX], [r * 0.92, -0.02], [r * 0.5, -0.05], [0, -0.07]], { seg: 24, mat: R.WAX })); g.add(rod([0, -0.08, 0], [0.012, 0.09, 0], 0.016, { mat: R.BLACK, seg: 6 })); for (const [a, l] of [[0.7, 0.5], [2.4, 0.32], [4.2, 0.62]]) g.add(tube([[Math.cos(a) * r, -0.04, Math.sin(a) * r], [Math.cos(a) * (r + 0.02), -l * 0.6, Math.sin(a) * (r + 0.02)], [Math.cos(a) * (r + 0.012), -l, Math.sin(a) * (r + 0.012)]], (t) => 0.035 + 0.02 * t, { mat: R.WAX, sides: 7 }));
  if (!uv) return g; const n = 8, w = 1.7, rows = [0, 1].map((v) => Array.from({ length: n + 1 }, (_, i) => { const t = PI / 2 + w * (0.5 - i / n); return [Math.cos(t) * (r + 0.004), -L + 0.16 + v * 0.98, Math.sin(t) * (r + 0.004)]; })); g.add(skin(rows, R.PAINT, { close: false, uv, flip: true })); return g; }
function table() { // mramorová deska na čtyřech točených sloupcích, v jednotkách šachovnice
  const g = new Mesh(), W = 14.2, D = 11.2; for (const [w, h, d, y, m] of [[W, 0.34, D, -0.19, R.MARBLE], [W - 0.5, 0.2, D - 0.5, -0.46, R.GOLD], [W - 0.9, 0.46, D - 0.9, -0.79, R.MARBLE]]) bx(g, w, h, d, m, T(0, y, 0), 0.06);
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(column(-TF - 1, 0.42, R.MARBLE, { twist: 1.8 * x }), T(x * 5.8, TF, z * 4.3));
  return g;
}
function lectern(uv, asp) { // pult s knihou na řetězu
  const g = new Mesh(); bx(g, 2.3, 0.35, 2.0, R.WOOD2, T(0, 0.18, 0), 0.08); g.add(lathe([[0.75, 0.35], [0.7, 0.55], [0.34, 0.75], [0.26, 1.2], [0.36, 1.7], [0.24, 2.3], [0.2, 3.2], [0.34, 3.7], [0.46, 3.95], [0.5, 4.15]], { seg: 26, mat: R.WOOD })); const Q = chain(T(0, 4.5, 0), rot(0.62, 1, 0, 0));
  bx(g, 4.0, 0.2, 2.9, R.WOOD, Q, 0.05); bx(g, 4.0, 0.24, 0.18, R.WOOD2, mul(Q, T(0, 0.2, 1.42)), 0.05); for (const s of [-1, 1]) bx(g, 0.16, 0.9, 2.3, R.WOOD2, mul(Q, T(s * 1.7, -0.4, 0)), 0.05);
  bx(g, 3.62, 0.12, 2.42, R.LEATHER, mul(Q, T(0, 0.17, 0.05)), 0.05); for (const s of [-1, 1]) { const n = 12, rows = [0, 1].map((v) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [s * u * 1.74, 0.29 + 0.24 * Math.sin(PI * Math.min(1, u * 1.12) ** 0.55) * (1 - u * 0.35), 1.2 - v * 2.3]; })), a = (uv[0] + uv[2]) / 2, U = s > 0 ? [a, uv[1], uv[2], uv[3]] : [a, uv[1], uv[0], uv[3]]; g.add(skin(rows, R.PAINT, { close: false, uv: U, flip: s > 0 }), Q); bx(g, 1.7, 0.16, 2.28, R.VELLUM, mul(Q, T(s * 0.87, 0.2, 0.05)), 0.06); }
  for (let i = 0; i < 15; i++) { const t = i / 14, p = [1.82 + 0.5 * Math.sin(t * PI) * 0.5, 0.22 - t * 1.9 - Math.sin(t * PI) * 0.5, 0.9 - t * 0.8]; g.add(torus(0.1, 0.028, { mat: R.IRON, seg: 12, sides: 6 }), chain(Q, T(...p), rot(i % 2 ? PI / 2 : 0, 0, 1, 0), FLIP, scale(1, 1, 1.4))); }
  flat(g, 0.1, 0.02, 2.5, R.VELVET, mul(Q, T(0.05, 0.56, 0.1))); return g;
}
function desk() { // písařský stůl
  const g = new Mesh(), w = 6.6, d = 3.5, h = 4.4; bx(g, w, 0.26, d, R.WOOD, T(0, h - 0.13, 0), 0.05); bx(g, w - 0.7, 0.6, d - 0.7, R.WOOD2, T(0, h - 0.5, 0), 0.04); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(lathe([[0.26, 0], [0.26, 0.4], [0.14, 0.5], [0.22, 1.1], [0.24, 1.9], [0.13, 2.6], [0.2, 2.8], [0.2, h - 0.7]], { seg: 18, mat: R.WOOD }), T(x * (w / 2 - 0.55), 0, z * (d / 2 - 0.5))); for (const z of [-1, 1]) bx(g, w - 1.2, 0.22, 0.2, R.WOOD2, T(0, 0.55, z * (d / 2 - 0.5)), 0.04);
  // kalamář, vosky a svitky
  g.add(lathe([[0, 0], [0.34, 0.01], [0.38, 0.1], [0.34, 0.34], [0.2, 0.46], [0.24, 0.54], [0.17, 0.54], [0.14, 0.4], [0, 0.4, R.INK]], { seg: 26, mat: R.BRONZE }), T(1.75, h, -0.55)); for (const [x, z, a, r] of [[-2.35, -1.05, 0.2, 0.2], [-2.3, -0.62, 0.12, 0.18], [-2.33, -0.82, 0.16, 0.19]]) { const y = h + (r === 0.19 ? 0.5 : 0.2); g.add(rod([x - 0.7, y, z], [x + 0.8, y, z + a * 0.3], r, { mat: R.VELLUM, seg: 16 })); g.add(rod([x - 0.72, y, z], [x + 0.82, y, z + a * 0.3], r * 0.5, { mat: R.BLACK, seg: 10 })); }
  return g;
}
function quill() { const g = new Mesh(); g.add(tube([[0, 0, 0], [0.1, 0.9, 0], [0.34, 1.9, 0]], (t) => 0.028 - t * 0.014, { mat: R.VELLUM, sides: 6 })); g.add(plate(smooth([[0.06, 0.55, 1], [0.24, 0.9], [0.46, 1.5], [0.42, 2.1, 1], [0.14, 1.6], [0.0, 1.0]], 5), 0.02, 0.006, R.CREAM)); return g; }
function stamp(m) { const g = new Mesh(); g.add(lathe([[0, 0], [0.22, 0.008], [0.235, 0.05], [0.227, 0.1], [0.12, 0.16], [0.09, 0.3], [0.15, 0.42], [0.17, 0.56], [0.1, 0.68], [0, 0.7]], { seg: 22, mat: R.GOLD })); g.add(torus(0.13, 0.03, { mat: m, seg: 20, sides: 6 }), T(0, 0.36, 0)); return g; }
// Kapka vosku: jednobarevná, nebo napůl ze dvou barev. Uprostřed je ploška, na kterou dopadne pečetidlo.
const WAXS = 0.72; // jak velké jsou vosky na stole
const DROP = [[0, 0.36], [0.05, 0.39], [0.1, 0.365], [0.12, 0.3], [0.085, 0.27]], DIP = 0.085;
function sealwax(a, b = a) {
  const g = new Mesh(), n = 20, half = (m, from) => { const rows = DROP.map(([y, r], i) => Array.from({ length: n + 1 }, (_, j) => { const t = from + j / n * PI, q = r * (1 + (0.07 * Math.sin(5 * t + 1) + 0.04 * Math.sin(3 * t)) * (i < 3 ? 1 : 0.45)); return [Math.cos(t) * q, y, Math.sin(t) * q]; })); g.add(skin(rows, m, { close: false })); const top = rows[rows.length - 1], o = g.vert([0, DIP, 0], [0, 1, 0], [0, 0], m), v = top.map((p) => g.vert(p, [0, 1, 0], [0, 0], m)); for (let j = 0; j < n; j++) g.tri(o, v[j + 1], v[j]); };
  half(a, -1.1); half(b, PI - 1.1); return g;
}
// Otisk pečetidla: papežský kříž a pod ním zkřížené klíče, kolem perlovec. Je to jen tvar vtlačený do vosku: má jeho barvu
// (u dvojbarevného na každé půlce jinou) a vidět je díky tomu, že prohlubně kolem vystouplého obrazu jsou ve stínu.
function imprint(a, b = a) {
  const g = new Mesh(), W = R.WHITEWAX, bar = (x, y, w, h, t = 0) => g.add(roundBox(w, h, 0.05, 0.009, { mat: W, n: 2 }), chain(T(x, y, 0.004), rot(t, 0, 0, 1))), ring = (x, y, r, q) => g.add(torus(r, q, { mat: W, seg: 30, sides: 8 }), chain(T(x, y, 0.006), FLIP, scale(1, 1.9, 1)));
  ring(0, 0, 0.226, 0.011); for (let i = 0; i < 26; i++) { const t = i / 26 * PI * 2; g.add(ball(0.0115, { mat: W, seg: 8 }), chain(T(Math.cos(t) * 0.2, Math.sin(t) * 0.2, 0.008), scale(1, 1, 1.5))); }
  bar(0, 0.085, 0.026, 0.2); for (const [y, w] of [[0.15, 0.062], [0.113, 0.094], [0.07, 0.128]]) bar(0, y, w, 0.021);
  for (const s of [-1, 1]) { const t = -s * 0.86, c = Math.sin(0.86) * s, d = Math.cos(0.86), P = (k, e = 0) => [k * c + e * d, -0.075 + k * d - e * c]; bar(...P(0), 0.022, 0.24, t); ring(...P(-0.145), 0.027, 0.0095); bar(...P(0.09, s * 0.026), 0.046, 0.05, t); bar(...P(-0.108), 0.044, 0.016, t); } /* zuby klíčů míří ven a vzhůru */
  for (let k = 0; k < g.v.length; k += 10) g.v[k + 9] = 0.42 + 0.58 * Math.min(1, Math.max(0, (g.v[k + 2] - 0.002) / 0.02)); // paty vystouplých míst jsou ve stínu
  { const n = 40, o = g.vert([0, 0, 0.003], [0, 0, 1], [0, 0], W, 1), v = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * PI * 2; return g.vert([Math.cos(t) * 0.226, Math.sin(t) * 0.226, 0.003], [0, 0, 1], [0, 0], W, 0.9); }); for (let i = 0; i < n; i++) g.tri(o, v[i], v[i + 1]); }
  return halves(new Mesh().add(g, rot(-PI / 2, 1, 0, 0)), a, b);
}
// Rozdělí těleso stejnou čarou, jakou má dvojbarevný vosk (sealwax), a každé půlce dá její barvu
function halves(g, a, b) {
  const o = new Mesh(), t = PI / 2 - 1.1, nx = Math.cos(t), nz = Math.sin(t), far = (p) => p[0] * nx + p[2] * nz, get = (i) => g.v.slice(i * 10, i * 10 + 10), mid = (p, q) => { const k = far(p) / (far(p) - far(q)); return p.map((v, i) => v + (q[i] - v) * k); };
  for (let i = 0; i < g.i.length; i += 3) { const L = [0, 1, 2].map((j) => get(g.i[i + j])); for (const [s, m] of [[1, a], [-1, b]]) { const P = []; L.forEach((p, j) => { const q = L[(j + 1) % 3], u = s * far(p), v = s * far(q); if (u >= 0) P.push(p); if (u * v < 0) P.push(mid(p, q)); }); if (P.length < 3) continue; const n = o.count; for (const p of P) o.v.push(...p.slice(0, 8), m, p[9]); for (let j = 1; j < P.length - 1; j++) o.tri(n, n + j, n + j + 1); } }
  return o;
}
function die() { // kostěná kostka: oka jsou jen naznačená tmavými důlky
  const g = new Mesh(), s = 0.62, h = s / 2, S = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
  g.add(roundBox(s, s, s, 0.09, { mat: R.CREAM, n: 3 })); [[5, 0, 0], [2, PI / 2, 0], [6, -PI / 2, 0], [1, PI, 0], [3, 0, PI / 2], [4, 0, -PI / 2]].forEach(([n, ax, ay]) => { for (const [x, y] of S[n]) g.add(cyl(0.055, 0.012, { mat: R.BLACK, seg: 12 }), chain(rot(ay, 0, 1, 0), rot(ax, 1, 0, 0), T(x * 0.155, h + 0.001, y * 0.155))); });
  return g;
}
export function hourglass() { const g = new Mesh(); for (const y of [0.09, 2.31]) g.add(lathe([[0, -0.09], [0.72, -0.09], [0.78, -0.03], [0.78, 0.03], [0.7, 0.09], [0, 0.09]], { seg: 32, mat: R.WOOD }), T(0, y, 0)); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, c = Math.cos(a) * 0.62, s = Math.sin(a) * 0.62; g.add(lathe([[0.05, 0], [0.09, 0.3], [0.05, 0.6], [0.045, 1.05], [0.09, 1.1], [0.045, 1.15], [0.05, 1.6], [0.09, 1.9], [0.05, 2.2]], { seg: 10, mat: R.GOLD }), T(c, 0.1, s)); }
  g.add(lathe([[0, 0], [0.44, 0.0], [0.4, 0.16], [0.2, 0.36], [0.02, 0.5]], { seg: 26, mat: R.SAND }), T(0, 0.2, 0)); g.add(lathe([[0.012, 0], [0.1, 0.18], [0.3, 0.44], [0.36, 0.56], [0, 0.54]], { seg: 26, mat: R.SAND }), T(0, 1.24, 0)); g.add(cyl(0.012, 0.75, { mat: R.SAND, seg: 6 }), T(0, 0.55, 0)); return g; }
const bulbs = () => lathe([[0.3, 0.18], [0.5, 0.3], [0.54, 0.5], [0.44, 0.78], [0.2, 1.04], [0.055, 1.2], [0.2, 1.36], [0.44, 1.62], [0.54, 1.9], [0.5, 2.1], [0.3, 2.22]], { seg: 30, mat: R.GLASS });
function altar(uv, asp) { // oltářní stůl s kosmatským čelem a zlaceným rámem na sedm desek
  const g = new Mesh(), w = 10.4, h = 3.5, d = 2.6; bx(g, w + 0.8, 0.4, d + 1.0, R.MARBLE, T(0, 0.2, 0.2)); flat(g, w, h - 0.7, d, R.MARBLE, T(0, h / 2 + 0.05, 0)); for (const x of [-3.4, 0, 3.4]) { bx(g, 3.1, 2.0, 0.08, R.GOLD, T(x, 1.78, d / 2 + 0.02), 0.03); g.add(card(2.86, 1.76, uv.pole, R.PAINT), T(x, 1.78, d / 2 + 0.07)); g.add(cyl(0.62, 0.08, { mat: x ? R.VERDE : R.PORPHYRY, seg: 40 }), chain(T(x, 1.78, d / 2 + 0.06), FLIP)); g.add(torus(0.66, 0.06, { mat: R.GOLD, seg: 40, sides: 8 }), chain(T(x, 1.78, d / 2 + 0.11), FLIP)); }
  bx(g, w + 0.5, 0.3, d + 0.5, R.MARBLE, T(0, h - 0.15, 0)); bx(g, w - 1.6, 0.05, d + 0.56, R.CREAM, T(0, h + 0.02, 0), 0.02); flat(g, w - 1.6, 0.75, 0.04, R.CREAM, T(0, h - 0.35, d / 2 + 0.29)); flat(g, w - 1.6, 0.1, 0.06, R.GOLD, T(0, h - 0.7, d / 2 + 0.29)); // plátno
  bx(g, w + 0.2, 0.62, 0.95, R.GOLD, T(0, h + 0.36, -0.55), 0.06); g.add(card(w - 0.3, 0.36, uv.beranci, R.GILT), T(0, h + 0.36, -0.065)); return g;
}
export const PANELS = (() => { const L = []; let x = -5.0; for (let i = 0; i < 7; i++) { const c = i === 3, w = c ? 1.62 : 1.26, h = w * (c ? 560 / 230 : 2.2); x += w / 2 + (i ? 0.1 : 0.06); L.push({ x, w, h }); x += w / 2 + 0.1; } const m = (L[0].x + L[6].x) / 2; L.forEach((p) => { p.x -= m; }); return L; })();
function frames7() { const g = new Mesh(); PANELS.forEach(({ x, w, h }, i) => { const o = w / 2 + 0.1, t = i === 3 ? 1.05 : 0.8; for (const s of [-1, 1]) bx(g, 0.13, h + 0.2, 0.34, R.GOLD, T(x + s * (w / 2 + 0.05), h / 2, 0), 0.03); bx(g, w + 0.2, 0.14, 0.3, R.GOLD, T(x, 0.02, 0), 0.03); g.add(plate(smooth([[-o, 0, 1], [o, 0, 1], [o * 0.55, t * 0.45], [0, t, 1], [-o * 0.55, t * 0.45]], 5), 0.3, 0.04, R.GOLD), T(x, h + 0.02, 0)); g.add(cyl(0.17, 0.06, { mat: i % 2 ? R.VERDE : R.PORPHYRY, seg: 18 }), chain(T(x, h + 0.02 + t * 0.32, 0.14), FLIP)); g.add(ball(0.09, { mat: R.GOLD, seg: 12 }), T(x, h + t + 0.06, 0)); flat(g, w + 0.1, h, 0.06, R.WOOD2, T(x, h / 2, -0.1)); });
  for (let i = 0; i <= 7; i++) { const a = PANELS[Math.max(0, i - 1)], b = PANELS[Math.min(6, i)], x = i === 0 ? b.x - b.w / 2 - 0.16 : i === 7 ? a.x + a.w / 2 + 0.16 : (a.x + a.w / 2 + b.x - b.w / 2) / 2, h = Math.max(i ? a.h : 0, i < 7 ? b.h : 0); g.add(lathe([[0.1, 0], [0.1, h], [0.15, h + 0.06], [0.08, h + 0.2], [0, h + 0.75]], { seg: 10, mat: R.GOLD }), T(x, 0, 0.08)); } return g; }
function bell() { const g = new Mesh(); g.add(lathe([[1.02, 0], [1.1, 0.06], [1.04, 0.2], [0.84, 0.62], [0.68, 1.15], [0.62, 1.55], [0.5, 1.8], [0.2, 1.92], [0, 1.94]], { seg: 44, mat: R.BRONZE })); g.add(lathe([[1.02, 0], [0.74, 0.6], [0.55, 1.4], [0, 1.6]].reverse(), { seg: 40, mat: R.BLACK })); for (const [r, y] of [[0.97, 0.3], [0.71, 1.06], [0.65, 1.38]]) g.add(torus(r, 0.035, { mat: R.GOLD, seg: 44, sides: 7 }), T(0, y, 0)); g.add(rod([0, 1.4, 0], [0, -0.05, 0], 0.05, { mat: R.IRON, seg: 8 })); g.add(ball(0.17, { mat: R.IRON, seg: 14 }), T(0, -0.05, 0)); bx(g, 1.9, 0.34, 0.34, R.WOOD2, T(0, 2.12, 0), 0.06); for (const s of [-1, 1]) bx(g, 0.1, 0.5, 0.42, R.IRON, T(s * 0.5, 2.05, 0), 0.02); g.add(rod([0.9, 2.12, 0], [1.9, 2.12, 0], 0.09, { mat: R.IRON, seg: 10 })); g.add(rod([1.84, 2.12, -0.12], [1.84, 2.12, 1.0], 0.085, { mat: R.IRON, seg: 10 })); g.add(torus(0.12, 0.04, { mat: R.IRON, seg: 16, sides: 7 }), chain(T(1.84, 2.12, 1.0), rot(PI / 2, 0, 0, 1))); return g; } // osa otáčení ve výšce 2.12
function belfry(h) { const g = new Mesh(); for (const s of [-1, 1]) { bx(g, 0.32, 0.36, 3.7, R.WOOD2, T(s * 1.25, 0, 1.75), 0.05); g.add(rod([s * 1.25, -2.3, 0.05], [s * 1.25, -0.1, 2.5], 0.14, { mat: R.WOOD2, seg: 8 })); } bx(g, 3.0, 0.3, 0.3, R.WOOD, T(0, 0.3, 3.35), 0.05); return g; }
const rope = (L) => { const g = new Mesh(); g.add(tube(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return [Math.sin(t * 5) * 0.05 * t, -t * L, 0]; }), 0.055, { mat: R.ROPE, sides: 8 })); g.add(lathe([[0, 0], [0.13, 0.05], [0.17, 0.3], [0.17, 1.1], [0.1, 1.35], [0.055, 1.4]], { seg: 14, mat: R.VELVET }), T(Math.sin(5) * 0.05, -L + 0.2, 0)); g.add(ball(0.14, { mat: R.ROPE, seg: 12 }), T(Math.sin(5) * 0.05, -L + 0.1, 0)); return g; };
function organ() { // skříň s píšťalami, křídla jsou zvlášť
  const g = new Mesh(), w = 5.2, h = 7.2, d = 1.5; bx(g, w + 0.4, 0.4, d + 0.5, R.WOOD2, T(0, 0.2, 0)); flat(g, w, h, 0.2, R.WOOD2, T(0, h / 2, -d / 2)); for (const s of [-1, 1]) flat(g, 0.24, h - 1, d, R.WOOD, T(s * (w / 2 - 0.12), (h - 1) / 2, 0)); bx(g, w, 0.34, d + 0.1, R.GOLD, T(0, 1.1, 0), 0.05); flat(g, w - 0.4, 0.8, d - 0.3, R.WOOD, T(0, 0.7, 0));
  const pipe = (x, z, H, r) => { g.add(lathe([[0.03, 0], [r, 0.7, R.SILVER, 1], [r, 0.95], [r, H, R.SILVER, 1], [r * 0.8, H], [0, H - 0.1, R.BLACK]], { seg: 16, mat: R.SILVER }), T(x, 1.25, z)); flat(g, r * 1.1, 0.12, 0.03, R.BLACK, T(x, 2.16, z + r * 0.92)); };
  for (let i = -3; i <= 3; i++) pipe(i * 0.36, 0.42 - Math.abs(i) * 0.08, 5.0 - Math.abs(i) * 0.42, 0.16); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) pipe(s * (1.42 + i * 0.27), 0.2, 2.9 + i * 0.32, 0.115);
  g.add(plate(smooth([[-2.6, 0, 1], [-1.35, 0, 1], [0, 0.0, 1], [1.35, 0, 1], [2.6, 0, 1], [2.6, 0.35, 1], [1.4, 0.7], [0.9, 1.25], [0, 2.1, 1], [-0.9, 1.25], [-1.4, 0.7], [-2.6, 0.35, 1]], 4), 0.4, 0.05, R.GOLD), T(0, h - 0.65, 0.35)); g.add(cyl(0.42, 0.1, { mat: R.BLUEG, seg: 28 }), chain(T(0, h + 0.15, 0.52), FLIP)); g.add(ball(0.14, { mat: R.GOLD, seg: 12 }), T(0, h + 1.5, 0.35)); bx(g, 2.6, 0.16, 0.7, R.WOOD, T(0, 0.95, 1.0), 0.03); bx(g, 2.3, 0.07, 0.42, R.CREAM, T(0, 1.06, 1.05), 0.02); for (let i = 0; i < 12; i++) flat(g, 0.07, 0.07, 0.24, R.BLACK, T(-1.02 + i * 0.185, 1.12, 0.96)); return g;
}
const shutterDoor = (uv, s) => { const g = new Mesh(), w = 2.6, h = 6.4; flat(g, w, h, 0.12, R.WOOD, T(s * w / 2, h / 2, 0)); g.add(card(w - 0.08, h - 0.08, uv, R.PAINT), T(s * w / 2, h / 2, 0.07)); g.add(card(w - 0.08, h - 0.08, uv, R.PAINT), chain(T(s * w / 2, h / 2, -0.07), rot(PI, 0, 1, 0))); return g; }; // pant na x = 0
function ambo(uv) { // kazatelna na sloupech, přes okraj visí svitek Exsultet
  const g = new Mesh(), r = 2.05, y = 3.6; for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; g.add(column(y, 0.28, i % 2 ? R.VERDE : R.GIALLO, { seg: 20 }), T(Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35)); } bx(g, 4.2, 0.3, 4.2, R.MARBLE, T(0, 0.12, 0));
  const oct = (S) => loft(S, R.MARBLE, { seg: 8, e: 1 }), O = rot(PI / 8, 0, 1, 0); const pts = (R0) => Array.from({ length: 8 }, (_, i) => { const a = i * PI / 4 + PI / 8; return [Math.cos(a) * R0, Math.sin(a) * R0]; });
  const ring8 = (R0, y0, R1, y1, m) => { const A = pts(R0), B = pts(R1); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, a = [A[i][0], y0, A[i][1]], b = [A[j][0], y0, A[j][1]], c = [B[j][0], y1, B[j][1]], d = [B[i][0], y1, B[i][1]], n = norm(cross(sub(d, a), sub(b, a))); const v = [a, b, c, d].map((p) => g.vert(p, n, [0, 0], m)); g.quad(v[0], v[3], v[2], v[1]); } };
  ring8(1.5, y, r + 0.2, y + 0.45, R.MARBLE); ring8(r + 0.2, y + 0.45, r + 0.2, y + 0.65, R.GOLD); ring8(r, y + 0.65, r, y + 2.75, R.MARBLE); ring8(r, y + 2.75, r + 0.26, y + 2.9, R.GOLD); ring8(r + 0.26, y + 2.9, r + 0.26, y + 3.12, R.MARBLE); { const A = pts(r + 0.26), B = pts(r - 0.22); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, v = [[A[i][0], y + 3.12, A[i][1]], [A[j][0], y + 3.12, A[j][1]], [B[j][0], y + 3.12, B[j][1]], [B[i][0], y + 3.12, B[i][1]]].map((p) => g.vert(p, [0, 1, 0], [0, 0], R.MARBLE)); g.quad(v[0], v[3], v[2], v[1]); } }
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, D = r * Math.cos(PI / 8), Q = chain(rot(PI / 2 - a, 0, 1, 0), T(0, y + 1.7, D)); if (i !== 2) { bx(g, 1.24, 1.66, 0.07, R.GOLD, mul(Q, T(0, 0, 0.02)), 0.02); g.add(card(1.1, 1.52, uv.pole, R.PAINT), mul(Q, T(0, 0, 0.065))); g.add(cyl(0.4, 0.05, { mat: i % 2 ? R.PORPHYRY : R.VERDE, seg: 28 }), chain(Q, T(0, 0, 0.05), FLIP)); } }
  // orel nese pult
  g.add(loft(storeys([[y + 3.12, 0.5, 0.5, 1.9], [y + 3.4, 0.42, 0.46, 1.95], [y + 3.75, 0.5, 0.52, 2.0], [y + 4.0, 0.26, 0.3, 2.08]], 4), R.GOLD, { seg: 20 })); g.add(ball(0.17, { mat: R.GOLD, seg: 14 }), T(0, y + 3.98, 1.94)); g.add(lathe([[0.07, 0], [0, 0.2]], { seg: 8, mat: R.BRONZE }), chain(T(0, y + 3.96, 2.05), rot(PI / 2 + 0.5, 1, 0, 0))); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.add(feather(1.15 - i * 0.14, 0.26, R.GOLD), chain(T(s * 0.2, y + 3.5, 1.9), rot(-s * (0.75 + i * 0.27), 0, 0, 1)));
  return g;
}
function scroll(uv, L = 5.4) { const g = new Mesh(), w = 1.85, y = 7.62, z = 1.9, P = curve([[0, y + 0.55, z - 0.75], [0, y + 0.32, z - 0.1], [0, y + 0.02, z + 0.42], [0, y - 0.5, z + 0.62], [0, y - 1.6, z + 0.6], [0, y - 3.2, z + 0.58], [0, y - L + 0.4, z + 0.6], [0, y - L, z + 0.72]], 5), rows = P.map((p) => [[-w / 2, p[1], p[2]], [w / 2, p[1], p[2]]]).reverse(); const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
  for (const f of [false, true]) { const S = skin(rows, f ? R.VELLUM : R.PAINT, { close: false, flip: !f }); for (let i = 0; i < rows.length; i++) for (let j = 0; j < 2; j++) { const k = (i * 2 + j) * 10, t = len[P.length - 1 - i] / len[P.length - 1]; S.v[k + 6] = uv[0] + (uv[2] - uv[0]) * j; S.v[k + 7] = uv[3] - (uv[3] - uv[1]) * t; } g.add(S); }
  const e = P[P.length - 1], a = P[0]; g.add(rod([-w / 2 - 0.25, e[1] - 0.1, e[2]], [w / 2 + 0.25, e[1] - 0.1, e[2]], 0.16, { mat: R.VELLUM, seg: 16 })); for (const s of [-1, 1]) for (const [p, r] of [[[s * (w / 2 + 0.25), e[1] - 0.1, e[2]], 0.13], [[s * (w / 2 + 0.2), a[1], a[2]], 0.11]]) g.add(ball(r, { mat: R.GOLD, seg: 12 }), T(...p)); g.add(rod([-w / 2 - 0.2, a[1], a[2]], [w / 2 + 0.2, a[1], a[2]], 0.12, { mat: R.WOOD, seg: 12 })); return g; }
function chimes() { // kolo s osmi zvonky
  const g = new Mesh(); g.add(torus(1.05, 0.07, { mat: R.GOLD, seg: 44, sides: 8 }), FLIP); g.add(torus(0.3, 0.06, { mat: R.GOLD, seg: 24, sides: 8 }), FLIP); for (let i = 0; i < 8; i++) { const a = i * PI / 4, c = Math.cos(a), s = Math.sin(a); g.add(rod([c * 0.28, s * 0.28, 0], [c * 1.05, s * 1.05, 0], 0.035, { mat: R.GOLD, seg: 7 })); g.add(lathe([[0.2, 0], [0.21, 0.03], [0.14, 0.18], [0.12, 0.3], [0, 0.36]], { seg: 16, mat: R.BRONZE }), T(c * 1.05, s * 1.05 - 0.46, 0.02)); g.add(ball(0.05, { mat: R.IRON, seg: 8 }), T(c * 1.05, s * 1.05 - 0.48, 0.02)); } g.add(cyl(0.14, 0.3, { mat: R.IRON, seg: 14 }), chain(T(0, 0, -0.15), FLIP)); return g;
}
function cloth(w, h, uv, { nx = 14, ny = 16, wave = 0.12, sag = 0, m = R.CLOTH, back = false } = {}) { // látka zavěšená za horní okraj, čelem k +z
  const rows = []; for (let j = 0; j <= ny; j++) { const v = 1 - j / ny; rows.push(Array.from({ length: nx + 1 }, (_, i) => { const u = i / nx; return [(u - 0.5) * w, -h * v - sag * (1 - (2 * u - 1) ** 2), Math.sin(u * PI * 5 + v * 1.4) * wave * (0.35 + 0.65 * v) + v * v * wave * 0.8]; })); }
  const g = new Mesh(); for (const f of back ? [true, false] : [true]) g.add(skin(rows, m, { close: false, flip: f, uv })); return g;
}
// Postní rouška přehozená přes kolo: nahoře kopíruje jeho oblouk, dole splývá v záhybech.
// q = kudy je na cestě: 0 je rozprostřená vysoko nad kolem, pak se snese na jeho vršek a od něj se přes něj láme dolů. 1 už visí. sway: než se ustálí, konec se ještě pohupuje.
export function veil(q = 1, sway = false) {
  const r = 1.5, h = 3.3, rows = [], nv = 22, nu = 40, S = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); }, L = [], up = 6.2 * (1 - S(q / 0.42)), air = 1 - S((q - 0.3) / 0.6);
  for (let c = 0; c <= nu; c++) { let fall = 0, out = 0; const col = []; for (let j = 0; j <= nv; j++) { const v = j / nv, u = c / nu * 2 - 1, k = S((q - 0.3 - 0.2 * v) / 0.38), rest = sway && q > 0.7 ? Math.abs(Math.sin((q - 0.7) * 26)) * (1 - q) * 1.5 * v : 0, a = k * PI / 2 - rest, x = u * r * (1 - 0.1 * v * v), top = Math.sqrt(Math.max(0, r * r - x * x * 0.98)), long = top + h - r * 0.9;
    if (j) { fall += Math.sin(a) / nv; out += Math.cos(a) / nv; }
    const y0 = -fall * long, wave = Math.sin(v * 7 - q * 15 + u * 0.8) * 0.34 * air * (0.3 + 0.7 * v); col.push([x * (1 + 0.12 * air), top * k + r * (1 - k) * 0.96 + y0 + Math.cos(u * 17) * 0.05 * v * k + up + wave, ((Math.sin(u * 17 + v) * 0.11 + 0.1) * (0.25 + 0.75 * v)) * (0.35 + 0.65 * k) + Math.sqrt(Math.min(1, v * 8)) * 0.22 + out * long]); } L.push(col); }
  for (let j = nv; j >= 0; j--) rows.push(L.map((c) => c[j])); const g = new Mesh(); for (const f of q < 1 ? [true, false] : [true]) g.add(skin(rows, R.PURPLE, { close: false, flip: f })); return g;
}
const pole = (w) => { const g = new Mesh(); g.add(rod([-w / 2, 0, 0], [w / 2, 0, 0], 0.09, { mat: R.WOOD2, seg: 12 })); for (const s of [-1, 1]) g.add(ball(0.17, { mat: R.GOLD, seg: 14 }), T(s * w / 2, 0, 0)); return g; };

// ---------- dveře na klíč, srdce, knihy ----------
export const DOOR = { r: 1.85, h: 6.2, lock: [3.05, 2.9] }; // poloměr oblouku, výška po patu oblouku, zámek na křídle (od pantu, nad prahem)
function leafDoor(d, m) { // křídlo od pantu (x = 0) směrem d; líc k +z
  const g = new Mesh(), w = DOOR.r * 2 - 0.06, r = w / 2, n = 22, P = [[0, 0], [w, 0], ...Array.from({ length: n + 1 }, (_, i) => { const a = PI * i / n; return [r + Math.cos(a) * r, DOOR.h + Math.sin(a) * r]; })].map(([x, y]) => [d * x, y]); if (d < 0) P.reverse();
  g.add(plate(P, 0.3, 0.03, R.WOOD, { back: R.WOOD2 }), T(0, 0, -0.15)); const top = (x) => DOOR.h + Math.sqrt(Math.max(0, r * r - (x - r) ** 2)); for (let i = 1; i < 5; i++) { const x = w * i / 5; for (const z of [0.157, -0.157]) flat(g, 0.05, top(x) - 0.03, 0.012, R.BLACK, T(d * x, (top(x) - 0.03) / 2, z)); }
  for (const y of [1.25, 5.9]) { g.add(plate((d > 0 ? (q) => q : (q) => q.map(([x, v]) => [-x, v]).reverse())(smooth([[-0.05, -0.17, 1], [2.3, -0.12, 1], [2.55, -0.36], [2.7, -0.1], [3.05, 0, 1], [2.7, 0.1], [2.55, 0.36], [2.3, 0.12, 1], [-0.05, 0.17, 1]], 4)), 0.07, 0.02, R.IRON), T(0, y, 0.19)); for (const x of [0.25, 0.8, 1.35, 1.9]) g.add(ball(0.07, { mat: R.IRON, seg: 10 }), T(d * x, y, 0.24)); g.add(cyl(0.13, 0.62, { mat: R.IRON, seg: 14 }), T(0, y, 0.12)); }
  for (const x of [0.37, 1.1, 1.83, 2.56, 3.3]) for (const y of [0.35, 3.55, 4.7]) if (Math.hypot(x - DOOR.lock[0], y - DOOR.lock[1]) > 0.9) g.add(ball(0.055, { mat: R.IRON, seg: 8 }), T(d * x, y, 0.16));
  const [lx, ly] = DOOR.lock; g.add(plate(smooth([[-0.24, -0.62, 1], [0, -0.74], [0.24, -0.62, 1], [0.24, 0.62, 1], [0, 0.74], [-0.24, 0.62, 1]], 4), 0.06, 0.02, m), T(d * lx, ly + 0.12, 0.19)); g.add(cyl(0.075, 0.02, { mat: R.BLACK, seg: 14 }), chain(T(d * lx, ly, 0.225), FLIP)); flat(g, 0.055, 0.2, 0.02, R.BLACK, T(d * lx, ly - 0.12, 0.225)); return g;
}
function latch(d, m) { const g = new Mesh(); g.add(cyl(0.1, 0.24, { mat: m, seg: 16 }), chain(T(0, 0, 0), FLIP)); g.add(tube(curve([[0, 0, 0.2], [-d * 0.35, 0.02, 0.24], [-d * 0.75, -0.03, 0.22], [-d * 0.92, -0.14, 0.2]], 5), (t) => 0.085 - 0.02 * t, { mat: m, sides: 10 })); return g; } // klika, osa v počátku
function doorKey(m) { const g = new Mesh(); g.add(rod([0, 0, -0.5], [0, 0, 0.62], 0.055, { mat: m, seg: 12 })); for (const z of [0.1, 0.55]) g.add(torus(0.075, 0.03, { mat: m, seg: 16, sides: 6 }), chain(T(0, 0, z), rot(0, 1, 0, 0), FLIP)); flat(g, 0.05, 0.26, 0.22, m, T(0, -0.15, -0.36)); g.add(torus(0.26, 0.06, { mat: m, seg: 28, sides: 8 }), chain(T(0, 0, 0.9), rot(PI / 2, 0, 0, 1))); for (const a of [0, PI / 2, -PI / 2]) g.add(ball(0.08, { mat: m, seg: 10 }), T(0, Math.sin(a) * 0.32, 0.9 + Math.cos(a) * 0.32)); return g; } // vede ze zámku k +z, oko svisle
function burningHeart() { const g = new Mesh(); g.add(plate(smooth([[0, -0.46, 1], [0.34, -0.12], [0.44, 0.16], [0.3, 0.36], [0.1, 0.33], [0, 0.2, 1], [-0.1, 0.33], [-0.3, 0.36], [-0.44, 0.16], [-0.34, -0.12]], 6), 0.36, 0.16, R.HEART)); g.add(lathe([[0.1, 0.24], [0.13, 0.36], [0.09, 0.4], [0, 0.38]], { seg: 16, mat: R.HEART })); return g; }
function shelves(w, h, seed) { // regál s knihami
  const g = new Mesh(), r = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed), n = Math.round(h / 1.75), sh = h / n; flat(g, w, h, 0.1, R.WOOD2, T(0, h / 2, -0.5)); for (const s of [-1, 1]) bx(g, 0.24, h, 1.15, R.WOOD, T(s * (w / 2), h / 2, 0), 0.04); bx(g, w + 0.6, 0.3, 1.35, R.WOOD, T(0, h + 0.1, 0.02), 0.06);
  for (let i = 0; i < n; i++) { bx(g, w, 0.13, 1.05, R.WOOD, T(0, i * sh + 0.07, 0), 0.02); let x = -w / 2 + 0.2; while (x < w / 2 - 0.5) { const q = r(); if (q < 0.07) { x += 0.35; continue; } if (q < 0.15 && x < w / 2 - 1.5) { for (let k = 0; k < 3; k++) flat(g, 1.15 - k * 0.08, 0.2, 0.8, [R.LEATHER, R.VELLUM, R.VERDE][k], T(x + 0.6, i * sh + 0.24 + k * 0.2, 0.05)); x += 1.3; continue; } const t = 0.15 + r() * 0.2, H = sh * (0.56 + r() * 0.26), m = [R.LEATHER, R.LEATHER, R.WOOD2, R.VELVET, R.VERDE, R.BLUEG, R.VELLUM, R.PORPHYRY][Math.floor(r() * 8)], z = r() * 0.08; flat(g, t, H, 0.75, m, T(x + t / 2, i * sh + 0.14 + H / 2, z)); if (m !== R.VELLUM) for (const y of [0.2, 0.8]) flat(g, t + 0.01, 0.05, 0.02, R.GOLD, T(x + t / 2, i * sh + 0.14 + H * y, z + 0.375)); x += t + 0.015; } } return g;
}

// ---------- rozvržení ----------
// Místnosti: 0 loď, 1 noviciát, 2 skriptorium, 3 krypta za levými dveřmi, 4 kaple za pravými. Každá má vlastní souřadnice a v lodi opravdu stojí
// za svým otvorem (gates), rovně k němu; kde přesně, říkají frames. M0 převádí loď do jednotek šachovnice, ve kterých počítá kamera i partie.
export const ROOMS = ['lod', 'oltar', 'skriptorium', 'krypta', 'kaple'];
export const DRAWN = 0.0116; // kolik je jedna jednotka nakreslené místnosti (js/space.js)
// Místnosti stojí rovně, osou kolmo ke stěně s otvorem. e = jak daleko od počátku má místnost práh, way = o kolik je otvor stranou od její osy: z lodi se do ní hledí šikmo, takže je vidět to, co stojí uprostřed
const behind = (g, zw, { e, way = 0 }) => T(g.x - way, g.y0 - FY, zw - g.d - e);
export function plan(N) {
  const P = N ? { N, k: 1, zw: -10, zt: 8.8, eye: [0, 13.4, 31.5], lo: [-18, FY, -10], hi: [18, 40, 44], win: 29, apse: { x: 0, r: 6, y0: FY, ys: 10 }, dep: 5.4, step: 6.8, split: 21.4, corn: 21.4,
    niches: [[-9.9, 3.6, 9.3], [-9.9, 12.8, 18.5], [9.9, 3.6, 9.3], [9.9, 12.8, 18.5]], nr: 2.1, nd: 2, ar: 2.15, ks: 1, arches: [[-9.9, FY, -0.7, 'oltar'], [9.9, FY, -0.7, 'skriptorium']], keys: [[-9.6, 23.6], [9.6, 23.6]],
    throne: at(0, -2, -11.4, 0, 0.8), angels: [at(-9.9, 3.6, -10.2, 0.12, 0.8), at(9.9, 3.6, -10.2, -0.12, 0.8), at(-9.9, 12.8, -10.2, 0.12, 0.8), at(9.9, 12.8, -10.2, -0.12, 0.8)], candles: [3.4, 4.4, 5.4], candleZ: -9.3, candleS: 0.86, schizma: [0, 10.3, -9.75, 9.8],
    flags: [[-5.6, 20.7, 1.4], [5.6, 20.7, 1.4]], pilasters: [[-13, 0.6], [13, 0.6]], bell: at(-4.9, 30.6, -10, 0, 0.92), rope: 5.6, chimes: at(-0.9, 31, -9, 0, 0.9), organ: at(3.2, 23.6, -9.1, -0.05, 0.76),
    R1: { hw: 9, z0: -9, z1: 34, y1: 24, e: 22, way: 5.8, altar: at(0, FY + 0.9, -5.6, 0, 0.94), tomb: at(0, FY + 0.012, 2.9, 0, 0.95), cand: 5.9, r: 5.6, ys: 5.5, cols: [[7.6, -7.2], [7.6, -1.5]] },
    R2: { hw: 8.4, z0: -8.4, z1: 34, y1: 19, e: 22, way: -5.4, bays: [[-5.4, 5], [0, 5.4], [5.4, 5]], bh: 14, desk: at(-2.2, FY, 3.4, 0.16, 0.74), lectern: at(-3.4, FY, -3.4, 0.2, 0.86), ambo: at(3.5, FY, -3.7, -0.2, 1.02) }, R3: { e: 10.6 }, R4: { e: 10.6 } }
  : { N, k: 1, zw: -10, zt: 7.2, eye: [0, 10, 29], lo: [-47, FY, -10], hi: [47, 25, 50], win: 37, apse: { x: 0, r: 6.6, y0: FY, ys: 8.8 }, dep: 6, step: 7.7, split: 25, corn: 8.5,
    niches: [[-11.4, -2.4, 5.4], [11.4, -2.4, 5.4], [-17.6, -2.4, 5.4], [17.6, -2.4, 5.4]], nr: 2.35, nd: 2.3, ar: 2.75, ks: 1.35, arches: [[-24.3, FY, 2.3, 'oltar'], [24.3, FY, 2.3, 'skriptorium']], keys: [[-31.6, FY], [31.6, FY]],
    throne: at(0, -2, -12.1, 0, 0.8), angels: [at(-17.6, -2.4, -10.2, 0.16, 0.9), at(-11.4, -2.4, -10.2, 0.1, 0.9), at(11.4, -2.4, -10.2, -0.1, 0.9), at(17.6, -2.4, -10.2, -0.16, 0.9)], candles: [3.7, 4.85, 6.0], candleZ: -9.4, candleS: 0.86, schizma: [0, 8.9, -9.7, 10.6],
    flags: [[-10.7, 17, 2.1], [10.7, 17, 2.1]], pilasters: [[-8.35, 0.45], [8.35, 0.45], [-14.5, 0.5], [14.5, 0.5], [-20.75, 0.4], [20.75, 0.4], [-27.85, 0.36], [27.85, 0.36]], mosaics: [17.5, 13.1, 7.4], bell: at(-28, 15, -10, 0, 1.35), rope: 9.2, chimes: at(-23, 13.3, -8.7, 0, 1.25), organ: at(27.9, 9.7, -8.8, -0.12, 0.88),
    R1: { hw: 15, z0: -9, z1: 30, y1: 17, e: 19, way: 11, altar: at(0, FY + 0.9, -6.9, 0, 1.04), tomb: at(0, FY + 0.012, 1.05, 0, 0.86), cand: 6.7, r: 6.6, ys: 3.4, cols: [[9.2, -7.4], [13.4, -7.4], [13.4, -1.5]] },
    R2: { hw: 15, z0: -8, z1: 30, y1: 13, e: 19, way: -11, bays: [[-11.2, 6.6], [-3.6, 7], [4, 7], [11.4, 6.6]], bh: 11.4, desk: at(-7.4, FY, -0.9, 0.34, 0.74), lectern: at(-0.2, FY, -3, 0, 0.86), ambo: at(7.6, FY, -3.4, -0.34, 1) }, R3: { e: 10.6 }, R4: { e: 10.6 } };
  P.M0 = chain(T(0, TF, 0), scale(P.k), T(0, -FY, -P.zt));
  P.gates = [null, ...P.arches.map(([x, a, b]) => ({ x, r: P.ar, y0: a, y1: b + P.ar, d: 1.1 })), ...P.keys.map(([x, a]) => ({ x, r: DOOR.r * P.ks, y0: a, y1: a + (DOOR.h + DOOR.r) * P.ks, d: 1.4 }))];
  P.frames = [null, ...[P.R1, P.R2, P.R3, P.R4].map((q, i) => behind(P.gates[i + 1], P.zw, q))];
  P.sill = [null, ...[P.R1, P.R2, P.R3, P.R4].map((q, i) => [q.way || 0, FY + (i < 2 ? 6 : 5), q.e])]; // kudy prochází oko: střed prahu ve výšce očí, v souřadnicích místnosti
  return P;
}

// Stavba se dá rozdělit: steps() vrací po každém kousku (yield), aby mezi nimi stránka mohla žít; build() ji udělá naráz.
export function* steps(uv, asp, P, tol = 0) { const g = build1(uv, asp, P); for (;;) { let r; DETAIL.k = 0.68; DETAIL.tol = tol; try { r = g.next(); } finally { DETAIL.k = 1; DETAIL.tol = 0; } if (r.done) return r.value; yield; } }
export function build(uv, asp, P, tol = 0) { const g = steps(uv, asp, P, tol); for (;;) { const r = g.next(); if (r.done) return r.value; } }
function* build1(uv, asp, P) {
  const items = {}, rooms = [], hits = [], N = P.N; let S, O, boxes, flames, id = 0, nc = 0;
  const occ = (c, h, k = 0.5) => boxes.push([...c, k], [...h, 0]);
  const hitT = (to, M, a, b, fr = id) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) { const p = [0, 1, 2].map((r) => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } } hits.push({ to, lo, hi, room: id, fr }); };
  const add = (k, meshData, M, group, o = {}) => { items[k] = { meshData, T: M, group, room: id, fr: id, ...o }; }; // fr = v čích souřadnicích věc stojí (-1 = stůl)
  const begin = (k) => { id = k; S = new Mesh(); O = new Mesh(); boxes = []; flames = []; }, end = (o) => { rooms[id] = { static: S, outer: O, boxes, flames, ...o }; };
  // svíčka: dá se sfouknout a zase zapálit, plamen patří místnosti
  const candle = (x, y, z, h, s = 1, sign = null) => { const n = nc++, M = chain(T(x, y, z), scale(s)); add('svicen' + n, candlestick(h), M, 'svice' + n); add('svice' + n, wax(sign), mul(M, T(0, h, 0)), 'svice' + n, { lit: 1 }); flames.push({ p: [x, y + (h + 0.08) * s, z], s, on: 1, k: 'svice' + n }); hitT('svice' + n, M, [-0.55, 0, -0.55], [0.55, h + 0.9, 0.55]); };
  // obálka vedlejší místnosti: podlaha, boky, čelo, strop; otvory v zadní stěně
  const shell = ({ hw, z0, z1, y1, e }, holes, m, floor, ceil) => { const ground = (x0, x1, m, y) => { const U = [0, 1, 0], v = (x, z) => S.vert([x, y, z], U, [0, 0], m); S.quad(v(x0, e), v(x1, e), v(x1, z0), v(x0, z0)); }, n = Math.ceil(hw * 2 / 1.5), w = hw * 2 / n; if (floor === R.WOOD) { for (let i = 0; i < n; i++) ground(-hw + i * w + 0.025, -hw + (i + 1) * w - 0.025, i % 2 ? R.WOOD : R.WOOD2, FY); ground(-hw, hw, R.BLACK, FY - 0.03); } else ground(-hw, hw, floor, FY); wall(S, -hw, hw, FY, y1, z0, holes, m);
    panel(O, [-hw, y1, z0 - 8], [hw * 2, 0, 0], [0, 0, z1 - z0 + 8], [0, -1, 0], ceil); panel(O, [-hw, FY, z1], [0, 0, z0 - z1], [0, y1 - FY, 0], [1, 0, 0], m); panel(O, [hw, FY, z0], [0, 0, z1 - z0], [0, y1 - FY, 0], [-1, 0, 0], m); };
  // otvor ve zdi: ostění, práh a kamenný rám s kovovou linkou; ostění sahá kousek pod rám, ať mezi nimi není škvíra
  const jamb = (h, z, D, m, w, dw, line) => { const n = 26, r = h.r; S.add(skin([0.12, -D].map((q) => [[h.x + r, h.y0, z + q], ...Array.from({ length: n + 1 }, (_, j) => { const a = PI * j / n; return [h.x + Math.cos(a) * r, h.ys + Math.sin(a) * r, z + q]; }), [h.x - r, h.y0, z + q]]), m, { close: false, flip: true })); panel(S, [h.x - r, h.y0 + 0.01, z], [r * 2, 0, 0], [0, 0, -D], [0, 1, 0], m); archivolt(S, h, z, w, dw, m, h.ys - h.y0); archivolt(S, { ...h, r: r + w }, z, w * 0.3, dw + 0.08, line, h.ys - h.y0); };

  // ================= loď =================
  begin(0); { const [x0, y0, z0] = P.lo, [x1, y1, z1] = P.hi, A = P.apse;
  panel(S, [x0, y0, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [0, 1, 0], R.FLOOR); panel(O, [x0, y1, z0 - 9], [x1 - x0, 0, 0], [0, 0, z1 - z0 + 9], [0, -1, 0], R.COFFER); // vnější stěny a strop zvlášť, aby nestínily slunci
  panel(O, [x0, y0, z1], [0, 0, z0 - z1], [0, y1 - y0, 0], [1, 0, 0], R.STONE); panel(O, [x1, y0, z0], [0, 0, z1 - z0], [0, y1 - y0, 0], [-1, 0, 0], R.STONE); panel(O, [x1, y0, z1], [x0 - x1, 0, 0], [0, y1 - y0, 0], [0, 0, -1], R.STONE);
  for (let z = -7.02; z < z1; z += 9) for (const s of [-1, 1]) { const o = curve([[-1.7, 9.6], [-1.7, 20.5]], 1), n = 14, P2 = [...o, ...Array.from({ length: n + 1 }, (_, i) => [-Math.cos(PI * i / n) * 1.7, 20.5 + Math.sin(PI * i / n) * 1.7]), [1.7, 9.6]].reverse(); O.add(plate(P2, 0.1, 0, R.WINDOW), chain(T(s * (x1 - 0.06), 0, z), rot(-s * PI / 2, 0, 1, 0))); }
  const H = P.niches.map(([x, a, b]) => ({ x, r: P.nr, y0: a, ys: b })), G = P.arches.map(([x, a, b, to]) => ({ x, r: P.ar, y0: a, ys: b, to })), Kk = P.keys.map(([x, a]) => ({ x, r: DOOR.r * P.ks, y0: a, ys: a + DOOR.h * P.ks })), wider = (h) => ({ ...h, r: h.r + 0.03 }), all = [A, ...H, ...G.map(wider), ...Kk.map(wider)]; // díra ve zdi je o vlas větší než ostění, ať z něj hrana zdi nikde nevykukuje
  wall(S, x0, x1, y0, P.split, z0, all.filter((h) => h.y0 < P.split), R.WALL); if (P.split < y1) wall(S, x0, x1, P.split, y1, z0, all.filter((h) => h.y0 >= P.split), R.WALL);
  // apsida: dole barevný mramor, nad ním mozaika; výklenky andělů
  recess(S, { ...A, y0: y0 }, z0, P.dep, R.VERDE, R.TESSERA, uv.apsida); H.forEach((h) => { recess(S, h, z0, P.nd, R.PORPHYRY, R.MOSAIC); archivolt(S, h, z0, 0.34, 0.2, R.GOLD, h.ys - h.y0); bx(S, P.nr * 2 + 0.6, 0.4, 1.7, R.MARBLE, T(h.x, h.y0 - 0.2, z0 + 0.6)); });
  { const n = 30, q = A.r / 8, yt = A.ys - 1, F = (r, y, a, k) => [Math.cos(a) * r, y, z0 - Math.sin(a) * r * P.dep / A.r * k]; for (const [a, b, m, o] of [[A.ys - 0.55, A.ys, R.GOLD, 0.34], [yt, A.ys - 0.55, R.MARBLE, 0.2], [2.2, 2.5, R.GOLD, 0.12], [2.5, 2.95, R.MARBLE, 0.2]]) S.add(skin([a, b].map((y) => Array.from({ length: n + 1 }, (_, i) => F(A.r - o, y, PI * i / n, 1))), m, { close: false }));
    for (let i = 0; i < 9; i++) { const a = PI * (i + 0.5) / 9; for (const [w, lo, hi, m, o] of [[1.5, 3.2, yt - 0.2, R.GIALLO, 0.05], [1.05, 3.55, yt - 0.55, R.PORPHYRY, 0.08], [1.5, -3.7, 1.95, R.MARBLE, 0.05], [1.1, -3.4, 1.65, R.GIALLO, 0.08]]) { const p = F(A.r - o - 0.06, (lo + hi) / 2, a, 1); flat(S, w * q, hi - lo, 0.1, m, chain(T(...p), rot(a - PI / 2, 0, 1, 0))); } } }
  archivolt(S, A, z0, 1.1, 0.35, R.MARBLE); archivolt(S, { ...A, r: A.r + 0.24 }, z0 + 0.35, 0.6, 0.06, R.MOSAIC); archivolt(S, { ...A, r: A.r + 0.98 }, z0, 0.28, 0.5, R.GOLD); for (const s of [-1, 1]) flat(S, 1.2, A.ys - y0, 0.4, R.MARBLE, T(s * (A.r + 0.55), (A.ys + y0) / 2, z0 + 0.2));
  // římsa, pilastry, sloupy u apsidy
  for (const [a, b] of N ? [[x0, x1]] : [[x0, -A.r - 1.2], [A.r + 1.2, x1]]) cornice(S, b - a, T((a + b) / 2, P.corn, z0), 1.1);
  for (const [x, w] of P.pilasters) { const top = P.corn, foot = y0; flat(S, w * 1.5, 0.6, 0.5, R.MARBLE, T(x, foot + 0.3, z0 + 0.2)); flat(S, w * 1.15, top - foot - 1.6, 0.3, R.GIALLO, T(x, (foot + 0.6 + top - 1) / 2, z0 + 0.13)); bx(S, w * 1.6, 0.95, 0.5, R.GOLD, T(x, top - 0.52, z0 + 0.2), 0.1); }
  for (const s of [-1, 1]) S.add(column(A.ys - 0.4 - y0, 0.42, R.VERDE, { seg: 32 }), T(s * (A.r + 0.52), y0, z0 + 0.95));
  if (N) { flat(S, x1 - x0, 1.5, 0.1, R.MOSAIC, T(0, 34.4, z0 + 0.03)); cornice(S, x1 - x0, T(0, 35.2, z0), 1.2); const n = 46, w = 27; bx(S, w, 0.4, 2.3, R.MARBLE, T(0, 23.3, z0 + 1)); for (let i = 0; i <= n; i++) S.add(lathe([[0.12, 0], [0.13, 0.08], [0.06, 0.16], [0.12, 0.4], [0.05, 0.66], [0.11, 0.78]], { seg: 10, mat: R.MARBLE }), T(-w / 2 + 0.2 + i * (w - 0.4) / n, 23.5, z0 + 1.95)); bx(S, w, 0.18, 0.4, R.MARBLE, T(0, 24.36, z0 + 1.95)); }
  for (const s of [-1, 1]) for (let z = z0 + 5; z < z1; z += 9) S.add(column(16.5, 0.8, R.VERDE, { seg: 22, low: true }), T(s * (x1 - 0.9), y0, z));
  if (P.mosaics) for (const s of [-1, 1]) { const [x, y, w] = P.mosaics, h = w * 0.81, X = s * x; S.add(card(w, h, uv[s < 0 ? 'moz0' : 'moz1'], R.TESSERA), T(X, y, z0 + 0.06)); for (const e of [-1, 1]) { flat(S, w + 0.5, 0.25, 0.2, R.GOLD, T(X, y + e * (h / 2 + 0.12), z0 + 0.08)); flat(S, 0.25, h + 0.4, 0.2, R.GOLD, T(X + e * (w / 2 + 0.12), y, z0 + 0.08)); } } // zástupy na zdi nad anděly
  // oblouky do noviciátu a skriptoria, nad nimi jméno vytesané do kamene
  G.forEach((h, i) => { jamb(h, z0, 1.1, R.MARBLE, 0.42, 0.3, R.GOLD); const q = N ? 0.86 : 1.06, y = h.ys + h.r + (N ? 0.98 : 1.22); bx(S, 4.5 * q, 1.02 * q, 0.3, R.MARBLE, T(h.x, y, z0 + 0.12), 0.06); S.add(card(4.3 * q, 4.3 * q * asp['nad' + (i + 1)], uv['nad' + (i + 1)], R.PAINT), T(h.x, y, z0 + 0.28)); hitT(h.to, T(h.x, h.y0, z0), [-h.r - 0.5, 0, -1.2], [h.r + 0.5, h.ys + h.r - h.y0 + 1.7, 0.4]); });
  yield; // stupně ke stolci s kobercem
  { const n = 8, up = (-2 - y0) / n, run = 0.62, zf = z0 + 2.1, w0 = 2.9; for (let i = 0; i < n; i++) { const w = P.step * 2 - i * 0.24, f = zf + (n - 1 - i) * run, y = y0 + i * up, D = f - z0 + P.dep - 0.6; bx(S, w, up, D, i % 2 ? R.GREY : R.MARBLE, T(0, y + up / 2, f - D / 2), 0.03); flat(S, w - 0.2, 0.1, 0.03, R.GOLD, T(0, y + up - 0.12, f + 0.01)); const e = i === n - 1 ? 2.2 : run; flat(S, w0, 0.02, e, R.VELVET, T(0, y + up + 0.011, f - e / 2)); flat(S, w0, up, 0.02, R.VELVET, T(0, y + up / 2, f + 0.02)); for (const s of [-1, 1]) { flat(S, 0.1, 0.024, e, R.GOLD, T(s * (w0 / 2 - 0.14), y + up + 0.013, f - e / 2)); flat(S, 0.1, up, 0.024, R.GOLD, T(s * (w0 / 2 - 0.14), y + up / 2, f + 0.022)); } } occ([0, y0 + 1, z0 + 1], [P.step, 1, 4], 0.35); }
  // na stole: přesýpací hodiny a kostka
  occ([0, y0 - (TF + 0.6) / P.k, P.zt], [7 / P.k, 0.3, 5.5 / P.k], 0.42); hitT('mistni', T(0, 0, 0), [-4.8, -0.4, -4.8], [4.8, 1.2, 4.8], -1);
  P.hourglass = at(5.95, -0.02, 2.3, 0.3, 1); P.popes = [[-5.95, 0, -1.3], [5.95, 0, -1.3]]; const die0 = [-6.05, 0.31, 1.15];
  add('hodiny', hourglass(), P.hourglass, 'pokracovat', { hide: true, fr: -1 }); add('hodinySklo', bulbs(), P.hourglass, 'pokracovat', { hide: true, alpha: 0.2, fr: -1 }); hitT('pokracovat', P.hourglass, [-0.85, 0, -0.85], [0.85, 2.5, 0.85], -1);
  add('kostka', die(), chain(T(...die0), rot(0.4, 0, 1, 0)), 'kostka', { fr: -1 }); hitT('kostka', T(...die0), [-0.75, -0.4, -0.75], [0.75, 0.8, 0.75], -1);
  yield; // stolec, andělé, svíčky; svatozář se vznáší nad hlavou toho, kdo je zvolen
  add('stolec', throne(uv.stolec), P.throne, 'stolec'); hitT('stolec', P.throne, [-3.8, 0, -2], [3.8, 11.9, 3]); { const q = P.throne; occ([q[12], q[13] + 2.4, q[14]], [2.6, 2.4, 1.3], 0.4); }
  for (const [i, M] of P.angels.entries()) { yield; const k = i + 1, s = M[5]; S.add(pedestal(uv['jmeno' + k], asp['jmeno' + k]), M); add('andel' + k, angel(k), mul(M, T(0, 1.7, 0)), 'andel' + k); add('zar' + k, halo(k), chain(M, T(0, 1.7 + 7.1, 0.1), rot(-1.12, 1, 0, 0)), 'andel' + k, { hide: true, lit: 1 }); hitT('andel' + k, M, [-2.3, 0, -1.2], [2.3, 8.9, 1.5]); occ([M[12], M[13] + s, M[14]], [1.5 * s, s, 1.2 * s], 0.35); }
  yield;
  { const M = P.angels[3]; add('srdce', burningHeart(), chain(M, T(0, 1.7 + 4.98, 1.06)), 'andel4', { hide: true }); P.heart = [0, 1, 2].map((r) => M[4 + r] * 6.85 + M[8 + r] * 1.06 + M[12 + r]); }
  for (let i = 0; i < 6; i++) { const o = i < 3 ? 2 - i : i - 3; candle((i < 3 ? -1 : 1) * P.candles[o], -2, P.candleZ, [6.6, 5.7, 4.9][o], P.candleS, uv['znak' + i]); }
  // prapor Schizma a prapory Papežů
  { const [x, y, z, w] = P.schizma; S.add(pole(w + 0.8), T(x, y + 2.95, z + 0.5)); add('schizma', cloth(w, w * asp.schizma * 0.86, uv.schizma, { nx: 40, ny: 8, wave: 0.12, sag: 0.32 }), T(x, y + 2.95, z + 0.52), null); }
  P.flags.forEach(([x, y, w], i) => { const h = w * 3.6; S.add(pole(w + 0.5), T(x, y, z0 + 1.15)); for (const s of [-1, 1]) S.add(rod([x + s * w * 0.4, y, z0], [x + s * w * 0.4, y, z0 + 1.15], 0.05, { mat: R.IRON, seg: 8 })); add('prapor' + i, flag(uv, P, i), T(x, y, z0 + 1.2), 'prapor' + i); hitT('prapor' + i, T(x, y, z0 + 1.2), [-w / 2, -h, -0.4], [w / 2, 0.3, 0.5]); });
  // zvon: na hřídeli je páka a na jejím konci drží provaz, takže se hýbou spolu
  S.add(belfry(), P.bell); { const B = mul(P.bell, T(0, 0.3, BELL_Z)); add('zvon', bell(), mul(B, T(0, -2.12, 0)), 'zvon'); add('provaz', rope(P.rope), mul(B, T(...ROPE_AT)), 'zvon'); hitT('zvon', B, [-1.4, -2.6, -1.1], [1.4, 0.4, 1.1]); hitT('zvon', mul(B, T(...ROPE_AT)), [-0.5, -P.rope - 0.2, -0.5], [0.5, 0, 0.5]); }
  { const M = P.chimes; S.add(rod([0, 0, -1], [0, 0, 0.1], 0.09, { mat: R.IRON, seg: 8 }), M); add('kolo', chimes(), M, 'kolo'); hitT('kolo', M, [-1.5, -1.75, -0.5], [1.5, 1.5, 0.5]); add('rouska', veil(), mul(M, T(0, 0, 0.3)), 'kolo', { hide: true }); }
  yield; // varhany visí na zdi jako vlaštovčí hnízdo
  { const M = P.organ, q = M[5]; if (!N) { S.add(lathe([[0.12, -4.4], [0.34, -4.15], [0.3, -3.9, R.GOLD], [0.7, -3.3, R.WOOD2], [1.9, -1.7], [3.3, -0.75, R.GOLD, 1], [3.5, -0.55], [3.5, -0.1, R.WOOD, 1], [3.7, 0], [0, 0.01]], { seg: 8, mat: R.WOOD2, raw: true, from: PI / 8 }), chain(T(M[12], M[13], z0), scale(1, 0.72, 0.92))); S.add(ball(0.26, { mat: R.GOLD, seg: 14 }), T(M[12], M[13] - 3.34, z0 + 0.12)); }
    add('varhany', organ(), mul(M, T(0, 0.02, 0)), 'varhany'); for (const s of [-1, 1]) add(s < 0 ? 'kridloL' : 'kridloR', shutterDoor(uv[s < 0 ? 'kridlo0' : 'kridlo1'], -s), mul(M, T(s * 2.62, 0.55, 0.85)), 'varhany', { hinge: s }); hitT('varhany', M, [-3.2, -0.2, -0.8], [3.2, 8.4, 1.8]); }
  // dvoje dveře na klíč
  P.doors = []; Kk.forEach((h, i) => { const s = i ? 1 : -1, m = i ? R.GOLD : R.SILVER, q = P.ks; jamb(h, z0, 1.4, R.GREY, 0.62 * q, 0.42, m); bx(S, h.r * 2 + 2.4 * q, 0.2, 1.7, R.GREY, T(h.x, h.y0 + 0.04, z0 + 0.6), 0.04); S.add(plate(smooth([[-0.42, -0.5, 1], [0.42, -0.5, 1], [0.6, 0.6, 1], [-0.6, 0.6, 1]], 2), 0.7, 0.05, R.MARBLE), chain(T(h.x, h.ys + h.r + 0.45 * q, z0 + 0.25), scale(q))); flat(S, 0.09 * q, 0.62 * q, 0.06, m, T(h.x, h.ys + h.r + 0.48 * q, z0 + 0.68)); flat(S, 0.36 * q, 0.09 * q, 0.06, m, T(h.x, h.ys + h.r + 0.6 * q, z0 + 0.68));
    const M = chain(T(h.x + s * (h.r - 0.03), h.y0 + 0.14, z0 + 0.24), scale(q)); P.doors.push({ M, d: -s, s, x: h.x, y: h.y0, r: h.r }); add('dvere' + i, leafDoor(-s, m), M, 'dvere' + i); add('klika' + i, latch(-s, m), M, 'dvere' + i); add('klic' + i, doorKey(m), M, 'dvere' + i, { hide: true }); hitT('dvere' + i, T(h.x, h.y0, z0), [-h.r - 0.5, 0, -0.8], [h.r + 0.5, h.ys + h.r - h.y0 + 0.4, 0.6]); });
  end({ win: P.win, conch: [A.x, A.ys, z0 + 1, A.r], light: [[-P.candles[1], 3, P.candleZ + 0.9], [P.candles[1], 3, P.candleZ + 0.9]] }); }

  // ================= noviciát: tady se učí ti, kdo teprve přicházejí =================
  yield;
  begin(1); { const Q0 = P.R1, z = Q0.z0, C = { x: 0, r: Q0.r, y0: FY, ys: Q0.ys }; shell(Q0, [C], R.WALL, R.FLOOR, R.COFFER); recess(S, C, z, 4.4, R.VERDE, R.MOSAIC); archivolt(S, C, z, 0.9, 0.3, R.MARBLE, Q0.ys - FY); archivolt(S, { ...C, r: C.r + 0.9 }, z, 0.25, 0.4, R.GOLD, Q0.ys - FY); cornice(S, Q0.hw * 2, T(0, Q0.ys + Q0.r + 1.6, z), 1.1);
    const M = P.altar = Q0.altar, az = M[14]; bx(S, Q0.cand * 2 + 2.2, 0.45, 6.6, R.MARBLE, T(0, FY + 0.22, az + 0.4), 0.05); bx(S, Q0.cand * 2 + 1.2, 0.45, 5.2, R.GREY, T(0, FY + 0.67, az), 0.05);
    S.add(altar(uv, asp), M); const Q = mul(M, T(0, 4.2, -0.55)); S.add(frames7(), Q); PANELS.forEach(({ x, w, h }, i) => { for (const d of [0, 1]) add(`den${i}${d}`, card(w, h, uv[`den${i}${d}`], d ? R.GILT : R.PAINT), mul(Q, T(x, h / 2 + 0.06, 0.02)), 'den' + i, { hide: !!d }); hitT('den' + i, Q, [x - w / 2 - 0.1, -0.8, -0.2], [x + w / 2 + 0.1, h + 1, 0.3]); }); hitT('oltar', M, [-5.4, 0, -1.4], [5.4, 4, 1.7]); occ([0, FY + 2, az], [5.2, 2, 2], 0.4);
    for (const s of [-1, 1]) { candle(s * Q0.cand, FY + 0.9, az + 1.2, 6.6, 0.95); for (const [x, zz] of Q0.cols) { S.add(column(Q0.ys + Q0.r + 1.5 - FY, 0.62, R.PORPHYRY, { seg: 30 }), T(s * x, FY, zz)); occ([s * x, FY + 0.5, zz], [0.7, 0.6, 0.7], 0.45); } }
    if (!N) for (const s of [-1, 1]) { const f = [s * 9.6, FY, -3.4]; bx(S, 2, 0.5, 2, R.MARBLE, T(f[0], FY + 0.25, f[2]), 0.06); bx(S, 1.5, 0.3, 1.5, R.VERDE, T(f[0], FY + 0.6, f[2]), 0.05); candle(f[0], FY + 0.75, f[2], 7.2, 1.05); occ([f[0], FY + 0.3, f[2]], [1, 0.4, 1], 0.5); }
    // v podlaze před oltářem leží náhrobek toho, kdo hru stvořil
    { const D = P.tomb = Q0.tomb, G2 = new Mesh(); panel(G2, [-2.1, 0, 4.2], [4.2, 0, 0], [0, 0, -8.4], [0, 1, 0], R.PAINT, uv.nahrobek); add('nahrobek', G2, D, 'nahrobek'); hitT('nahrobek', D, [-2.1, -0.05, -4.2], [2.1, 0.05, 4.2]); for (const s of [-1, 1]) { flat(S, 0.14, 0.05, 8.7, R.GOLD, mul(D, T(s * 2.2, 0, 0))); flat(S, 4.54, 0.05, 0.14, R.GOLD, mul(D, T(0, 0, s * 4.28))); } }
    end({ box: [[-Q0.hw, FY, z], [Q0.hw, Q0.y1, Q0.z1]], conch: [0, C.ys, z + 1, C.r], light: [[-Q0.cand, FY + 7.4, az + 2.1], [Q0.cand, FY + 7.4, az + 2.1]] }); }

  // ================= skriptorium: knihy, listy a pravidla =================
  yield;
  begin(2); { const Q0 = P.R2, z = Q0.z0; shell(Q0, [], R.WALL, R.WOOD, R.WOOD2); Q0.bays.forEach(([x, w], i) => S.add(shelves(w, Q0.bh, 11 + i * 7), T(x, FY, z + 0.62))); for (const zz of [-5, 1, 7]) bx(S, Q0.hw * 2, 0.7, 0.6, R.WOOD, T(0, Q0.y1 - 0.4, zz), 0.05); for (const x of [-0.55, 0.55]) bx(S, 0.6, 0.55, 28, R.WOOD2, T(x * Q0.hw, Q0.y1 - 0.95, 6), 0.05);
    flat(S, N ? 11 : 20, 0.05, N ? 12 : 8.4, R.VELVET, T(0, FY + 0.03, N ? 1 : -1.4)); for (const s of [-1, 1]) { flat(S, 0.2, 0.06, N ? 11.4 : 7.8, R.GOLD, T(s * (N ? 5.2 : 9.6), FY + 0.035, N ? 1 : -1.4)); flat(S, N ? 10.6 : 19.4, 0.06, 0.2, R.GOLD, T(0, FY + 0.035, (N ? 1 : -1.4) + s * (N ? 5.7 : 3.9))); }
    P.desk = Q0.desk; P.lectern = Q0.lectern; P.ambo = Q0.ambo; const q = P.desk[5], qa = P.ambo[5], ql = P.lectern[5];
    S.add(ambo(uv), P.ambo); add('svitek', scroll(uv.svitek), P.ambo, 'kodex'); hitT('kodex', P.ambo, [-2.2, 0.4, -2.2], [2.2, 8.4, 2.9]); occ([P.ambo[12], FY + 0.2, P.ambo[14]], [2.1 * qa, 0.2, 2.1 * qa], 0.45);
    add('pult', lectern(uv.kronika, asp.kronika), P.lectern, 'kronika'); hitT('kronika', P.lectern, [-2.1, 0, -1.4], [2.1, 5.9, 1.5]); occ([P.lectern[12], FY + 0.2, P.lectern[14]], [0.9 * ql, 0.2, 0.8 * ql], 0.5);
    add('stul', desk(), P.desk, 'pritel'); const top = 4.4, L = chain(P.desk, T(-0.25, top + 0.012, 0.25), rot(0.1, 0, 1, 0), rot(-PI / 2, 1, 0, 0)); add('dopis', card(2.15, 2.15 * asp.dopis, uv.dopis, R.PAINT), L, 'pritel'); add('brk', quill(), chain(P.desk, T(1.75, top + 0.34, -0.55), rot(-0.25, 0, 0, 1)), 'pritel'); add('voskW', sealwax(R.WHITEWAX), chain(P.desk, T(1.5, top, 0.95), rot(0.2, 0, 1, 0), scale(WAXS)), 'pritel'); add('voskB', sealwax(R.BLACKWAX), chain(P.desk, T(2.35, top, 0.75), rot(-0.3, 0, 1, 0), scale(WAXS)), 'pritel'); add('voskR', sealwax(R.WHITEWAX, R.BLACKWAX), chain(P.desk, T(2.6, top, -0.1), rot(0.35, 0, 1, 0), scale(WAXS)), 'pritel'); for (const [k, ...m] of [['W', R.WHITEWAX], ['B', R.BLACKWAX], ['R', R.WHITEWAX, R.BLACKWAX]]) add('otisk' + k, imprint(...m), P.desk, 'pritel', { hide: true }); add('pecetidlo', stamp(R.REDWAX), chain(P.desk, T(-1.95, top, 0.9)), 'pritel'); hitT('pritel', P.desk, [-3.4, 0, -1.9], [3.4, 4.7, 1.9]); hitT('pritel', P.desk, [0.9, 4.7, -1.5], [2.6, 6.6, -0.4]); occ([P.desk[12], FY + 0.4, P.desk[14]], [3 * q, 0.4, 1.7 * q], 0.3);
    { const p = [-0.72, top, -1.36], w = [0, 1, 2].map((r) => P.desk[r] * p[0] + P.desk[4 + r] * p[1] + P.desk[8 + r] * p[2] + P.desk[12 + r]); candle(...w, 2.9 * q, 0.58 * q); } for (const [x, zz] of N ? [[-6.5, -5.2], [0.4, -5.4]] : [[-12.6, -4.6], [3.6, -4.8], [12.4, -2.4]]) candle(x, FY, zz, 6.6, 0.95);
    end({ gild: 0.25, box: [[-Q0.hw, FY, z], [Q0.hw, Math.min(Q0.y1, 13.5), Q0.z1]], /* výš už by se v prknech zrcadlila okna lodi */ conch: [0, 6, z + 1, 5], light: [[P.desk[12], 0.6, P.desk[14] + 0.4], [5, 1.6, N ? 2 : -2.4]] }); }

  yield; // krypta a kaple za dveřmi na klíč mají svou vlastní stavbu (js/lateran/behind.js)
  for (const i of [3, 4]) { begin(i); end({ sun: 0, light: [[0, 0, 0], [0, 0, 0]] }); }
  return { rooms, items, hits, table: table() };
}
// Prapor Papeže v čase q (0 = visí na žerdi, 1 = leží na podlaze): sveze se dolů, spodní okraj se rozloží dopředu a zbytek se na něj v záhybech složí
export function flag(uv, P, i, q = 0) {
  const [, y, w] = P.flags[i], h = w * 3.6, nx = 14, ny = 40, D = y - FY, t = Math.min(1, q / 0.62), drop = D * t * t * 1.0001, out = 1.5 * Math.min(1, q * 3), calm = 1 - Math.min(1, Math.max(0, (q - 0.62) / 0.38)), tilt = (i ? -1 : 1) * 0.3 * Math.min(1, q * 2.4), side = Math.max(0, P.step + 0.35 + w / 2 - Math.abs(P.flags[i][0])) * (i ? 1 : -1) * Math.sin(Math.min(1, q / 0.55) * PI / 2) ** 2, rows = []; // side = o kolik musí uhnout, aby nedopadl na schody
  for (let j = 0; j <= ny; j++) { const v = 1 - j / ny; rows.push(Array.from({ length: nx + 1 }, (_, k) => { const u = k / nx, hang = Math.sin(u * PI * 5 + v * 1.4 + q * 9 * calm) * 0.14 * (0.35 + 0.65 * v) + v * v * 0.11, yy = -h * v - drop + (u - 0.5) * tilt * w * (1 - t * 0.6), e = -yy - D; // e = kolik látky už dosáhlo podlahy
    if (e <= 0) return [(u - 0.5) * w * (1 + 0.04 * Math.sin(q * 7)) + side, yy, hang + out];
    const f = Math.min(1, e / 0.5), r = Math.sin(e * 2.3 + u * 2.2 + i) * 0.5 + 0.5, s = Math.sin(e * 5.1 - u * 5) * 0.5 + 0.5; return [(u - 0.5) * w * (1 + 0.05 * Math.sin(e * 1.7 + i * 2)) + 0.18 * f * Math.sin(e * 1.3 + i * 3) + side, -D + 0.035 + f * (0.24 * r * r + 0.07 * s) * (1 + 0.5 * calm), hang * (1 - f) + out + e * 0.66]; })); }
  return new Mesh().add(skin(rows, R.CLOTH, { close: false, flip: true, uv: uv[i ? 'praporB' : 'praporW'] }));
}
export const BELL_Z = 2.2; // jak daleko od zdi zvon visí: když se rozhoupe, nesmí se jí dotknout
export const ROPE_AT = [1.84, 0, 1.0]; // konec páky vůči ose zvonu
export { at, bx, flat, column, candlestick, wax, archivolt, wall, recess, wing }; // staví z nich i js/lateran/behind.js
