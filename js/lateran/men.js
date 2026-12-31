// Trojrozměrné figury. Jednotka = strana pole, figura stojí na výšce 0 a dívá se k +z (k hráči), aby byla poznat po tváři.
import { DETAIL, Mesh, lathe, roundBox, cyl, ball, rod, tube, curve, plate, smooth, loft, storeys, torus, skin, trans, rot, scale, mul } from './shapes.js?v=81';
import { chain } from './mat.js?v=81';

export const M = { BODY: 0, GOLD: 1, DARK: 2, ACCENT: 3, STEEL: 4, FACE: 5 };
export const HEIGHT = { K: 1.5, Q: 1.3, R: 1.12, B: 1.12, N: 1.3, C: 1.08, P: 0.96 };
const FLIP = rot(Math.PI / 2, 1, 0, 0), T = trans, box = (w, h, d, m, r = 0.01) => roundBox(w, h, d, Math.min(r, w / 2.1, h / 2.1, d / 2.1), { mat: m, n: 1 });

const base = (g, r = 0.36) => g.add(lathe([[0, 0], [r - 0.012, 0, M.BODY, 1], [r, 0.016], [r, 0.05, M.BODY], [r - 0.02, 0.075, M.BODY, 1], [r - 0.028, 0.075, M.GOLD, 1], [r - 0.022, 0.09, M.GOLD], [r - 0.03, 0.105, M.GOLD, 1], [r - 0.04, 0.105, M.BODY, 1], [r - 0.07, 0.135], [0, 0.15]], { seg: 44 }));
const folds = (n, k, tw = 0.5) => (t, u) => 1 + k * (1 - u) ** 1.1 * Math.sin(n * t + Math.sin(t * 2) * tw) * (1 - 0.9 * Math.exp(-(((t - Math.PI / 2) / 0.3) ** 2)));
// Pás látky přesně po předku roucha: S = patra roucha, x = střed, w = šířka, y0–y1 = od–do
function band(g, S, x, w, y0, y1, m = M.GOLD, off = 0.008) {
  const C = storeys(S, 4), at = (y) => { let i = 1; while (i < C.length - 1 && C[i][0] < y) i++; const a = C[i - 1], b = C[i], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0] || 1))); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (a[3] || 0) + ((b[3] || 0) - (a[3] || 0)) * t]; }, R = [];
  for (let i = 0; i <= 14; i++) { const y = y0 + (y1 - y0) * i / 14, [W, D, z] = at(y); R.push([-0.5, 0, 0.5].map((u) => { const X = x + u * w, q = Math.max(0, 1 - (X / (W / 2)) ** 2); return [X, y, z + D / 2 * Math.sqrt(q) + off]; })); }
  g.add(skin(R, m, { close: false, flip: true })); g.add(skin(R.map((r) => [[r[0][0], r[0][1], r[0][2] - 0.03], r[0]]), m, { close: false, flip: true })); g.add(skin(R.map((r) => [r[2], [r[2][0], r[2][1], r[2][2] - 0.03]]), m, { close: false, flip: true }));
}
const robe = (g, S, { n = 13, k = 0.05, m = M.BODY } = {}) => g.add(loft(storeys(S, 4), m, { seg: 52, fold: folds(n, k) }));
const cross = (g, x, y, z, h, w, t, m = M.GOLD, up = 0.66) => { g.add(box(t, h, t, m, t * 0.3), T(x, y + h / 2, z)); g.add(box(w, t, t, m, t * 0.3), T(x, y + h * up, z)); for (const [a, b] of [[0, h], [-w / 2, h * up], [w / 2, h * up]]) g.add(ball(t * 0.78, { mat: m, seg: 10 }), T(x + a, y + b, z)); };
function crown(g, y, r, h, n, tilt = 0) { // zlatá obruč s hroty
  g.add(lathe([[r - 0.008, 0, M.GOLD, 1], [r + 0.014, 0, M.GOLD, 1], [r + 0.016, h * 0.36, M.GOLD, 1], [r - 0.004, h * 0.4, M.GOLD, 1]], { seg: 36 }), T(0, y, 0));
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.add(lathe([[0.02, 0, M.GOLD], [0.013, h * 0.3], [0.021, h * 0.48], [0.0, h * 0.72]], { seg: 7, mat: M.GOLD }), chain(rot(a, 0, 1, 0), T(0, y + h * 0.3, r + 0.004), rot(tilt, 1, 0, 0))); }
}

function pope() {
  const g = new Mesh(); base(g, 0.37);
  const S = [[0.12, 0.6, 0.54], [0.24, 0.56, 0.5], [0.44, 0.47, 0.42], [0.6, 0.44, 0.36], [0.72, 0.44, 0.33], [0.79, 0.34, 0.27], [0.84, 0.17, 0.17]]; robe(g, S, { n: 15, k: 0.06 }); band(g, S, 0, 0.055, 0.42, 0.73); for (const q of [-1, 1]) band(g, S, q * 0.12, 0.035, 0.13, 0.72);
  // zlatý lem pláště a pallium
  g.add(torus(0.165, 0.024, { mat: M.GOLD, seg: 32, sides: 8 }), chain(T(0, 0.765, 0.01), scale(1.08, 1, 0.88)));
  g.add(cyl(0.034, 0.014, { mat: M.ACCENT, seg: 16 }), chain(T(0, 0.775, 0.172), FLIP));
  g.add(ball(0.088, { mat: M.FACE, seg: 20 }), chain(T(0, 0.885, 0.012), scale(0.95, 1.05, 1)));
  // tiára: vejce se třemi korunami, jablko a kříž
  const egg = [[0.118, 0.905], [0.15, 0.95], [0.168, 1.02], [0.164, 1.1], [0.146, 1.18], [0.112, 1.255], [0.066, 1.308], [0, 1.33]]; g.add(lathe(egg, { seg: 40, mat: M.BODY }));
  crown(g, 0.925, 0.146, 0.13, 12, 0.18); crown(g, 1.055, 0.168, 0.12, 12, -0.05); crown(g, 1.175, 0.147, 0.11, 10, -0.28);
  g.add(ball(0.036, { mat: M.GOLD, seg: 16 }), T(0, 1.345, 0)); cross(g, 0, 1.365, 0, 0.135, 0.1, 0.026);
  for (const s of [-1, 1]) g.add(box(0.05, 0.26, 0.012, M.GOLD, 0.004), chain(T(s * 0.06, 0.82, -0.155), rot(0.12, 1, 0, 0)));
  return g;
}

function inquisitor() {
  const g = new Mesh(); base(g, 0.36);
  const S = [[0.12, 0.56, 0.5], [0.24, 0.52, 0.46], [0.44, 0.42, 0.36], [0.58, 0.39, 0.32], [0.68, 0.41, 0.31], [0.75, 0.33, 0.26], [0.8, 0.16, 0.16]]; robe(g, S, { n: 14, k: 0.055 }); band(g, S, 0, 0.13, 0.13, 0.69);
  g.add(lathe([[0.2, 0], [0.19, 0.05], [0.12, 0.09], [0.08, 0.1]], { seg: 34, mat: M.BODY }), chain(T(0, 0.7, 0), scale(1.06, 1, 0.86)));
  g.add(ball(0.09, { mat: M.FACE, seg: 20 }), T(0, 0.875, 0.012));
  // biret se třemi hřebínky a bambulí
  g.add(loft([[0.92, 0.2, 0.2], [0.93, 0.225, 0.225], [0.965, 0.228, 0.228]], M.GOLD, { e: 0.5, seg: 32 })); g.add(loft(storeys([[0.962, 0.222, 0.222], [1.03, 0.245, 0.245], [1.085, 0.262, 0.262], [1.1, 0.24, 0.24], [1.105, 0.1, 0.1]], 3), M.BODY, { e: 0.42, seg: 36 }));
  for (const a of [0, 1, 2]) g.add(plate(smooth([[0, 0, 1], [0.128, 0, 1], [0.13, 0.05], [0.085, 0.1], [0.03, 0.075], [0, 0.05, 1]], 4), 0.026, 0.008, M.BODY), chain(T(0, 1.095, 0), rot(a * 2.0944 + Math.PI / 2, 0, 1, 0)));
  g.add(ball(0.037, { mat: M.GOLD, seg: 16 }), T(0, 1.165, 0));
  // otevřená kniha a meč spravedlnosti
  for (const s of [-1, 1]) { const Q = chain(T(s * 0.058, 0.565, 0.232), rot(-0.55, 1, 0, 0), rot(s * 0.26, 0, 1, 0)); g.add(box(0.122, 0.15, 0.022, M.GOLD, 0.006), Q); g.add(box(0.106, 0.134, 0.012, M.STEEL, 0.004), mul(Q, T(0, 0, 0.014))); }
  const W = T(-0.275, 0.1, 0.06); g.add(plate([[-0.028, 0.32], [0, 0.32], [0.028, 0.32], [0.026, 1.0], [0, 1.1], [-0.026, 1.0]], 0.018, 0.006, M.STEEL), W); g.add(box(0.17, 0.032, 0.036, M.GOLD, 0.01), mul(W, T(0, 0.31, 0))); g.add(cyl(0.016, 0.14, { mat: M.ACCENT, seg: 10 }), mul(W, T(0, 0.17, 0))); g.add(ball(0.028, { mat: M.GOLD, seg: 12 }), mul(W, T(0, 0.155, 0)));
  g.add(tube([[-0.16, 0.66, 0.02], [-0.23, 0.56, 0.05], [-0.268, 0.42, 0.065]], (t) => 0.052 - t * 0.014, { mat: M.BODY, sides: 9 }));
  return g;
}

function cardinal() {
  const g = new Mesh(); base(g, 0.36);
  robe(g, [[0.12, 0.56, 0.5], [0.24, 0.52, 0.46], [0.42, 0.42, 0.37], [0.54, 0.38, 0.32], [0.64, 0.32, 0.27], [0.72, 0.18, 0.18]], { n: 14, k: 0.055 });
  g.add(loft(storeys([[0.47, 0.47, 0.4], [0.49, 0.475, 0.405], [0.58, 0.43, 0.35], [0.67, 0.32, 0.27], [0.74, 0.17, 0.17]], 3), M.BODY, { seg: 44 })); g.add(torus(0.232, 0.012, { mat: M.GOLD, seg: 40, sides: 7 }), chain(T(0, 0.478, 0), scale(1.02, 1, 0.87)));
  cross(g, 0, 0.49, 0.205, 0.13, 0.085, 0.02); for (let i = 0; i < 4; i++) g.add(ball(0.013, { mat: M.GOLD, seg: 8 }), T(0, 0.43 - i * 0.075, 0.21 + i * 0.013));
  g.add(ball(0.09, { mat: M.FACE, seg: 20 }), T(0, 0.795, 0.012));
  // galero: široká krempa, nízké dýnko, šňůry se střapci
  g.add(lathe([[0.02, 0.855], [0.3, 0.846, M.BODY], [0.315, 0.853], [0.31, 0.866, M.BODY], [0.17, 0.886], [0.142, 0.9, M.BODY, 1], [0.146, 0.9, M.GOLD, 1], [0.146, 0.935, M.GOLD, 1], [0.142, 0.935, M.BODY, 1], [0.134, 0.985], [0.1, 1.025], [0.045, 1.04], [0, 1.042]], { seg: 48, mat: M.BODY })); g.add(torus(0.311, 0.012, { mat: M.GOLD, seg: 48, sides: 7 }), T(0, 0.857, 0)); g.add(ball(0.024, { mat: M.GOLD, seg: 12 }), T(0, 1.048, 0));
  for (const s of [-1, 1]) for (const [z, y] of [[0.09, 0.52], [-0.02, 0.6]]) { g.add(tube(curve([[s * 0.292, 0.85, z * 0.7], [s * 0.315, 0.75, z], [s * 0.292, y, z * 1.25]], 4), 0.0085, { mat: M.GOLD, sides: 6 })); g.add(lathe([[0.03, 0], [0.033, 0.01], [0.014, 0.062], [0.018, 0.078], [0, 0.09]], { seg: 10, mat: M.GOLD }), T(s * 0.292, y - 0.085, z * 1.25)); }
  return g;
}

function monk() {
  const g = new Mesh(); base(g, 0.35);
  robe(g, [[0.12, 0.54, 0.48], [0.24, 0.5, 0.44], [0.44, 0.41, 0.35], [0.5, 0.375, 0.32], [0.6, 0.4, 0.33], [0.7, 0.36, 0.29], [0.77, 0.18, 0.18]], { n: 11, k: 0.07 });
  g.add(torus(0.185, 0.018, { mat: M.GOLD, seg: 36, sides: 7 }), chain(T(0, 0.495, 0), scale(1.03, 1, 0.9))); for (const s of [0, 1]) g.add(tube(curve([[0.05, 0.5, 0.165], [0.06 + s * 0.045, 0.4, 0.2], [0.065 + s * 0.06, 0.25 + s * 0.05, 0.235]], 4), 0.012, { mat: M.GOLD, sides: 6 }));
  g.add(loft(storeys([[0.66, 0.4, 0.34], [0.7, 0.38, 0.33], [0.76, 0.28, 0.27, -0.01], [0.8, 0.2, 0.2, -0.02]], 3), M.BODY, { seg: 36 })); g.add(ball(0.12, { mat: M.BODY, seg: 18 }), chain(T(0, 0.76, -0.13), scale(0.95, 0.72, 0.72))); // kapuce na zádech
  g.add(ball(0.112, { mat: M.FACE, seg: 24 }), chain(T(0, 0.9, 0.01), scale(0.92, 1.06, 0.98)));
  g.add(torus(0.082, 0.031, { mat: M.DARK, seg: 30, sides: 9 }), chain(T(0, 0.935, -0.004), rot(-0.2, 1, 0, 0), scale(1, 1.25, 1.06))); g.add(ball(0.056, { mat: M.DARK, seg: 14 }), chain(T(0, 0.822, 0.078), scale(1, 1, 0.75))); // tonzura a vous
  g.add(tube(curve([[0.16, 0.68, 0.02], [0.245, 0.58, 0.07], [0.285, 0.62, 0.12]], 4), (t) => 0.055 - t * 0.012, { mat: M.BODY, sides: 9 })); g.add(ball(0.036, { mat: M.FACE, seg: 12 }), T(0.29, 0.635, 0.13));
  g.add(cyl(0.017, 1.02, { mat: M.GOLD, seg: 12 }), T(0.29, 0.1, 0.13)); cross(g, 0.29, 1.08, 0.13, 0.2, 0.15, 0.032);
  return g;
}

function pyre() { // hranice: kůl a tři patra polen
  const g = new Mesh(); base(g, 0.37);
  const log = (a, b, r) => { g.add(rod(a, b, r, { mat: M.BODY, seg: 14 })); for (const [p, q] of [[a, b], [b, a]]) { const d = p.map((v, i) => (v - q[i])), l = Math.hypot(...d); g.add(rod(p, p.map((v, i) => v + d[i] / l * 0.008), r * 0.8, { mat: M.GOLD, seg: 14 })); } };
  for (const u of [-0.2, 0, 0.2]) { log([-0.3 + Math.abs(u) * 0.2, 0.2, u], [0.3 - Math.abs(u) * 0.2, 0.2, u], 0.072); log([u * 0.95, 0.325, -0.27], [u * 0.95, 0.325, 0.27], 0.066); if (Math.abs(u) > 0.1) log([-0.22, 0.44, u * 0.7], [0.22, 0.44, u * 0.7], 0.058); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3, c = Math.cos(a), s = Math.sin(a); g.add(rod([c * 0.27, 0.15, s * 0.27], [c * 0.075, 0.62 + (i % 3) * 0.03, s * 0.075], 0.021, { mat: i % 3 ? M.BODY : M.DARK, seg: 7 })); }
  g.add(cyl(0.062, 0.94, { mat: M.BODY, seg: 18, r2: 0.05, bevel: 0.012 }), T(0, 0.12, 0)); g.add(box(0.3, 0.06, 0.06, M.BODY, 0.012), T(0, 0.93, 0)); // kůl s příčkou
  g.add(tube(Array.from({ length: 50 }, (_, i) => { const t = i / 49, a = t * 6.283 * 3.5; return [Math.cos(a) * 0.066, 0.66 + t * 0.16, Math.sin(a) * 0.066]; }), 0.011, { mat: M.GOLD, sides: 6 }));
  g.add(cyl(0.012, 0.03, { mat: M.GOLD, seg: 10 }), T(0, 1.06, 0)); g.add(ball(0.03, { mat: M.GOLD, seg: 12 }), T(0, 1.085, 0));
  return g;
}

function crusader() {
  const g = new Mesh(); base(g, 0.36);
  const S = [[0.12, 0.58, 0.52], [0.24, 0.54, 0.48], [0.42, 0.48, 0.42], [0.52, 0.47, 0.38], [0.6, 0.36, 0.32]]; robe(g, S, { n: 12, k: 0.05 }); band(g, S, 0, 0.06, 0.16, 0.5); for (const q of [-1, 1]) band(g, S, q * 0.07, 0.09, 0.36, 0.42);
  // hrncová přilba s křížem, který je vidět i shora
  g.add(loft(storeys([[0.54, 0.4, 0.44], [0.56, 0.42, 0.46], [0.74, 0.43, 0.48], [0.92, 0.42, 0.465], [0.985, 0.38, 0.42]], 3), M.STEEL, { seg: 44 })); g.add(loft([[0.985, 0.38, 0.42], [1.0, 0.36, 0.4], [1.006, 0.1, 0.1]], M.STEEL, { seg: 44 }));
  g.add(torus(0.21, 0.013, { mat: M.GOLD, seg: 44, sides: 7 }), chain(T(0, 0.56, 0), scale(1.02, 1, 1.11)));
  const Z = (y) => 0.23 + (y < 0.6 ? -0.002 : 0.008); g.add(tube(curve([[0, 0.55, 0.236], [0, 0.74, 0.246], [0, 0.93, 0.238], [0, 0.99, 0.2], [0, 1.008, 0.1], [0, 1.01, 0], [0, 1.008, -0.1], [0, 0.99, -0.2], [0, 0.9, -0.236]], 3), 0.017, { mat: M.GOLD, sides: 8 }));
  g.add(tube(curve([[-0.18, 0.975, 0], [-0.1, 1.008, 0], [0.1, 1.008, 0], [0.18, 0.975, 0]], 4), 0.017, { mat: M.GOLD, sides: 8 })); g.add(torus(0.215, 0.015, { mat: M.GOLD, seg: 44, sides: 7 }), chain(T(0, 0.79, 0), scale(1.0, 1, 1.12)));
  for (const s of [-1, 1]) { g.add(box(0.135, 0.032, 0.04, M.DARK, 0.008), chain(T(s * 0.09, 0.845, 0.212), rot(s * 0.36, 0, 1, 0))); for (const [a, b] of [[0.06, 0.7], [0.11, 0.7], [0.06, 0.64], [0.11, 0.64]]) g.add(cyl(0.013, 0.02, { mat: M.DARK, seg: 8 }), chain(T(s * a, b, Z(b) - a * 0.13 - 0.008), rot(s * a * 2.6, 0, 1, 0), FLIP)); }
  return g;
}

function pilgrim() {
  const g = new Mesh(); base(g, 0.31);
  robe(g, [[0.12, 0.46, 0.42], [0.22, 0.42, 0.38], [0.38, 0.33, 0.3], [0.5, 0.31, 0.27], [0.58, 0.28, 0.25], [0.64, 0.17, 0.17]], { n: 10, k: 0.07 }); g.add(torus(0.158, 0.015, { mat: M.GOLD, seg: 30, sides: 6 }), chain(T(0, 0.385, 0), scale(1.03, 1, 0.93))); g.add(tube([[0.03, 0.38, 0.15], [0.05, 0.28, 0.185], [0.055, 0.2, 0.2]], 0.01, { mat: M.GOLD, sides: 6 }));
  g.add(loft(storeys([[0.55, 0.32, 0.28], [0.6, 0.27, 0.26], [0.66, 0.24, 0.25], [0.75, 0.262, 0.27, -0.005], [0.84, 0.225, 0.24, -0.02], [0.9, 0.13, 0.16, -0.045], [0.925, 0.03, 0.05, -0.07]], 3), M.BODY, { seg: 34 })); // kápě
  g.add(ball(0.095, { mat: M.FACE, seg: 20 }), chain(T(0, 0.735, 0.062), scale(0.92, 1.12, 0.92))); g.add(torus(0.093, 0.016, { mat: M.GOLD, seg: 30, sides: 7 }), chain(T(0, 0.735, 0.098), rot(Math.PI / 2 - 0.08, 1, 0, 0), scale(0.98, 1, 1.18)));
  g.add(cyl(0.014, 0.82, { mat: M.GOLD, seg: 10 }), T(0.24, 0.08, 0.09)); g.add(ball(0.027, { mat: M.GOLD, seg: 12 }), T(0.24, 0.905, 0.09)); g.add(ball(0.022, { mat: M.GOLD, seg: 10 }), T(0.268, 0.775, 0.1)); g.add(ball(0.034, { mat: M.GOLD, seg: 12 }), T(0.268, 0.73, 0.1)); // hůl s tykví
  g.add(tube([[0.12, 0.55, 0.03], [0.19, 0.48, 0.07], [0.225, 0.52, 0.09]], (t) => 0.04 - t * 0.01, { mat: M.BODY, sides: 8 }));
  return g;
}

const chip = (r = 0.45, h = 0.05) => lathe([[0, 0], [r - 0.015, 0, M.ACCENT, 1], [r, 0.014], [r, h - 0.014], [r - 0.018, h, M.ACCENT, 1], [r - 0.035, h, M.GOLD, 1], [r - 0.06, h, M.GOLD, 1], [r - 0.062, h, M.ACCENT, 1], [0, h]], { seg: 48, mat: M.ACCENT });
function seal() { // pečeť Inkvizice: kapka vosku s křížem
  const g = new Mesh(); g.add(loft([[0, 0.24, 0.24], [0.02, 0.25, 0.25], [0.04, 0.23, 0.23], [0.045, 0.17, 0.17], [0.036, 0.16, 0.16]], M.ACCENT, { seg: 30, fold: (t) => 1 + 0.06 * Math.sin(5 * t + 1) + 0.04 * Math.sin(3 * t) })); g.add(box(0.03, 0.014, 0.12, M.GOLD, 0.004), T(0, 0.04, 0)); g.add(box(0.09, 0.014, 0.03, M.GOLD, 0.004), T(0, 0.04, -0.015)); return g;
}
function link() { // článek řetězu
  return new Mesh().add(torus(0.05, 0.014, { mat: M.STEEL, seg: 16, sides: 7 }), scale(1, 1, 1.5));
}
function die() { // kostka z kosti
  const g = new Mesh(); g.add(roundBox(0.62, 0.62, 0.62, 0.1, { mat: M.BODY, n: 4 })); const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
  const F = [[1, rot(0, 0, 1, 0)], [6, rot(Math.PI, 1, 0, 0)], [2, rot(Math.PI / 2, 1, 0, 0)], [5, rot(-Math.PI / 2, 1, 0, 0)], [3, rot(-Math.PI / 2, 0, 0, 1)], [4, rot(Math.PI / 2, 0, 0, 1)]]; for (const [n, R] of F) for (const [a, b] of P[n]) g.add(cyl(0.052, 0.012, { mat: M.DARK, seg: 14 }), chain(R, T(a * 0.155, 0.302, b * 0.155))); return g;
}

export function buildMen(k = 0.6, tol = 0) { DETAIL.k = k; DETAIL.tol = tol; try { return { K: pope(), Q: inquisitor(), R: pyre(), B: cardinal(), N: monk(), C: crusader(), P: pilgrim(), chip: chip(), seal: seal(), link: link(), die: die() }; } finally { DETAIL.k = 1; DETAIL.tol = 0; } }
