// Stavebnice těles pro stůl: vše se počítá, žádné soubory s modely.
// Vrchol = poloha (3) + normála (3) + souřadnice obrázku (2) + materiál (1) + zastínění (1)
import { mul, norm, cross, sub, rot, trans, scale } from './mat.js?v=78';

export const STRIDE = 10;

export class Mesh {
  constructor() { this.v = []; this.i = []; }
  get count() { return this.v.length / STRIDE; }
  vert(p, n, uv, m, ao = 1) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], m, ao); return this.count - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // Přidá jiné těleso posunuté a otočené maticí m
  add(g, m = null) {
    const base = this.count, G = g.v, V = this.v, I = this.i;
    if (!m) for (let k = 0; k < G.length; k++) V.push(G[k]);
    else {
      // normály: inverze transponované části 3×3 (měřítko nemusí být stejné ve všech osách)
      const c0 = [m[0], m[1], m[2]], c1 = [m[4], m[5], m[6]], c2 = [m[8], m[9], m[10]], a = cross(c1, c2), b = cross(c2, c0), c = cross(c0, c1), s = Math.sign(c0[0] * a[0] + c0[1] * a[1] + c0[2] * a[2]) || 1;
      for (let k = 0; k < G.length; k += STRIDE) {
        const x = G[k], y = G[k + 1], z = G[k + 2], p = G[k + 3], q = G[k + 4], r = G[k + 5], nx = (a[0] * p + b[0] * q + c[0] * r) * s, ny = (a[1] * p + b[1] * q + c[1] * r) * s, nz = (a[2] * p + b[2] * q + c[2] * r) * s, l = Math.hypot(nx, ny, nz) || 1;
        V.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], nx / l, ny / l, nz / l, G[k + 6], G[k + 7], G[k + 8], G[k + 9]);
      }
    }
    for (let k = 0; k < g.i.length; k++) I.push(base + g.i[k]);
    return this;
  }
}

// Soustružené těleso: profil = [[poloměr, výška, (materiál), (ostrá hrana?)], …] zdola nahoru
// Jemnost modelů: menší číslo = méně plošek. Malé počty (osmihran) zůstávají, jak jsou.
export const DETAIL = { k: 1, tol: 0 };
const fine = (n, low, k = DETAIL.k) => Math.max(Math.min(n, low), Math.round(n * k));
// Podoba pro pohled zdálky: DETAIL.tol = o kolik se smí lišit od té pravé. Řady a sloupce bodů, bez kterých se plocha pohne o míň, vypadnou; protože vypadne vždy celá řada, nevznikne nikde škvíra.
const round = (R) => Math.max(4, Math.ceil(Math.PI / Math.acos(Math.max(-1, 1 - DETAIL.tol / Math.max(R, 1e-6))))); // kolik stran stačí kruhu
const off = (p, a, b) => { let d = 0, l = 0, s = 0; for (let i = 0; i < p.length; i++) { const u = b[i] - a[i], v = p[i] - a[i]; d += u * v; l += u * u; } const t = l ? Math.max(0, Math.min(1, d / l)) : 0; for (let i = 0; i < p.length; i++) { const e = a[i] + (b[i] - a[i]) * t - p[i]; s += e * e; } return Math.sqrt(s); }; // vzdálenost bodu od úsečky
function sift(n, away, stay = () => false) { // čísla bodů 0 … n−1, které zůstanou; away(j, a, b) = o kolik se bod j liší od spojnice a–b
  const out = [0]; let a = 0; for (let i = 1; i < n - 1; i++) { let go = !stay(i); for (let j = a + 1; go && j <= i; j++) go = away(j, a, i + 1) <= DETAIL.tol; if (!go) { out.push(i); a = i; } } out.push(n - 1); return out;
}

export function lathe(profile, { seg: seg0 = 40, mat = 0, ao = null, from = 0, arc = Math.PI * 2, raw = false } = {}) {
  let seg = raw ? seg0 : fine(seg0, 8), P = profile, J = null; const g = new Mesh(), n0 = P.length;
  if (DETAIL.tol) { seg = Math.min(seg, Math.max(2, Math.ceil(round(Math.max(...P.map((p) => Math.abs(p[0])))) * Math.abs(arc) / 6.2832))); const of = (j) => P[j][2] ?? mat, xy = P.map((p) => [p[0], p[1]]); J = sift(n0, (j, a, b) => off(xy[j], xy[a], xy[b]), (j) => P[j][3] || of(j) !== of(j - 1)); P = J.map((j) => profile[j]); }
  const n = P.length;
  const dir = []; // normála každého úseku v rovině (poloměr, výška)
  for (let k = 0; k < n - 1; k++) { const dr = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1], l = Math.hypot(dr, dy) || 1; dir.push([dy / l, -dr / l]); }
  for (let k = 0; k < n - 1; k++) {
    const m = P[k][2] ?? mat;
    const at = (j) => { // hladká normála v bodě j, pokud úhel sousedních úseků není ostrý
      const a = dir[k], b = dir[j === k ? k - 1 : k + 1];
      if (!b || P[j][3]) return a;
      const d = a[0] * b[0] + a[1] * b[1];
      if (d < 0.72) return a;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    const na = at(k), nb = at(k + 1), base = g.count;
    for (let s = 0; s <= seg; s++) {
      const t = from + (s / seg) * arc, c = Math.cos(t), z = Math.sin(t);
      for (const [j, nn] of [[k, na], [k + 1, nb]]) {
        const [r, y] = P[j];
        g.vert([c * r, y, z * r], [c * nn[0], nn[1], z * nn[0]], [s / seg, (J ? J[j] : j) / (n0 - 1)], m, ao ? ao(y, r) : 1);
      }
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; g.quad(a, a + 1, a + 3, a + 2); }
  }
  return g;
}

// Kvádr se zaoblenými hranami; stěny mají souřadnice 0–1, materiál stěny určí face(i): 0 nahoře, 1 dole, 2 vpředu (−z), 3 vzadu (+z), 4 vpravo (+x), 5 vlevo (−x)
export function roundBox(w, h, d, r, { mat = 0, face = null, n: n0 = 3 } = {}) {
  if (r < DETAIL.tol * 1.5) return box(w, h, d, { mat, face }); const n = DETAIL.tol ? 1 : n0 > 1 && DETAIL.k < 0.75 ? n0 - 1 : n0;
  const g = new Mesh(), H = [w / 2, h / 2, d / 2], I = H.map((x) => x - r);
  const F = [ // osa u, osa v, normála
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
    [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]]];
  F.forEach(([U, V, N], fi) => {
    const hu = Math.abs(U[0]) * H[0] + Math.abs(U[1]) * H[1] + Math.abs(U[2]) * H[2], hv = Math.abs(V[0]) * H[0] + Math.abs(V[1]) * H[1] + Math.abs(V[2]) * H[2], hn = Math.abs(N[0]) * H[0] + Math.abs(N[1]) * H[1] + Math.abs(N[2]) * H[2];
    const steps = (half) => { const s = []; for (let k = 0; k <= n; k++) s.push(-half + r * (1 - Math.cos((k / n) * Math.PI / 2)) * 1); for (let k = n; k >= 0; k--) s.push(half - r * (1 - Math.cos((k / n) * Math.PI / 2))); return s; };
    const su = steps(hu), sv = steps(hv), base = g.count, m = face ? face(fi) : mat;
    for (const v of sv) for (const u of su) {
      const p = [0, 1, 2].map((a) => U[a] * u + V[a] * v + N[a] * hn);
      const c = p.map((x, a) => Math.max(-I[a], Math.min(I[a], x)));
      const q = norm(sub(p, c));
      g.vert([c[0] + q[0] * r, c[1] + q[1] * r, c[2] + q[2] * r], q, [(u / hu + 1) / 2, (v / hv + 1) / 2], m);
    }
    const W = su.length;
    for (let j = 0; j < sv.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = base + j * W + i; g.quad(a, a + 1, a + W + 1, a + W); }
  });
  return g;
}

export const cyl = (r, h, { r2 = r, mat = 0, seg = 28, bevel = 0 } = {}) => lathe(bevel
  ? [[0, 0], [r - bevel, 0, mat, 1], [r, bevel], [r2, h - bevel], [r2 - bevel, h, mat, 1], [0, h]]
  : [[0, 0], [r, 0, mat, 1], [r2, h, mat, 1], [0, h]], { seg, mat });

export function ball(r, { mat = 0, seg: seg0 = 24, from = 0, to = 1 } = {}) {
  const seg = fine(seg0, 7);
  const p = [], n = Math.round(seg / 2);
  for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 + Math.PI * (from + (to - from) * (k / n)); p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r]); }
  return lathe(p, { seg, mat, raw: true });
}

// Válec mezi dvěma body (trubka, táhlo)
export function rod(a, b, r, { mat = 0, seg = 12, r2 = r } = {}) {
  const d = sub(b, a), l = Math.hypot(...d), u = [d[0] / l, d[1] / l, d[2] / l];
  const ax = cross([0, 1, 0], u), s = Math.hypot(...ax), ang = Math.atan2(s, u[1]);
  const R = s < 1e-6 ? (u[1] > 0 ? rot(0, 0, 1, 0) : rot(Math.PI, 1, 0, 0)) : rot(ang, ax[0] / s, ax[1] / s, ax[2] / s);
  const g = new Mesh();
  return g.add(cyl(r, l, { r2, mat, seg }), mul(trans(...a), R));
}

export { trans, rot, scale, mul };

// ---------- co přibylo pro baziliku ----------
// Kvádr s rovnými hranami; stěny jako u roundBox: 0 nahoře, 1 dole, 2 vzadu (−z), 3 čelem (+z), 4 vpravo, 5 vlevo
export function box(w, h, d, { mat = 0, face = null, uv = null } = {}) {
  const g = new Mesh(), x = w / 2, y = h / 2, z = d / 2, W = uv || [0, 0, 1, 1];
  const F = [[[-x, y, z], [w, 0, 0], [0, 0, -d], [0, 1, 0]], [[-x, -y, -z], [w, 0, 0], [0, 0, d], [0, -1, 0]], [[x, -y, -z], [-w, 0, 0], [0, h, 0], [0, 0, -1]], [[-x, -y, z], [w, 0, 0], [0, h, 0], [0, 0, 1]], [[x, -y, z], [0, 0, -d], [0, h, 0], [1, 0, 0]], [[-x, -y, -z], [0, 0, d], [0, h, 0], [-1, 0, 0]]];
  F.forEach(([o, u, v, n], i) => panel(g, o, u, v, n, face ? face(i) : mat, W));
  return g;
}
// Obdélník do sítě g: roh o, strany u a v (proti směru hodin při pohledu proti normále n)
export function panel(g, o, u, v, n, m, uv = [0, 0, 1, 1], ao = 1) {
  const p = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t], a = (s, t) => [uv[0] + (uv[2] - uv[0]) * s, uv[1] + (uv[3] - uv[1]) * t];
  g.quad(g.vert(p(0, 0), n, a(0, 0), m, ao), g.vert(p(1, 0), n, a(1, 0), m, ao), g.vert(p(1, 1), n, a(1, 1), m, ao), g.vert(p(0, 1), n, a(0, 1), m, ao)); return g;
}

// Plocha z řad bodů [řada][sloupec]; normály z okolních bodů. close = řady jsou uzavřené prstence, m = materiál nebo funkce (řada, sloupec)
export function skin(rows, m, { close = true, caps = false, flip = false, uv = null } = {}) {
  let I = null, J = null; const M0 = typeof m === 'function' ? m : () => m, n0 = rows.length, k0 = rows[0].length;
  if (DETAIL.tol && close && n0 > 1 && k0 > 3) { // jen uzavřené tvary: s řadami těch otevřených se dál počítá podle čísel
    const far = (f) => { let d = 0; for (let q = 0; q < f.n && d <= DETAIL.tol; q++) d = Math.max(d, f(q)); return d; }, by = (n, f) => Object.assign(f, { n }); I = sift(n0, (j, a, b) => far(by(k0, (c) => off(rows[j][c], rows[a][c], rows[b][c]))), (j) => { for (let c = 0; c < k0; c++) if (M0(j, c) !== M0(j - 1, c)) return true; return false; });
    J = I.some((i) => { for (let c = 1; c < k0; c++) if (M0(i, c) !== M0(i, 0)) return true; return false; }) ? Array.from({ length: k0 }, (_, c) => c) : sift(k0 + 1, (j, a, b) => far(by(I.length, (i) => off(rows[I[i]][j % k0], rows[I[i]][a], rows[I[i]][b % k0])))).slice(0, -1); if (J.length < 3) J = [0, Math.floor(k0 / 3), Math.floor(k0 * 2 / 3)];
    rows = I.map((i) => J.map((c) => rows[i][c]));
  }
  const g = new Mesh(), n = rows.length, k = rows[0].length, M = I ? (i, j) => M0(I[i], J[j % J.length]) : M0, last = close ? k : k - 1;
  const P = (i, j) => rows[Math.max(0, Math.min(n - 1, i))][close ? (j + k) % k : Math.max(0, Math.min(k - 1, j))], S = flip ? -1 : 1;
  const nor = (i, j) => { const a = sub(P(i + 1, j), P(i - 1, j)), b = sub(P(i, j + 1), P(i, j - 1)), c = cross(a, b), l = Math.hypot(...c); return l < 1e-9 ? [0, rows[n - 1][0][1] > rows[0][0][1] ? (i > n / 2 ? 1 : -1) : (i > n / 2 ? -1 : 1), 0] : c.map((v) => v / l * S); };
  const V = [], cols = close ? k + 1 : k;
  for (let i = 0; i < n; i++) { const r = []; for (let j = 0; j < cols; j++) { const t = I ? [j < k ? J[j] / k0 : 1, I[i] / (n0 - 1)] : [j / (cols - 1), i / (n - 1)]; r.push(g.vert(P(i, j), nor(i, j), uv ? [uv[0] + (uv[2] - uv[0]) * t[0], uv[1] + (uv[3] - uv[1]) * t[1]] : t, M(i, j))); } V.push(r); }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < last; j++) { const a = V[i][j], b = V[i + 1][j], c = V[i + 1][j + 1], d = V[i][j + 1]; flip ? g.quad(a, d, c, b) : g.quad(a, b, c, d); }
  if (caps && close) for (const [i, e] of [[0, -1], [n - 1, 1]]) {
    const c = [0, 1, 2].map((a) => rows[i].reduce((x, p) => x + p[a], 0) / k), N = norm(cross(sub(rows[i][1], c), sub(rows[i][0], c))).map((v) => v * e * S), o = g.vert(c, N, [0.5, 0.5], M(i, 0)), W = rows[i].map((p) => g.vert(p, N, [0.5, 0.5], M(i, 0)));
    for (let j = 0; j < k; j++) { const q = (j + 1) % k; e * S > 0 ? g.tri(o, W[q], W[j]) : g.tri(o, W[j], W[q]); }
  }
  return g;
}
const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
// Oblá věž z pater [výška, šířka, hloubka, posun z, posun x]; e = zaoblení (1 elipsa, menší hranatější), fold = funkce (úhel, patro 0–1) → násobek poloměru
export const loft = (S, m, { e = 1, seg = 40, fold = null, caps = true } = {}) => loft0(S, m, e, fine(seg, 16, Math.sqrt(DETAIL.k)), fold, caps);
const loft0 = (S, m, e, seg, fold, caps) => skin(S.map(([y, w, d, z = 0, x = 0], i) => Array.from({ length: seg }, (_, j) => { const t = j / seg * Math.PI * 2, f = fold ? fold(t, i / (S.length - 1)) : 1; return [x + w / 2 * pw(Math.cos(t), e) * f, y, z + d / 2 * pw(Math.sin(t), e) * f]; })), m, { caps });
// Zjemní patra pro loft hladkou křivkou
export const storeys = (S, k = 4) => curve(S.map((s) => [s[0], s[1], s[2], s[3] || 0, s[4] || 0]), k);

// Prstenec (svatozář, obruč): R = poloměr, r = tloušťka
export function torus(R, r, { mat = 0, seg: seg0 = 40, sides: sides0 = 10, from = 0, arc = Math.PI * 2 } = {}) {
  const some = (n, r, q = 1) => DETAIL.tol ? Math.min(n, Math.max(3, Math.ceil(round(r) * q))) : n, seg = some(fine(seg0, 8), R + r, Math.abs(arc) / 6.2832), sides = some(fine(sides0, 5), r);
  const g = new Mesh();
  for (let i = 0; i <= seg; i++) { const a = from + arc * i / seg, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= sides; j++) { const b = Math.PI * 2 * j / sides, n = [c * Math.cos(b), Math.sin(b), s * Math.cos(b)]; g.vert([c * R + n[0] * r, n[1] * r, s * R + n[2] * r], n, [i / seg, j / sides], mat); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; g.quad(a, a + 1, b + 1, b); }
  return g;
}

// Trubka podél křivky (lana, berly, větve): pts = body, r = poloměr nebo funkce (0–1) → poloměr
export function tube(pts, r, { mat = 0, sides: sides0 = 10, cap = true } = {}) {
  const sides = fine(sides0, 5);
  const n = pts.length, R = typeof r === 'function' ? r : () => r, rows = []; let U = null;
  for (let i = 0; i < n; i++) {
    const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    if (!U) U = norm(cross(Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], t)); else { const d = U[0] * t[0] + U[1] * t[1] + U[2] * t[2]; U = norm([U[0] - t[0] * d, U[1] - t[1] * d, U[2] - t[2] * d]); }
    const V = cross(t, U), k = R(i / (n - 1));
    rows.push(Array.from({ length: sides }, (_, j) => { const b = -Math.PI * 2 * j / sides, c = Math.cos(b) * k, s = Math.sin(b) * k; return [0, 1, 2].map((a) => pts[i][a] + U[a] * c + V[a] * s); }));
  }
  return skin(rows, mat, { caps: cap });
}

// Hladká křivka prostorem (Catmull–Rom), body libovolného rozměru
export function curve(P, k = 6) {
  const o = [], n = P.length;
  for (let i = 0; i < n - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  o.push(P[n - 1]); return o;
}

// Trojúhelníky mnohoúhelníku (ořezávání uší), body proti směru hodin
export function triangulate(P) {
  const idx = P.map((_, i) => i), out = [], area = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
  let guard = 9000;
  while (idx.length > 3 && guard--) for (let i = 0; i < idx.length; i++) {
    const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
    if (area(a, b, c) <= 1e-9) continue;
    if (idx.some((p) => p !== a && p !== b && p !== c && area(a, b, p) >= 0 && area(b, c, p) >= 0 && area(c, a, p) >= 0)) continue;
    out.push([a, b, c]); idx.splice(i, 1); break;
  }
  out.push([idx[0], idx[1], idx[2]]); return out;
}
// Hladký obrys danými body; bod s třetí hodnotou 1 je ostrý roh
export function smooth(P, k = 5) {
  const n = P.length, o = [];
  for (let i = 0; i < n; i++) { const p1 = P[i], p2 = P[(i + 1) % n], p0 = p1[2] ? p1 : P[(i + n - 1) % n], p3 = p2[2] ? p2 : P[(i + 2) % n];
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3))); } }
  return o;
}
// Deska daného obrysu v rovině xy (body proti směru hodin), tloušťka d, sražené hrany; uv = výřez atlasu pro přední stranu, edge = materiál boku
export function plate(P, d, bevel, m, { edge = m, back = m, uv = null } = {}) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  if (DETAIL.tol) { const Q = P.map((p) => [p[0], p[1]]), J = sift(P.length + 1, (j, a, b) => off(Q[j % P.length], Q[a], Q[b % P.length])).slice(0, -1); if (J.length > 2) P = J.map((j) => P[j]); if (bevel < DETAIL.tol * 1.5) bevel = 0; }
  const g = new Mesh(), n = P.length, T = triangulate(P);
  const W = uv || [0, 0, 1, 1], tex = (p) => [W[0] + (p[0] - x0) / (x1 - x0) * (W[2] - W[0]), W[1] + (p[1] - y0) / (y1 - y0) * (W[3] - W[1])];
  const nor = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; return norm([b[1] - a[1], -(b[0] - a[0]), 0]); }), I = P.map((p, i) => [p[0] - nor[i][0] * bevel, p[1] - nor[i][1] * bevel]);
  for (const s of back === false ? [1] : [1, -1]) { // back: false = zadní strana není vidět, vynechá se
    const v = I.map((p) => g.vert([p[0], p[1], s * d / 2], [0, 0, s], tex(p), s > 0 ? m : back));
    for (const [a, b, c] of T) s > 0 ? g.tri(v[a], v[b], v[c]) : g.tri(v[a], v[c], v[b]);
    if (bevel) for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = (k, inner) => g.vert(inner ? [I[k][0], I[k][1], s * d / 2] : [P[k][0], P[k][1], s * (d / 2 - bevel)], norm([nor[k][0], nor[k][1], s]), [0, 0], edge), a = q(i, 0), b = q(j, 0), c = q(j, 1), e = q(i, 1); s > 0 ? g.quad(a, b, c, e) : g.quad(a, e, c, b); }
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, z = d / 2 - bevel, sharp = norm([P[j][1] - P[i][1], -(P[j][0] - P[i][0]), 0]), soft = (k) => nor[k][0] * sharp[0] + nor[k][1] * sharp[1] > 0.8 ? nor[k] : sharp; g.quad(g.vert([P[i][0], P[i][1], -z], soft(i), [0, 0], edge), g.vert([P[j][0], P[j][1], -z], soft(j), [0, 0], edge), g.vert([P[j][0], P[j][1], z], soft(j), [0, 0], edge), g.vert([P[i][0], P[i][1], z], soft(i), [0, 0], edge)); }
  return g;
}
// Obdélník s obrázkem z atlasu, střed v počátku, čelem k +z
export const card = (w, h, uv, mat) => panel(new Mesh(), [-w / 2, -h / 2, 0], [w, 0, 0], [0, h, 0], [0, 0, 1], mat, uv);

// Kontrola pro vývoj: kolik trojúhelníků míří jinam než jejich normály (mělo by být 0)
export function wrong(g) {
  let bad = 0; const p = (i) => g.v.slice(i * STRIDE, i * STRIDE + 6);
  for (let k = 0; k < g.i.length; k += 3) { const a = p(g.i[k]), b = p(g.i[k + 1]), c = p(g.i[k + 2]), n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) < 1e-9) continue; if (n[0] * (a[3] + b[3] + c[3]) + n[1] * (a[4] + b[4] + c[4]) + n[2] * (a[5] + b[5] + c[5]) < 0) bad++; }
  return bad;
}
