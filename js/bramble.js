// Schizma – těleso trnové koruny: spletené proutky a trny do všech stran. Kreslí ho grafická karta, takže je z každého úhlu celé
// a správně se zakrývá. Kde to nejde, nakreslí ho skoro stejně procesor; ten kreslí i malou korunu na podušce.
// Osy jako v solid.js: x doprava, y dolů, z k hráči. Koruna leží, její osa je svislá; a je úhel po směru hodin při pohledu shora.
import { minus, dot, unit, cross } from './solid.js?v=73';

const TAU = 2 * Math.PI, R = 100, EYE = 900; // poloměr koruny; z jaké dálky se na ni hledí
const at = (r, a, h) => [-r * Math.sin(a), -h, r * Math.cos(a)], plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dice = (s) => (lo = 0, hi = 1) => lo + ((hi - lo) * (s = (s * 16807) % 2147483647)) / 2147483647; // náhoda, která vyjde pokaždé stejně

// ---------- z čeho koruna je ----------
// Tři silnější proutky se kolem sebe ovíjejí a tenký šlahoun je opačným směrem drží pohromadě
const core = (a) => [R + 1.8 * Math.sin(2 * a + 1), 1.6 * Math.sin(3 * a)]; // nikdy není docela kulatá ani rovná
const winding = (k, n, wide) => (a) => { const f = n * a + k + 0.3 * Math.sin(2 * a), [r, h] = core(a); return { f, p: at(r + wide * Math.cos(f), a, h + wide * Math.sin(f)) }; };
const TWIGS = [0, 1, 2].map((j) => ({ on: winding((j * TAU) / 3, 5, 7.2), wide: (a) => 5.5 + 0.45 * Math.sin(9 * a + 2 * j) + 0.3 * Math.sin(17 * a + j) }));
const VINE = { on: winding(0.7, -9, 14.5), wide: (a) => 1.7 + 0.25 * Math.sin(11 * a) };

// Trny: { a, way, p: kde vyrůstá, d: kam míří, l: délka, w: tloušťka, bend: prohnutí }. Dvanáct jich leží v rovině kruhu a míří
// dovnitř nebo ven podle order. Ostatní míří nahoru a dolů a naklánějí se podél proutků: při pohledu shora nebo zdola se schovají
// před proutky a za ně a zbude jen správné pořadí. Odjinud se s těmi pravými pletou, barvou ani velikostí se od nich neliší.
export function spines(order, seed = 5, more = 30) {
  const rnd = dice(seed), out = [];
  const root = (a, x, y) => TWIGS.map((t) => t.on(a)).sort((p, q) => x * Math.cos(q.f) + y * Math.sin(q.f) - x * Math.cos(p.f) - y * Math.sin(p.f))[0]; // proutek, který je v tom směru nejdál
  const grow = (a, way, x, y, side, l) => {
    const { f, p } = root(a, x, y), lean = x ? 0 : (-Math.sign(Math.cos(f)) * rnd(0.3) * (8.5 + 7.2 * Math.abs(Math.cos(f)))) / l, along = [-Math.cos(a), 0, -Math.sin(a)]; // co míří vzhůru, kloní se nad proutky, ale ne až za ně
    const d = unit(plus(at(x + lean, a, y), along, side));
    out.push({ a, way, p, d, l, w: rnd(2.9, 3.5), bend: unit(cross(d, [rnd(-1), rnd(-1), rnd(-1)])).map((v) => v * rnd(0.05, 0.13)) });
  };
  order.forEach((inward, i) => grow(((i + 0.5) * TAU) / order.length, inward ? 'in' : 'out', inward ? -1 : 1, rnd(-0.16, 0.16), rnd(-0.1, 0.1), rnd(33, 36)));
  for (let k = 0; k < more; k++) grow(((k + rnd(0.2, 0.8)) * TAU) / more, k % 2 ? 'up' : 'down', 0, k % 2 ? 1 : -1, rnd(0.05, 0.7) * (rnd() < 0.5 ? -1 : 1), rnd(35, 42));
  return out;
}

// Síť trojúhelníků: body, normály a k nim [podél, kolem, druh, stín]. Druh 0–2 proutky, 3 šlahoun, 4 trn; stín je tam, kde se proutek
// obrací k ostatním. fine: jak je jemná.
export function mesh(thorns, fine = 1) {
  // trubky, ze kterých koruna je: row(0 až 1) dá pro každou řadu střed c, směr dir, poloměr r, místo podél a případně sklon stěny lean a stranu ve stínu
  const tubes = [], tube = (kind, rows, sides, hint, row) => tubes.push({ kind, rows: Math.round(rows * fine), sides: Math.round(sides * fine), hint, row });
  const branch = ({ on, wide }, kind, rows, sides) => tube(kind, rows, sides, [0, 1, 0], (s) => {
    const a = s * TAU, c = on(a).p, [r, h] = core(a);
    return { c, dir: unit(minus(on(a + 0.004).p, on(a - 0.004).p)), r: wide(a), along: a * R, lean: 0, dark: unit(minus(at(r, a, h), c)) };
  });
  TWIGS.forEach((t, j) => branch(t, j, 280, 18));
  branch(VINE, 3, 340, 8);
  for (const { p, d, l, w, bend } of thorns) tube(4, 10, 14, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], (t) => (
    { c: plus(plus(p, d, l * t), bend, l * t * t), dir: unit(plus(d, bend, 2 * t)), r: w * (1 - t) ** 0.85 * (1 + 0.5 * (1 - t) ** 6), along: t, lean: t > 0.999 ? 99 : w / l, dark: [0, 0, 0] })); // u paty se rozšiřuje
  const sum = (f) => tubes.reduce((n, t) => n + f(t), 0), n = sum((t) => (t.rows + 1) * (t.sides + 1));
  const pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), tex = new Float32Array(4 * n), idx = new Uint16Array(6 * sum((t) => t.rows * t.sides));
  let v = 0, e = 0; // kolikátý bod a kolikátý roh trojúhelníku je na řadě
  for (const { kind, rows, sides, hint, row } of tubes) {
    const ring = Array.from({ length: sides + 1 }, (_, j) => (j / sides) * TAU), C = ring.map(Math.cos), S = ring.map(Math.sin);
    for (let i = 0; i <= rows; i++) {
      const { c, dir, r, along, lean, dark } = row(i / rows), u = unit(cross(hint, dir)), w = cross(dir, u), k = 1 / Math.hypot(1, lean);
      for (let j = 0; j <= sides; j++, v++) {
        const x = u[0] * C[j] + w[0] * S[j], y = u[1] * C[j] + w[1] * S[j], z = u[2] * C[j] + w[2] * S[j], o = 3 * v, q = 4 * v;
        pos[o] = c[0] + x * r; pos[o + 1] = c[1] + y * r; pos[o + 2] = c[2] + z * r;
        nor[o] = (x + dir[0] * lean) * k; nor[o + 1] = (y + dir[1] * lean) * k; nor[o + 2] = (z + dir[2] * lean) * k;
        tex[q] = along; tex[q + 1] = j / sides; tex[q + 2] = kind; tex[q + 3] = Math.max(0, x * dark[0] + y * dark[1] + z * dark[2]);
        if (i && j) { const g = v - sides - 2; idx[e++] = g; idx[e++] = v - 1; idx[e++] = g + 1; idx[e++] = g + 1; idx[e++] = v - 1; idx[e++] = v; }
      }
    }
  }
  return { pos, nor, tex, idx };
}

// ---------- natočení ----------
// Kvaternion [w, x, y, z]: mul(a, b) otočí nejdřív podle b a pak podle a. Matice je po sloupcích.
export const mul = ([a, b, c, d], [e, f, g, h]) => [a * e - b * f - c * g - d * h, a * f + b * e + c * h - d * g, a * g - b * h + c * e + d * f, a * h + b * g - c * f + d * e];
export const norm = (q) => { const l = Math.hypot(...q) || 1; return q.map((v) => v / l); };
export const about = (axis, a) => [Math.cos(a / 2), ...axis.map((v) => v * Math.sin(a / 2))];
export const between = (a, b, t) => { const c = a.reduce((s, v, i) => s + v * b[i], 0), f = c < 0 ? -1 : 1, w = Math.acos(Math.min(1, c * f)), s = Math.sin(w); return s < 1e-4 ? b : norm(a.map((v, i) => (v * Math.sin((1 - t) * w) + f * b[i] * Math.sin(t * w)) / s)); }; // nejkratší cestou
export const matrix = ([w, x, y, z]) => [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];

// ---------- barvy ----------
const LAMP = unit([-0.466, -0.671, 0.577]), INK = [28, 16, 10];
const WOOD = [[[66, 41, 22], [112, 74, 43], [158, 115, 74]], [[78, 51, 30], [131, 91, 56], [178, 135, 90]], [[58, 36, 21], [97, 63, 38], [142, 102, 66]], [[52, 46, 24], [92, 84, 46], [142, 130, 78]]]; // stín, barva, světlo
const HORN = [[158, 112, 64], [238, 208, 150]], BLOOD = [[104, 16, 20], [186, 54, 44]]; // ve stínu a na světle
const COLLAR = 0.2, WET = 0.64; // kde na trnu končí kůra a kde začíná krev

// ---------- grafická karta ----------
const vec = (c) => `vec3(${c.map((v) => (v / 255).toFixed(4)).join()})`;
// k: měřítko, šířka linky (0 = těleso samo), vzdálenost oka. Linka se v hloubce posouvá kousek k hráči, aby byla celá i tam, kde se proutky dotýkají.
const VERTEX = `#version 300 es
in vec3 p, n; in vec4 t; uniform mat3 m; uniform vec3 k; out vec4 vn, vt;
void main() {
  vec3 q = m * (p + n * k.y); float w = 1. - q.z / k.z, lift = k.y == 0. ? 0. : t.z < 2.5 ? 2.2 : t.z < 3.5 ? .7 : 1. - t.x;
  vn = vec4(m * n, q.z); vt = t; gl_Position = vec4(q.x * k.x, -q.y * k.x, -(q.z + lift) / 200. * w, w);
}`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp int;
in vec4 vn, vt; uniform vec3 k; out vec4 c;
const vec3 wood[12] = vec3[12](${WOOD.flat().map(vec).join()});
float on(float x, float e) { float w = fwidth(x) * .75 + 1e-4; return smoothstep(e - w, e + w, x); }
void main() {
  if (k.y > 0.) { c = vec4(${vec(INK)}, 1.); return; }
  float u = vt.x, d = dot(normalize(vn.xyz), vec3(${LAMP.map((v) => v.toFixed(4)).join()})), l; int kind = int(vt.z + .5); vec3 col;
  if (kind == 4) {
    l = on(d, .16);
    col = mix(mix(${vec(HORN[0])}, ${vec(HORN[1])}, l), mix(${vec(BLOOD[0])}, ${vec(BLOOD[1])}, l), on(u, ${WET}));
    col = mix(mix(wood[0], wood[1], l), mix(${vec(INK)}, col, on(u, ${COLLAR + 0.022})), on(u, ${COLLAR}));
  } else {
    float g = float(kind);
    col = mix(wood[kind * 3], wood[kind * 3 + 1], on(d - vt.w * .55, .02 + .04 * sin(u * .43 + g)));
    col = mix(col, wood[kind * 3 + 2], on(d, .955 + .055 * sin(u * .13 + g * 2.) + .025 * sin(u * .37 + g))); // lesk po proutku tu a tam zmizí
    if (kind < 3) for (int i = 0; i < 4; i++) { // rýhy v kůře
      float h = float(i), a = abs(fract(vt.y - h * .27 - .03 * sin(u * .13 + h * 5.)) - .5) * 35., part = smoothstep(.45, 1.1, sin(u * .19 + h * 2.4 + g) + .5 * sin(u * .47 + h));
      col = mix(col, wood[kind * 3] * .72, (1. - on(a, .42 * part)) * min(1., part * 5.));
    }
  }
  c = vec4(col * mix(.6, 1., smoothstep(-125., 30., vn.w)), 1.); // vzadu je koruna tmavší
}`;
// Připraví kreslení do plátna; vrátí draw(natočení, strana plátna v bodech, kolik jednotek se do ní vejde, linka), nebo null.
// Když draw vrátí false, karta už kreslit nemůže a je potřeba začít s novým plátnem.
export function card(art, body) {
  const gl = art.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const prog = gl.createProgram(), parts = [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].map(([kind, text]) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s); return s; });
  ['p', 'n', 't'].forEach((name, i) => gl.bindAttribLocation(prog, i, name));
  gl.linkProgram(prog);
  [[body.pos, 3], [body.nor, 3], [body.tex, 4]].forEach(([data, n], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, body.idx, gl.STATIC_DRAW);
  let to = null;
  return (q, side, span, ink) => {
    if (gl.isContextLost()) return false;
    if (!to) { // na překlad se čeká až tady, do té doby běží stranou
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog), ...parts.map((s) => gl.getShaderInfoLog(s))); return false; }
      gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); to = ['m', 'k'].map((name) => gl.getUniformLocation(prog, name));
    }
    if (art.width !== side || art.height !== side) art.width = art.height = side;
    gl.viewport(0, 0, side, side); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(to[0], false, matrix(q));
    // nejdřív odvrácené strany, o linku větší a v její barvě, přes ně těleso samo: linka zbude kolem všeho, co něco zakrývá
    for (const line of [ink, 0]) { gl.uniform3f(to[1], 2 / span, line, EYE); gl.cullFace(line ? gl.FRONT : gl.BACK); gl.drawElements(gl.TRIANGLES, body.idx.length, gl.UNSIGNED_SHORT, 0); }
    return true;
  };
}

// ---------- procesor ----------
const rgb = ([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r, TONES = WOOD.map((m) => m.map(rgb)), [HORNS, BLOODS] = [HORN, BLOOD].map((m) => m.map(rgb)), LINE = rgb(INK);
const tint = (kind, u, d, shade) => (kind < 4 ? TONES[kind][d - shade * 0.55 < 0.02 ? 0 : d < 0.955 + 0.055 * Math.sin(u * 0.13 + kind * 2) ? 1 : 2] : u < COLLAR ? TONES[0][+(d > 0.16)] : (u > WET ? BLOODS : HORNS)[+(d > 0.16)]);
// Totéž bez grafické karty, trojúhelník po trojúhelníku s pamětí hloubky, na plátno ctx. Počítá se smooth-krát jemněji a pak zmenší.
export function byHand(ctx, body, q, span, ink, smooth = 2) {
  const { width: w, height: h } = ctx.canvas, W = smooth * w, H = smooth * h, m = matrix(q), k = W / span, { pos, nor, tex, idx } = body, n = pos.length / 3;
  const near = new Float32Array(W * H).fill(-1e9), sheet = document.createElement('canvas'), g = Object.assign(sheet, { width: W, height: H }).getContext('2d'), img = g.createImageData(W, H), out = new Uint32Array(img.data.buffer);
  const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), D = new Float32Array(n);
  for (const line of [ink, 0]) {
    for (let i = 0; i < n; i++) {
      const a = nor[3 * i], b = nor[3 * i + 1], c = nor[3 * i + 2], x = pos[3 * i] + a * line, y = pos[3 * i + 1] + b * line, z = pos[3 * i + 2] + c * line, deep = m[2] * x + m[5] * y + m[8] * z, s = k / (1 - deep / EYE);
      X[i] = W / 2 + (m[0] * x + m[3] * y + m[6] * z) * s; Y[i] = H / 2 + (m[1] * x + m[4] * y + m[7] * z) * s; Z[i] = deep + (line ? (tex[4 * i + 2] < 3 ? 2.2 : 0.7) : 0);
      D[i] = (m[0] * a + m[3] * b + m[6] * c) * LAMP[0] + (m[1] * a + m[4] * b + m[7] * c) * LAMP[1] + (m[2] * a + m[5] * b + m[8] * c) * LAMP[2];
    }
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2], x0 = X[a], y0 = Y[a], ux = X[b] - x0, uy = Y[b] - y0, vx = X[c] - x0, vy = Y[c] - y0, area = ux * vy - uy * vx;
      if (!area || area > 0 === !line) continue;
      const kind = tex[4 * a + 2], xa = Math.max(0, Math.ceil(Math.min(x0, X[b], X[c]) - 0.5)), xb = Math.min(W - 1, Math.floor(Math.max(x0, X[b], X[c]) - 0.5)), ya = Math.max(0, Math.ceil(Math.min(y0, Y[b], Y[c]) - 0.5)), yb = Math.min(H - 1, Math.floor(Math.max(y0, Y[b], Y[c]) - 0.5));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const px = x + 0.5 - x0, py = y + 0.5 - y0, s = (px * vy - py * vx) / area, r = (ux * py - uy * px) / area;
        if (s < 0 || r < 0 || s + r > 1) continue;
        const o = 1 - s - r, z = o * Z[a] + s * Z[b] + r * Z[c], i = y * W + x;
        if (z <= near[i]) continue;
        near[i] = z;
        out[i] = line ? LINE : tint(kind, o * tex[4 * a] + s * tex[4 * b] + r * tex[4 * c], o * D[a] + s * D[b] + r * D[c], o * tex[4 * a + 3] + s * tex[4 * b + 3] + r * tex[4 * c + 3]);
      }
    }
  }
  for (let i = 0; i < out.length; i++) if (out[i]) { const c = out[i], s = Math.max(0, Math.min(1, (near[i] + 125) / 155)), f = 0.6 + 0.4 * s * s * (3 - 2 * s); out[i] = (255 << 24) | ((((c >> 16) & 255) * f) << 16) | ((((c >> 8) & 255) * f) << 8) | ((c & 255) * f); } // vzadu tmavší
  g.putImageData(img, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sheet, 0, 0, w, h);
}
