// Malby pro baziliku: podlaha, šachovnice, mozaiky, desky oltáře, svitky a nápisy. Všechno vzniká na plátnech, žádné obrázky se nestahují.
import { sign, hem, PLACE } from '../signs.js?v=81';
import { RULES_HTML } from '../rules.js?v=81';
import { INITIAL } from '../initial.js?v=81';
import { pieceSVG } from '../pieces.js?v=81';

export const TITLE = 'Cinzel, "Trajan Pro", Georgia, serif', TEXT = '"EB Garamond", Garamond, Georgia, serif';
export const FONTS = [`700 40px Cinzel`, `900 40px Cinzel`, `400 40px "EB Garamond"`, `italic 400 40px "EB Garamond"`];
const C = { white: '#efe7d6', cream: '#f4e9cf', grey: '#c9bfae', red: '#74212f', rosso: '#9a3b28', green: '#2c5b47', blue: '#2f4a94', gold: '#d9a93c', orange: '#cf6b25', ink: '#4a2c17', dark: '#2a2024' };
export const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const TAU = Math.PI * 2;

// ---------- společné kousky ----------
function noise(n, seed) { const c = canvas(n), x = c.getContext('2d'), d = x.createImageData(n, n), r = rng(seed); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c; }
function mottle(x, w, h, k, seed) { x.save(); x.globalCompositeOperation = 'soft-light'; x.imageSmoothingQuality = 'high'; [[9, 0.5], [37, 0.36], [150, 0.24]].forEach(([n, a], i) => { x.globalAlpha = a * k; x.drawImage(noise(n, seed + i), 0, 0, w, h); }); x.restore(); }
// Mramor se žilkami
export function marble(w, h, base, veins, seed, n = 12) {
  const c = canvas(w, h), x = c.getContext('2d'), r = rng(seed); x.fillStyle = base; x.fillRect(0, 0, w, h); mottle(x, w, h, 0.9, seed); x.lineCap = 'round';
  for (let i = 0; i < n; i++) { let a = r() * 0.9 - 0.2, px = r() * w * 1.3 - w * 0.2, py = r() * h; const col = veins[i % veins.length], W = (0.4 + r() * r() * 3) * w / 700; for (let k = 0; k < 40; k++) { const l = w / 40 * (0.5 + r()), qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; x.strokeStyle = col; x.globalAlpha = 0.1 + 0.3 * r(); x.lineWidth = W * (0.4 + r() * 1.1); x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); px = qx; py = qy; a += (r() - 0.5) * 0.9; a *= 0.94; } }
  x.globalAlpha = 1; return c;
}
// Kosmatská mozaika: pole vyplněné trojúhelníky a čtverečky
function sectile(x, X, Y, W, H, cell, cols, seed = 1, grout = '#b8a888') {
  const r = rng(seed), nx = Math.max(1, Math.round(W / cell)), ny = Math.max(1, Math.round(H / cell)), a = W / nx, b = H / ny; x.fillStyle = grout; x.fillRect(X, Y, W, H);
  const tri = (p, c) => { x.fillStyle = c; x.beginPath(); p.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u, v)); x.fill(); }, g = Math.min(a, b) * 0.045;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = X + i * a + g, v = Y + j * b + g, s = a - 2 * g, t = b - 2 * g, A = cols[(i + j) % cols.length], B = cols[(i + j + 1 + (r() < 0.2 ? 1 : 0)) % cols.length], e = (i + j) % 2;
    if (e) { tri([[u, v], [u + s, v], [u, v + t]], A); tri([[u + s, v + g], [u + s, v + t], [u + g, v + t]], B); } else { tri([[u, v], [u + s, v], [u + s, v + t]], A); tri([[u, v + g], [u + s - g, v + t], [u, v + t]], B); } }
}
const strip = (x, X, Y, W, H, seed) => { // úzký pás: kosočtverce na zlatě
  const n = Math.max(1, Math.round(W / H)), a = W / n; x.fillStyle = C.cream; x.fillRect(X, Y, W, H);
  for (let i = 0; i < n; i++) { const u = X + (i + 0.5) * a, v = Y + H / 2, q = (s, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(u, v - s * H); x.lineTo(u + s * a, v); x.lineTo(u, v + s * H); x.lineTo(u - s * a, v); x.fill(); }; q(0.47, [C.red, C.blue, C.green][(i + seed) % 3]); q(0.26, C.gold); q(0.1, C.red);
    for (const [p, w] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.fillStyle = C.gold; x.beginPath(); x.moveTo(X + (i + (p + 1) / 2) * a, Y + (w + 1) / 2 * H); x.lineTo(X + (i + (p + 1) / 2) * a - p * a * 0.36, Y + (w + 1) / 2 * H); x.lineTo(X + (i + (p + 1) / 2) * a, Y + (w + 1) / 2 * H - w * H * 0.36); x.fill(); } }
};
const vstrip = (x, X, Y, W, H, seed) => { x.save(); x.translate(X + W, Y); x.rotate(Math.PI / 2); strip(x, 0, 0, H, W, seed); x.restore(); };
const disc = (x, cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
const ring = (x, cx, cy, r, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke(); };

// ---------- podlaha: dlaždice 12 × 12 s kruhy z porfyru ----------
// Je pod vším ostatním, tak nesmí být vidět první: vzor zůstal, ale skládá se z kamenů, které jsou si barvou blízké, a barevné jsou jen kruhy.
export const FLOOR = 12;
export function floor(S = 2048) {
  const c = canvas(S), x = c.getContext('2d'), k = S / FLOOR, M = marble(S / 2, S / 2, '#b3a48f', ['#9d8e78', '#a99a80'], 5, 9), line = 'rgba(70,54,40,.5)', pale = '#c0b29c';
  x.drawImage(M, 0, 0, S, S);
  sectile(x, 0.62 * k, 0.62 * k, 10.76 * k, 10.76 * k, 0.9 * k, ['#a08f78', '#b2a28b', '#94846d'], 3, '#a89984');
  const st = (r) => { x.save(); x.beginPath(); r(); x.clip(); x.drawImage(M, 0, 0, S, S); x.restore(); };
  const band = (cx, cy, r, w) => { st(() => { x.arc(cx * k, cy * k, (r + w) * k, 0, TAU); x.arc(cx * k, cy * k, r * k, 0, TAU, true); }); ring(x, cx * k, cy * k, r * k, 0.018 * k, line); ring(x, cx * k, cy * k, (r + w) * k, 0.018 * k, line); };
  const rota = (cx, cy, r, col) => { band(cx, cy, r, 0.3); ring(x, cx * k, cy * k, (r - 0.2) * k, 0.4 * k, '#9b8b72'); ring(x, cx * k, cy * k, (r - 0.2) * k, 0.12 * k, '#ab9560'); band(cx, cy, r - 0.58, 0.18); disc(x, cx * k, cy * k, (r - 0.58) * k, col); };
  // kříž z mramorových pásů mezi kruhy
  for (const [a, b, w, h] of [[5.8, 0, 0.4, 12], [0, 5.8, 12, 0.4]]) st(() => x.rect(a * k, b * k, w * k, h * k));
  rota(6, 6, 2.7, '#6f3f38'); [[2.65, 2.65], [9.35, 2.65], [2.65, 9.35], [9.35, 9.35]].forEach(([a, b]) => rota(a, b, 1.66, '#5d685a'));
  for (const [a, b] of [[6, 1.75], [6, 10.25], [1.75, 6], [10.25, 6]]) { st(() => x.rect((a - 0.62) * k, (b - 0.62) * k, 1.24 * k, 1.24 * k)); x.save(); x.translate(a * k, b * k); x.rotate(Math.PI / 4); x.fillStyle = '#94846b'; x.fillRect(-0.36 * k, -0.36 * k, 0.72 * k, 0.72 * k); x.restore(); }
  // okraj: mramor a tenká linka
  for (const [a, b, w, h] of [[0, 0, 12, 0.62], [0, 11.38, 12, 0.62], [0, 0, 0.62, 12], [11.38, 0, 0.62, 12]]) st(() => x.rect(a * k, b * k, w * k, h * k));
  x.strokeStyle = line; x.lineWidth = 0.02 * k; x.strokeRect(0.62 * k, 0.62 * k, 10.76 * k, 10.76 * k); x.strokeStyle = pale; x.lineWidth = 0.05 * k; x.strokeRect(0.36 * k, 0.36 * k, 11.28 * k, 11.28 * k);
  // žíly v kruzích a celkové ošlapání
  const r = rng(77); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(235,218,196,${0.03 + r() * 0.07})`; x.fillRect(r() * S, r() * S, 1 + r() * 2.4, 1 + r() * 2); }
  x.strokeStyle = 'rgba(60,44,34,.2)'; for (let i = 0; i < 22; i++) { let px = r() * S, py = r() * S, a = r() * TAU; x.lineWidth = 0.6 + r() * 1.2; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 9; j++) { a += (r() - 0.5) * 1.3; px += Math.cos(a) * k * 0.2; py += Math.sin(a) * k * 0.2; x.lineTo(px, py); } x.stroke(); }
  mottle(x, S, S, 0.4, 31); return c;
}

// ---------- šachovnice: krémový a červený mramor v rámu z mozaiky ----------
export const HALF = 4.6;
export function board(S = 2048) {
  const c = canvas(S), x = c.getContext('2d'), k = S / (2 * HALF), X = (v) => (v + HALF) * k, r = rng(451);
  const L = marble(1024, 1024, '#e9dabb', ['#c39a5a', '#fff8e6', '#b98f63'], 11, 34), D = marble(1024, 1024, '#8a4a37', ['#d8a98c', '#5a2a20', '#c98f74'], 12, 34), W = marble(1024, 1024, '#e9e0cd', ['#a89a86', '#cbb892'], 13, 26);
  x.drawImage(W, 0, 0, S, S);
  // rám: bílý mramor a v něm pás kosmatské mozaiky, písmena a čísla na kulatých terčích
  const o = 0.17 * k, w = 0.26 * k, l = S - 2 * o; sectile(x, o, o, l, w, w / 2, [C.red, C.gold, C.blue, C.gold], 2); sectile(x, o, S - o - w, l, w, w / 2, [C.red, C.gold, C.blue, C.gold], 4); sectile(x, o, o, w, l, w / 2, [C.blue, C.gold, C.red, C.gold], 5); sectile(x, S - o - w, o, w, l, w / 2, [C.blue, C.gold, C.red, C.gold], 6);
  x.strokeStyle = 'rgba(70,45,25,.6)'; x.lineWidth = k * 0.014; for (const i of [o, o + w]) x.strokeRect(i, i, S - 2 * i, S - 2 * i);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${k * 0.25}px ${TITLE}`;
  const badge = (cx, cy, t, a) => { disc(x, cx, cy, k * 0.21, '#f3ead7'); ring(x, cx, cy, k * 0.205, k * 0.022, '#8f6a25'); ring(x, cx, cy, k * 0.172, k * 0.008, '#8f6a25'); x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#4b2415'; x.fillText(t, 0, k * 0.012); x.restore(); }, e = 4.3;
  for (let i = 0; i < 8; i++) { const F = 'ABCDEFGH'[i], N = String(8 - i); badge(X(i - 3.5), X(e), F, 0); badge(X(i - 3.5), X(-e), F, Math.PI); badge(X(-e), X(i - 3.5), N, 0); badge(X(e), X(i - 3.5), N, Math.PI); }
  for (const a of [-e, e]) for (const b of [-e, e]) { disc(x, X(a), X(b), k * 0.23, '#f3ead7'); disc(x, X(a), X(b), k * 0.17, C.red); disc(x, X(a), X(b), k * 0.07, C.gold); }
  // pole
  for (let y = 0; y < 8; y++) for (let f = 0; f < 8; f++) {
    const light = (f + y) % 2 === 0, T = light ? L : D; x.save(); x.beginPath(); x.rect(X(f - 4), X(y - 4), k + 0.5, k + 0.5); x.clip(); x.translate(X(f - 3.5), X(y - 3.5)); x.rotate(Math.floor(r() * 4) * Math.PI / 2); x.drawImage(T, r() * 700, r() * 700, 300, 300, -k / 2 - 1, -k / 2 - 1, k + 2, k + 2); x.restore();
    const g = (r() - 0.5) * 0.12; x.fillStyle = g > 0 ? `rgba(255,246,225,${g})` : `rgba(40,15,8,${-g})`; x.fillRect(X(f - 4), X(y - 4), k + 0.5, k + 0.5);
  }
  x.strokeStyle = 'rgba(60,34,18,.62)'; x.lineWidth = k * 0.016; x.beginPath(); for (let i = 0; i <= 8; i++) { x.moveTo(X(i - 4), X(-4)); x.lineTo(X(i - 4), X(4)); x.moveTo(X(-4), X(i - 4)); x.lineTo(X(4), X(i - 4)); } x.stroke();
  x.strokeStyle = '#b98a35'; x.lineWidth = k * 0.045; x.strokeRect(X(-4.022), X(-4.022), 8.044 * k, 8.044 * k); x.strokeStyle = 'rgba(70,40,15,.7)'; x.lineWidth = k * 0.008; x.strokeRect(X(-4.046), X(-4.046), 8.092 * k, 8.092 * k);
  return c;
}

// ---------- mozaika v konše apsidy: kříž s drahokamy, holubice, čtyři řeky, jeleni a nebe s hvězdami ----------
function apse(x, w, h) { // půlkruh, základna dole
  const R = w / 2, g = x.createRadialGradient(R, h, R * 0.1, R, h, R); g.addColorStop(0, '#f0c453'); g.addColorStop(0.6, '#d9a336'); g.addColorStop(1, '#a87420'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  // nebe nahoře s hvězdami a obláčky
  const sky = x.createLinearGradient(0, 0, 0, h * 0.5); sky.addColorStop(0, '#152a63'); sky.addColorStop(1, '#2f55a5'); x.fillStyle = sky; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h * 0.5); x.quadraticCurveTo(R, h * 0.2, 0, h * 0.5); x.fill();
  const r = rng(9); for (let i = 0; i < 70; i++) { const a = r() * w, b = r() * h * 0.36; star(x, a, b, w * 0.0045 + r() * w * 0.003, '#f6d880'); }
  for (let i = 0; i < 15; i++) { const u = i / 14, a = u * w, b = h * (0.5 - 0.3 * (1 - (2 * u - 1) ** 2)) + (r() - 0.5) * h * 0.03; cloud(x, a, b, w * 0.045, ['#e9d7c0', '#d2694a', '#8fb0d8'][i % 3]); }
  // kříž
  const cx = R, top = h * 0.24, bot = h * 0.86, t = w * 0.024, arm = w * 0.105, ay = h * 0.42;
  x.fillStyle = 'rgba(255,240,180,.35)'; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; x.beginPath(); x.moveTo(cx, ay); x.arc(cx, ay, h * 0.36, a, a + 0.09); x.fill(); }
  const bar = (X, Y, W, H, c) => { x.fillStyle = c; x.fillRect(X, Y, W, H); };
  bar(cx - t, top, 2 * t, bot - top, '#7a1f1c'); bar(cx - arm, ay - t, 2 * arm, 2 * t, '#7a1f1c'); bar(cx - t * 0.72, top + t * 0.3, t * 1.44, bot - top - t * 0.5, '#e9bb4d'); bar(cx - arm + t * 0.3, ay - t * 0.72, 2 * arm - t * 0.6, t * 1.44, '#e9bb4d');
  const gem = (a, b, i) => { disc(x, a, b, t * 0.46, '#fff3cf'); disc(x, a, b, t * 0.36, [C.red, '#1c5fa8', '#1f7a4e'][i % 3]); disc(x, a - t * 0.1, b - t * 0.1, t * 0.1, '#ffffff'); }; for (let i = 0; i < 11; i++) gem(cx, top + t + (bot - top - 2 * t) * i / 10, i); for (let i = 0; i < 7; i++) if (i !== 3) gem(cx - arm + t + (2 * arm - 2 * t) * i / 6, ay, i);
  disc(x, cx, ay, t * 1.7, '#7a1f1c'); disc(x, cx, ay, t * 1.45, '#f3d27a'); disc(x, cx, ay, t * 0.9, '#1c3f8c'); star(x, cx, ay, t * 0.75, '#fff3cf');
  // holubice s paprskem
  x.fillStyle = 'rgba(255,246,210,.55)'; x.beginPath(); x.moveTo(cx, h * 0.15); x.lineTo(cx - t * 1.6, top); x.lineTo(cx + t * 1.6, top); x.fill(); dove(x, cx, h * 0.12, w * 0.032, '#fbf6ea');
  // hora se čtyřmi řekami a louka
  x.fillStyle = '#3f7a48'; x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * 0.9); x.quadraticCurveTo(R * 0.6, h * 0.86, cx - w * 0.07, h * 0.86); x.quadraticCurveTo(cx, h * 0.76, cx + w * 0.07, h * 0.86); x.quadraticCurveTo(R * 1.4, h * 0.86, w, h * 0.9); x.lineTo(w, h); x.fill();
  for (const s of [-1.7, -0.6, 0.6, 1.7]) for (const [c, W] of [['#1d4b93', 0.014], ['#8fc3e6', 0.006]]) { x.strokeStyle = c; x.lineWidth = w * W; x.beginPath(); x.moveTo(cx + s * w * 0.012, h * 0.83); x.quadraticCurveTo(cx + s * w * 0.045, h * 0.91, cx + s * w * 0.1, h); x.stroke(); }
  for (const s of [-1, 1]) { stag(x, cx + s * w * 0.155, h * 0.885, w * 0.05, s); saint(x, cx + s * w * 0.235, h * 0.92, h * 0.4, s > 0 ? '#8d2f2a' : '#2f4a94', '#e9dcc0', s > 0 ? 'mec' : 'klic'); saint(x, cx + s * w * 0.33, h * 0.94, h * 0.36, s > 0 ? '#2c5b47' : '#74212f', '#d9c79a', 'kniha'); palm(x, cx + s * w * 0.415, h * 0.95, h * 0.33); }
  for (let i = 0; i < 90; i++) { const a = r() * w, b = h * (0.9 + r() * 0.1); disc(x, a, b, w * 0.002 + r() * w * 0.002, ['#e34f33', '#f3d27a', '#ffffff'][i % 3]); }
}
function star(x, a, b, r, c) { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, q = i % 2 ? r * 0.4 : r; x.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); } x.fill(); }
function cloud(x, a, b, r, c) { x.fillStyle = c; for (const [u, v, q] of [[-0.8, 0.1, 0.45], [-0.2, -0.12, 0.55], [0.45, 0.02, 0.5], [0.95, 0.16, 0.32]]) { x.beginPath(); x.ellipse(a + u * r, b + v * r, q * r, q * r * 0.55, 0, 0, TAU); x.fill(); } }
export function dove(x, a, b, r, c) { x.save(); x.translate(a, b); x.scale(r, r); x.fillStyle = c; x.beginPath(); x.moveTo(0, 1); x.bezierCurveTo(-0.35, 0.5, -0.3, -0.1, 0, -0.55); x.bezierCurveTo(0.3, -0.1, 0.35, 0.5, 0, 1); x.fill(); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 0.1, 0.05); x.bezierCurveTo(s * 0.8, -0.8, s * 1.7, -0.7, s * 2.1, -0.35); x.bezierCurveTo(s * 1.5, -0.2, s * 0.9, 0.35, s * 0.15, 0.45); x.fill(); } x.beginPath(); x.moveTo(-0.3, -1); x.lineTo(0, -0.35); x.lineTo(0.3, -1); x.fill(); disc(x, 0, 0.95, 0.2, c); x.restore(); }
function stag(x, a, b, r, s) { x.save(); x.translate(a, b); x.scale(-s * r, r); x.fillStyle = '#8a4a22'; x.strokeStyle = '#8a4a22'; x.beginPath(); x.ellipse(0, 0, 0.75, 0.33, 0, 0, TAU); x.fill(); x.lineWidth = 0.14; for (const u of [-0.55, -0.4, 0.4, 0.55]) { x.beginPath(); x.moveTo(u, 0.1); x.lineTo(u * 1.08, 0.95); x.stroke(); } x.lineWidth = 0.26; x.beginPath(); x.moveTo(0.6, -0.1); x.quadraticCurveTo(1, 0.1, 1.15, 0.5); x.stroke(); x.beginPath(); x.ellipse(1.25, 0.6, 0.28, 0.14, 0.7, 0, TAU); x.fill(); x.lineWidth = 0.07; for (const q of [-0.2, 0.15]) { x.beginPath(); x.moveTo(1.05, 0.35); x.quadraticCurveTo(0.95 + q, -0.3, 1.3 + q, -0.75); x.moveTo(1.02 + q * 0.5, -0.05); x.lineTo(1.4 + q, -0.2); x.stroke(); } x.restore(); }
function palm(x, a, b, h) { x.strokeStyle = '#7a4a22'; x.lineWidth = h * 0.06; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b - h * 0.7); x.stroke(); x.strokeStyle = '#2f6a3c'; x.lineWidth = h * 0.05; for (let i = 0; i < 9; i++) { const t = Math.PI * (i / 8), c = Math.cos(t), s = Math.sin(t); x.beginPath(); x.moveTo(a, b - h * 0.7); x.quadraticCurveTo(a + c * h * 0.2, b - h * (0.78 + 0.2 * s), a + c * h * 0.34, b - h * (0.6 + 0.35 * s)); x.stroke(); } }
function saint(x, a, b, h, mantle, tunic, what) { // stojící světec s nimbem, řasy naznačené čarami
  const w = h * 0.17; x.save(); x.translate(a, b); disc(x, 0, -h * 0.89, h * 0.115, '#8a1f1c'); disc(x, 0, -h * 0.89, h * 0.1, '#f6d880');
  x.fillStyle = tunic; x.beginPath(); x.moveTo(-w * 0.8, 0); x.lineTo(w * 0.8, 0); x.lineTo(w * 0.62, -h * 0.72); x.quadraticCurveTo(0, -h * 0.84, -w * 0.62, -h * 0.72); x.fill();
  x.fillStyle = mantle; x.beginPath(); x.moveTo(-w * 0.95, -h * 0.03); x.lineTo(-w * 0.7, -h * 0.7); x.quadraticCurveTo(-w * 0.2, -h * 0.82, w * 0.2, -h * 0.74); x.quadraticCurveTo(-w * 0.1, -h * 0.4, w * 0.75, -h * 0.2); x.lineTo(w * 0.7, -h * 0.1); x.quadraticCurveTo(-w * 0.2, -h * 0.2, -w * 0.3, -h * 0.02); x.fill();
  x.strokeStyle = 'rgba(40,20,20,.5)'; x.lineWidth = h * 0.008; for (const u of [-0.55, -0.2, 0.15, 0.5]) { x.beginPath(); x.moveTo(u * w, -h * 0.04); x.quadraticCurveTo(u * w * 0.6, -h * 0.35, u * w * 0.9, -h * 0.66); x.stroke(); }
  x.fillStyle = '#6b4526'; x.beginPath(); x.ellipse(0, -h * 0.9, h * 0.058, h * 0.066, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(0, -h * 0.83, h * 0.036, h * 0.034, 0, 0, TAU); x.fill(); x.fillStyle = '#f0c89c'; x.beginPath(); x.ellipse(0, -h * 0.885, h * 0.045, h * 0.056, 0, 0, TAU); x.fill(); x.fillStyle = '#3a2216'; for (const s of [-1, 1]) disc(x, s * h * 0.018, -h * 0.892, h * 0.008, '#3a2216');
  x.fillStyle = '#e6b98c'; disc(x, w * 0.25, -h * 0.52, h * 0.028, '#e6b98c'); x.strokeStyle = '#d9a93c'; x.fillStyle = what === 'kniha' ? '#7a1f1c' : '#f6e7c4'; x.lineWidth = h * 0.018;
  if (what === 'mec') { x.beginPath(); x.moveTo(w * 0.35, -h * 0.7); x.lineTo(w * 0.35, -h * 0.28); x.moveTo(w * 0.05, -h * 0.58); x.lineTo(w * 0.65, -h * 0.58); x.stroke(); } else if (what === 'klic') { x.beginPath(); x.arc(w * 0.35, -h * 0.62, h * 0.03, 0, TAU); x.moveTo(w * 0.35, -h * 0.59); x.lineTo(w * 0.35, -h * 0.42); x.lineTo(w * 0.62, -h * 0.42); x.stroke(); } else { x.fillRect(w * 0.05, -h * 0.6, w * 0.6, h * 0.12); x.strokeRect(w * 0.05, -h * 0.6, w * 0.6, h * 0.12); }
  x.restore();
}

// Mozaiky vedle oblouku: tři světci na zlatě pod hvězdným pásem, vlevo bílá strana, vpravo černá
function procession(x, w, h, s) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b67f22'); g.addColorStop(0.5, '#e2ae40'); g.addColorStop(1, '#c08a28'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#1b336f'; x.fillRect(0, 0, w, h * 0.13); for (let i = 0; i < 11; i++) star(x, w * (i + 0.5) / 11, h * 0.065, h * 0.03, '#f6d880'); x.fillStyle = '#3f7a48'; x.fillRect(0, h * 0.88, w, h * 0.12);
  const r = rng(5 + s); for (let i = 0; i < 60; i++) disc(x, r() * w, h * (0.89 + r() * 0.1), w * 0.004, ['#e34f33', '#f3d27a', '#ffffff'][i % 3]); const L = s ? [['#2a2024', '#8d2f2a', 'mec'], ['#74212f', '#d9c79a', 'kniha'], ['#1c2c52', '#cfc3a8', 'klic']] : [['#efe7d6', '#d9a93c', 'klic'], ['#2f4a94', '#efe7d6', 'kniha'], ['#2c5b47', '#e9dcc0', 'mec']];
  L.forEach(([m, t, what], i) => { const cx = w * (s ? 0.2 + i * 0.27 : 0.26 + i * 0.27); saint(x, cx, h * 0.93, h * 0.72, m, t, what); }); palm(x, w * (s ? 0.93 : 0.07), h * 0.93, h * 0.62); x.strokeStyle = '#7a1f1c'; x.lineWidth = h * 0.02; x.strokeRect(h * 0.01, h * 0.01, w - h * 0.02, h - h * 0.02);
}

// ---------- sedm desek oltáře: nesplněný den je jen rudá podkresba, splněný je vymalovaný ----------
const DAY = [ // kreslí se do čtverce −1..1; P = barvy (null = jen obrys)
  (x, f, l) => { f('#d9a93c', () => { x.moveTo(-0.55, -0.55); x.bezierCurveTo(-0.55, 0.1, -0.25, 0.25, -0.1, 0.3); x.lineTo(-0.1, 0.62); x.lineTo(-0.42, 0.8); x.lineTo(0.42, 0.8); x.lineTo(0.1, 0.62); x.lineTo(0.1, 0.3); x.bezierCurveTo(0.25, 0.25, 0.55, 0.1, 0.55, -0.55); x.closePath(); }); f('#a3201a', () => x.ellipse(0, -0.55, 0.55, 0.13, 0, 0, TAU)); for (const [a, b, r] of [[0, -0.95, 0.12], [-0.3, -0.85, 0.07], [0.32, -0.88, 0.08]]) f('#a3201a', () => { x.moveTo(a, b - r * 1.8); x.bezierCurveTo(a + r * 0.3, b - r, a + r, b - r * 0.3, a + r, b + r * 0.2); x.arc(a, b + r * 0.2, r, 0, Math.PI); x.bezierCurveTo(a - r, b - r * 0.3, a - r * 0.3, b - r, a, b - r * 1.8); }); l(() => { x.moveTo(-0.12, 0.42); x.lineTo(0.12, 0.42); }); },
  (x, f) => { const fl = (s, c) => f(c, () => { x.moveTo(0, -0.95 * s + 0.1); x.bezierCurveTo(0.15 * s, -0.5 * s, 0.7 * s, -0.2 * s + 0.1, 0.55 * s, 0.35); x.bezierCurveTo(0.5 * s, 0.65, 0.2, 0.62, 0, 0.62); x.bezierCurveTo(-0.2, 0.62, -0.5 * s, 0.65, -0.55 * s, 0.35); x.bezierCurveTo(-0.6 * s, 0, -0.25 * s, -0.05, -0.3 * s, -0.45 * s); x.bezierCurveTo(-0.1 * s, -0.3 * s, -0.05 * s, -0.6 * s, 0, -0.95 * s + 0.1); }); fl(1, '#c8371c'); fl(0.68, '#ee8a26'); fl(0.38, '#fbdc78'); for (const a of [0.24, -0.24]) f('#6b4224', () => { const c = Math.cos(a), s = Math.sin(a); for (const [u, v, i] of [[-0.75, -0.08, 0], [0.75, -0.08, 1], [0.75, 0.08, 1], [-0.75, 0.08, 1]]) x[i ? 'lineTo' : 'moveTo'](u * c - v * s, 0.72 + u * s + v * c); x.closePath(); }); },
  (x, f, l) => { f('#efe7d6', () => { x.moveTo(-0.5, 0.35); x.lineTo(-0.5, -0.45); x.bezierCurveTo(-0.45, -0.95, 0.45, -0.95, 0.5, -0.45); x.lineTo(0.5, 0.35); x.closePath(); }); f('#74212f', () => { x.moveTo(-0.32, 0.2); x.lineTo(-0.32, -0.4); x.bezierCurveTo(-0.28, -0.72, 0.28, -0.72, 0.32, -0.4); x.lineTo(0.32, 0.2); x.closePath(); }); f('#d9a93c', () => x.arc(0, -0.38, 0.15, 0, TAU)); for (const s of [-1, 1]) f('#c9bfae', () => x.rect(s > 0 ? 0.5 : -0.72, -0.08, 0.22, 0.75)); f('#9a3b28', () => x.rect(-0.5, 0.2, 1, 0.18)); f('#efe7d6', () => x.rect(-0.5, 0.38, 1, 0.3)); f('#c9bfae', () => x.rect(-0.85, 0.68, 1.7, 0.18)); l(() => { x.moveTo(-0.4, 0.53); x.lineTo(0.4, 0.53); }); },
  (x, f, l) => { f('#5b7f4c', () => { x.moveTo(-0.95, 0.85); x.quadraticCurveTo(-0.2, 0.35, 0.95, 0.5); x.lineTo(0.95, 0.85); x.closePath(); }); f('#e2c58a', () => { x.moveTo(-0.3, 0.85); x.quadraticCurveTo(0.2, 0.6, 0.55, 0.45); x.lineTo(0.7, 0.47); x.quadraticCurveTo(0.45, 0.65, 0.25, 0.85); x.closePath(); }); f('#8a5a2a', () => { x.moveTo(0.3, -0.9); x.lineTo(0.4, -0.9); x.lineTo(0.16, 0.75); x.lineTo(0.06, 0.74); x.closePath(); }); f('#c98a3a', () => x.arc(0.42, -0.5, 0.12, 0, TAU)); f('#d9a93c', () => x.arc(0.4, -0.28, 0.17, 0, TAU)); f('#f4e9cf', () => { x.moveTo(-0.35, 0.3); x.bezierCurveTo(-0.95, 0.05, -0.85, -0.6, -0.35, -0.62); x.bezierCurveTo(0.12, -0.6, 0.2, 0.05, -0.35, 0.3); }); l(() => { for (const u of [-0.72, -0.54, -0.35, -0.16, 0]) { x.moveTo(-0.35, 0.26); x.lineTo(u, -0.5 + Math.abs(u + 0.35) * 0.45); } }); },
  (x, f, l) => { f('#c9ccd0', () => { x.moveTo(-0.08, 0.35); x.lineTo(-0.08, -0.78); x.lineTo(0, -0.97); x.lineTo(0.08, -0.78); x.lineTo(0.08, 0.35); x.closePath(); }); f('#d9a93c', () => x.rect(-0.36, 0.33, 0.72, 0.1)); f('#5a2a1a', () => x.rect(-0.06, 0.43, 0.12, 0.3)); f('#d9a93c', () => x.arc(0, 0.8, 0.1, 0, TAU)); for (const s of [-1, 1]) { f('#3b4048', () => { x.arc(s * 0.55, -0.1, 0.24, 0, TAU); x.moveTo(s * 0.55 + 0.13, -0.1); x.arc(s * 0.55, -0.1, 0.13, 0, TAU, true); }); l(() => { x.moveTo(s * 0.32, -0.02); x.quadraticCurveTo(s * 0.2, 0.18, s * 0.08, 0.1); }); } },
  (x, f) => { f('#efe7d6', () => { x.moveTo(-0.62, -0.72); x.quadraticCurveTo(0, -0.86, 0.62, -0.72); x.lineTo(0.62, 0); x.bezierCurveTo(0.6, 0.45, 0.25, 0.75, 0, 0.9); x.bezierCurveTo(-0.25, 0.75, -0.6, 0.45, -0.62, 0); x.closePath(); }); f('#a3201a', () => { x.rect(-0.13, -0.79, 0.26, 1.6); }); f('#a3201a', () => x.rect(-0.62, -0.28, 1.24, 0.26)); f('#d9a93c', () => x.arc(0, -0.15, 0.1, 0, TAU)); },
  (x, f, l) => { f('#f3b52f', () => x.arc(0, 0.28, 0.42, Math.PI, 0)); l(() => { for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 + i / 8); x.moveTo(Math.cos(a) * 0.52, 0.26 + Math.sin(a) * 0.52); x.lineTo(Math.cos(a) * 0.86, 0.26 + Math.sin(a) * 0.86); } }); f('#2f5c8e', () => { x.moveTo(-0.9, 0.28); x.lineTo(0.9, 0.28); x.lineTo(0.9, 0.85); x.lineTo(-0.9, 0.85); x.closePath(); }); l(() => { for (const [a, b] of [[-0.6, 0.42], [-0.1, 0.55], [0.2, 0.4], [-0.45, 0.7], [0.35, 0.68]]) { x.moveTo(a, b); x.quadraticCurveTo(a + 0.1, b - 0.06, a + 0.2, b); x.quadraticCurveTo(a + 0.3, b + 0.06, a + 0.4, b); } }); },
];
function panelDay(x, w, h, i, done) {
  const r = rng(40 + i); x.fillStyle = done ? '#c9962f' : '#dccbab'; x.fillRect(0, 0, w, h); mottle(x, w, h, done ? 0.5 : 0.8, 60 + i);
  if (done) { x.strokeStyle = 'rgba(120,78,20,.5)'; x.lineWidth = 1; for (let a = -h; a < w; a += w * 0.09) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a + h, h); x.moveTo(a + h, 0); x.lineTo(a, h); x.stroke(); } for (let a = 0; a < 60; a++) disc(x, r() * w, r() * h, 1.2, 'rgba(255,240,190,.5)'); const g = x.createRadialGradient(w / 2, h * 0.46, 2, w / 2, h * 0.46, w * 0.6); g.addColorStop(0, 'rgba(255,238,180,.95)'); g.addColorStop(1, 'rgba(255,238,180,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  const s = w * 0.4; x.save(); x.translate(w / 2, h * 0.5); x.scale(s, s); x.lineJoin = x.lineCap = 'round';
  const red = '#a5432a', wob = () => { x.translate((r() - 0.5) * 0.02, (r() - 0.5) * 0.02); };
  const f = (c, p) => { x.beginPath(); p(); if (done) { x.fillStyle = c; x.fill(); x.strokeStyle = '#3a1c10'; x.lineWidth = 0.035; x.stroke(); } else { x.strokeStyle = red; x.lineWidth = 0.04; x.globalAlpha = 0.9; x.stroke(); x.save(); wob(); x.globalAlpha = 0.4; x.lineWidth = 0.025; x.beginPath(); p(); x.stroke(); x.restore(); x.globalAlpha = 1; } };
  const l = (p) => { x.beginPath(); p(); x.strokeStyle = done ? '#5a2a14' : red; x.lineWidth = done ? 0.03 : 0.032; x.stroke(); }; DAY[i](x, f, l); x.restore();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${w * 0.15}px ${TITLE}`; x.fillStyle = done ? '#5a1f14' : red; x.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][i], w / 2, h * 0.91);
  if (!done) { x.strokeStyle = 'rgba(165,67,42,.35)'; x.lineWidth = 1.2; for (const v of [0.12, 0.5, 0.83]) { x.beginPath(); x.moveTo(0, h * v); x.lineTo(w, h * v); x.stroke(); } x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h * 0.84); x.stroke(); }
}

// ---------- pergameny ----------
function vellum(x, w, h, seed, base = '#ecdcb6') { x.fillStyle = base; x.fillRect(0, 0, w, h); mottle(x, w, h, 0.8, seed); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(120,80,35,.35)'); g.addColorStop(0.08, 'rgba(120,80,35,0)'); g.addColorStop(0.92, 'rgba(120,80,35,0)'); g.addColorStop(1, 'rgba(120,80,35,.35)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
function lines(x, X, Y, W, n, dy, seed, ink = 'rgba(66,38,20,.82)', big = 1) { // řádky písma naznačené krátkými tahy
  const r = rng(seed); x.fillStyle = ink; for (let i = 0; i < n; i++) { let u = X; const e = X + W * (i === n - 1 ? 0.55 : 0.94 + r() * 0.06); while (u < e) { const l = dy * (0.5 + r() * 1.7); let v = u; while (v < Math.min(u + l, e)) { const t = dy * (0.1 + r() * 0.05); x.fillRect(v, Y + i * dy, t, dy * 0.42 * big); if (r() < 0.25) x.fillRect(v, Y + i * dy - dy * 0.17, t, dy * 0.3); if (r() < 0.55) x.fillRect(v, Y + i * dy + (r() < 0.5 ? 0 : dy * 0.36), dy * 0.24, dy * 0.07); v += dy * 0.23; } u += l + dy * 0.28; } }
}
function initial(x, a, b, s, ch, col = '#a3201a') { x.fillStyle = C.blue; x.fillRect(a, b, s, s); x.strokeStyle = C.gold; x.lineWidth = s * 0.06; x.strokeRect(a + s * 0.03, b + s * 0.03, s * 0.94, s * 0.94); x.strokeStyle = 'rgba(240,215,140,.8)'; x.lineWidth = s * 0.02; for (const [u, v, q] of [[0.25, 0.3, 0.16], [0.76, 0.7, 0.17], [0.76, 0.28, 0.12], [0.24, 0.72, 0.13]]) { x.beginPath(); for (let i = 0; i < 30; i++) { const t = i * 0.42; x.lineTo(a + s * (u + Math.cos(t) * q * i / 30), b + s * (v + Math.sin(t) * q * i / 30)); } x.stroke(); } x.fillStyle = '#f7e6b4'; x.font = `900 ${s * 0.82}px ${TITLE}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, a + s / 2, b + s * 0.54); }
// Svitek přes okraj ambonu je opravdový začátek Kodexu: tatáž iniciála, úponek na okraji, nadpisy, text pravidel i tabulka figurek (js/rules.js)
const UNROLLED = 3.66; // kolikrát je rozvinutý svitek delší než široký
function kodex(x, w, h, K) {
  vellum(x, w, h, 5, '#efdfb9'); x.save(); x.scale(1, h / (w * UNROLLED)); const H = w * UNROLLED, L = w * 0.125, R = w * 0.945, red = '#a3201a', ink = '#2e1d10', end = H * 0.982; let y = H * 0.193;
  if (K.vine) { const a = w * 0.075, b = a * K.vine.height / K.vine.width; for (let v = 0; v < H; v += b) x.drawImage(K.vine, w * 0.022, v, a, b); }
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = red; x.font = `700 ${w * 0.078}px ${TITLE}`; const t = 'KODEX SCHIZMATU', k = Math.min(1, (R - L) / x.measureText(t).width); x.save(); x.translate(L, H * 0.152); x.scale(k, 1); x.fillText(t, 0, 0); x.restore(); x.strokeStyle = 'rgba(110,60,20,.6)'; x.lineWidth = w * 0.004; for (const e of [0, w * 0.011]) { x.beginPath(); x.moveTo(w * 0.03, H * 0.164 + e); x.lineTo(w * 0.97, H * 0.164 + e); x.stroke(); }
  const FACE = { t: (s) => `400 ${s}px ${TEXT}`, b: (s) => `700 ${s}px ${TEXT}`, i: (s) => `italic 400 ${s}px ${TEXT}`, r: (s) => `700 ${s * 0.92}px ${TITLE}`, h: (s) => `700 ${s}px ${TITLE}` };
  const words = (el, f) => { const o = []; let gap = false; const walk = (n, f) => { if (n.nodeType === 3) { for (const [, a, b, c] of n.data.matchAll(/(\s*)(\S+)(\s*)/g)) { o.push({ s: f === 'r' ? b.toUpperCase() : b, f, gap: gap || !!a }); gap = !!c; } if (/^\s+$/.test(n.data)) gap = true; } else if (n.nodeType === 1 && !/^svg$/i.test(n.tagName) && !n.classList.contains('skryte')) for (const m of n.childNodes) walk(m, n.classList.contains('prvni') ? 'r' : n.tagName === 'B' ? 'b' : f); }; walk(el, f); return o; };
  // vysází slova do řádků; left(y) = kde na téhle výšce začíná řádek
  const flow = (W, size, lead, color, left = () => L) => { let u = left(y), first = true; for (const q of W) { x.font = FACE[q.f](size); const a = x.measureText(q.s).width, sp = q.gap && !first ? size * 0.24 : 0; if (u + sp + a > R && !first && q.gap) { y += lead; u = left(y); if (y > end) return; } else u += sp; x.fillStyle = q.f === 'r' || q.f === 'h' ? red : color; x.fillText(q.s, u, y); u += a; first = false; } y += lead; };
  const S = w * 0.044, lead = S * 1.24;
  for (const el of new DOMParser().parseFromString(RULES_HTML, 'text/html').body.children) { if (y > end) break;
    if (el.classList.contains('uvod')) { const a = w * 0.34, from = y; if (K.initial) x.drawImage(K.initial, L - a * 12 / 124, y - a * 22 / 124, a * 200 / 124, a * 200 / 124); y += S * 1.15; flow(words(el, 'i'), S * 1.08, lead * 1.06, '#5e4527', (v) => (v < from + a + S * 1.35 ? L + a + w * 0.045 : L)); y = Math.max(y, from + a + S * 1.7); }
    else if (el.tagName === 'H3') { y += S * 0.8; flow([{ s: '✠', f: 'h' }, ...words(el, 'h').map((q) => ({ ...q, gap: true, s: q.s.toUpperCase() }))], S * 1.02, lead, red); y += S * 0.3; }
    else if (el.tagName === 'UL') for (const li of el.children) { if (y > end) break; x.fillStyle = ink; x.beginPath(); x.arc(L + S * 0.35, y - S * 0.28, S * 0.13, 0, TAU); x.fill(); flow(words(li, 't'), S, lead, ink, () => L + S * 0.95); y += S * 0.15; }
    else if (el.tagName === 'TABLE') { const c = w * 0.082; [...el.rows].slice(1).forEach((r, i) => { if (y > end) return; if (K.men) for (const s of [0, 1]) x.drawImage(K.men, i * 100, s * 100, 100, 100, L + s * c * 0.95, y - c * 0.72, c, c); x.fillStyle = ink; x.font = FACE.b(S); x.fillText(r.cells[1].textContent, L + c * 2.2, y); x.font = FACE.t(S); x.fillText(r.cells[2].textContent, R - w * 0.15, y); x.fillStyle = 'rgba(110,70,25,.3)'; x.fillRect(L, y + c * 0.33, R - L, w * 0.003); y += c * 1.08; }); y += S * 0.3; }
    else { flow(words(el, 't'), S, lead, ink); y += S * 0.4; } }
  x.restore();
}
function book(x, w, h) { // rozevřená kronika
  for (const s of [0, 1]) { x.save(); x.translate(s * w / 2, 0); x.beginPath(); x.rect(0, 0, w / 2, h); x.clip(); vellum(x, w / 2, h, 21 + s); const g = x.createLinearGradient(s ? 0 : w / 2, 0, s ? w * 0.12 : w * 0.38, 0); g.addColorStop(0, 'rgba(70,40,15,.6)'); g.addColorStop(1, 'rgba(70,40,15,0)'); x.fillStyle = g; x.fillRect(0, 0, w / 2, h);
    const m = w * 0.05, W = w / 2 - 2 * m; if (!s) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#8e1f24'; x.font = `900 ${h * 0.085}px ${TITLE}`; x.fillText('KRONIKA', w / 4, h * 0.13); initial(x, m, h * 0.22, h * 0.2, 'L'); lines(x, m + h * 0.23, h * 0.23, W - h * 0.23, 4, h * 0.048, 31); lines(x, m, h * 0.46, W, 9, h * 0.048, 32); } else { lines(x, m, h * 0.1, W, 7, h * 0.048, 33); initial(x, m, h * 0.47, h * 0.15, 'A', '#2f4a94'); lines(x, m + h * 0.18, h * 0.48, W - h * 0.18, 3, h * 0.048, 34); lines(x, m, h * 0.65, W, 5, h * 0.048, 35); } x.restore(); }
}
function letter(x, w, h) { vellum(x, w, h, 71, '#f0e3c4'); const m = w * 0.1; initial(x, m, h * 0.07, w * 0.2, 'M'); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#54301a'; x.font = `italic 400 ${w * 0.115}px ${TEXT}`; x.fillText('ilý příteli,', m + w * 0.23, h * 0.155); lines(x, m, h * 0.25, w - 2 * m, 8, h * 0.055, 72, 'rgba(66,38,20,.7)', 0.8); }
function schizma(x, w, h) { // prapor nad stolcem: vlevo bílá, vpravo černá, trhlina uprostřed
  const L = (c, d, p) => { x.save(); x.beginPath(); p(); x.clip(); const g = x.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, i % 2 ? c : d); x.fillStyle = g; x.fillRect(0, 0, w, h); x.restore(); }, crack = [[0.5, 0], [0.47, 0.16], [0.525, 0.33], [0.478, 0.52], [0.53, 0.68], [0.485, 0.84], [0.505, 1]], cut = (o) => crack.map(([u, v]) => [u * w + o, v * h]);
  L('#efe6d2', '#d6cbb2', () => { x.moveTo(0, 0); cut(-w * 0.004).forEach((p) => x.lineTo(...p)); x.lineTo(0, h); }); L('#2b2228', '#1a1418', () => { x.moveTo(w, 0); cut(w * 0.004).forEach((p) => x.lineTo(...p)); x.lineTo(w, h); });
  x.strokeStyle = '#c1121f'; x.lineWidth = h * 0.018; x.beginPath(); cut(0).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.stroke();
  x.strokeStyle = '#c6983c'; x.lineWidth = h * 0.03; x.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.82); x.lineWidth = h * 0.01; x.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.72);
  const t = 'SCHIZMA'; x.font = `900 ${h * 0.5}px ${TITLE}`; x.textBaseline = 'middle'; x.textAlign = 'left'; const sp = h * 0.05, W = [...t].reduce((a, c) => a + x.measureText(c).width + sp, -sp); let u = (w - W) / 2;
  for (const c of t) { const q = x.measureText(c).width; x.save(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillText(c, u + h * 0.012, h * 0.485); for (const s of [0, 1]) { x.save(); x.beginPath(); x.moveTo(s ? w : 0, 0); cut(0).forEach((p) => x.lineTo(...p)); x.lineTo(s ? w : 0, h); x.clip(); x.fillStyle = s ? '#e3b655' : '#5b1a17'; x.fillText(c, u, h * 0.47); x.restore(); } x.restore(); u += q + sp; }
  x.strokeStyle = '#c1121f'; x.lineWidth = h * 0.022; x.beginPath(); cut(0).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.stroke(); // blesk vede přes písmeno I: vlevo je tmavé, vpravo zlaté
  for (let i = 0; i < w / (h * 0.06); i++) { x.fillStyle = i % 2 ? '#c6983c' : '#8f6a25'; x.fillRect(i * h * 0.06, h * 0.93, h * 0.04, h * 0.07); }
}
// Deska nad průchodem: zlaté písmo na tmavém kameni, pod jménem místnosti prostě, k čemu je
const plaque = (x, w, h, t, u) => { x.drawImage(marble(320, 98, '#2c211c', ['#4a3a30', '#5d4a3a'], t.length * 5, 7), 0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; const put = (s, y, font, size, col) => { x.font = font(size); const q = x.measureText(s).width; if (q > w * 0.92) x.font = font(size * w * 0.92 / q); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillText(s, w / 2 + 2, y + 3); x.fillStyle = col; x.fillText(s, w / 2, y); }; put(t, h * 0.36, (s) => `700 ${s}px ${TITLE}`, h * 0.47, '#f0c766'); put(u, h * 0.755, (s) => `400 ${s}px ${TEXT}`, h * 0.335, '#f1e3c4'); };
const engraved = (x, w, h, t, k = 0.62) => { x.drawImage(marble(256, 64, '#ddd3c0', ['#a99c8a', '#c8b48e'], t.length * 7, 6), 0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; let s = h * k; x.font = `700 ${s}px ${TITLE}`; const q = x.measureText(t).width; if (q > w * 0.9) { s *= w * 0.9 / q; x.font = `700 ${s}px ${TITLE}`; } x.fillStyle = 'rgba(255,252,240,.9)'; x.fillText(t, w / 2 + s * 0.03, h * 0.53 + s * 0.04); x.fillStyle = '#5a2c1a'; x.fillText(t, w / 2, h * 0.53); };
function tomb(x, w, h) { // náhrobní deska v podlaze; je tmavší než desky na oltáři, ať od nich neodvádí oči
  x.drawImage(marble(512, 1024, '#a0937f', ['#756c60', '#bdb19c'], 91, 20), 0, 0, w, h); x.strokeStyle = '#43321f'; x.lineWidth = w * 0.012; x.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1); x.strokeRect(w * 0.16, w * 0.16, w * 0.68, h - w * 0.32); x.fillStyle = '#33231a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${w * 0.066}px ${TITLE}`;
  x.fillText('HIC IACET LUDUS', w / 2, w * 0.108); x.save(); x.translate(w / 2, h - w * 0.105); x.rotate(Math.PI); x.fillText('ORATE PRO NOBIS', 0, 0); x.restore();
  x.lineWidth = w * 0.014; x.strokeStyle = '#33231a'; const cx = w / 2; x.beginPath(); x.ellipse(cx, h * 0.3, w * 0.085, w * 0.11, 0, 0, TAU); x.moveTo(cx - w * 0.09, h * 0.275); x.quadraticCurveTo(cx - w * 0.12, h * 0.17, cx, h * 0.13); x.quadraticCurveTo(cx + w * 0.12, h * 0.17, cx + w * 0.09, h * 0.275); x.moveTo(cx - w * 0.1, h * 0.36); x.quadraticCurveTo(cx - w * 0.25, h * 0.4, cx - w * 0.22, h * 0.84); x.lineTo(cx + w * 0.22, h * 0.84); x.quadraticCurveTo(cx + w * 0.25, h * 0.4, cx + w * 0.1, h * 0.36); x.moveTo(cx - w * 0.12, h * 0.52); x.lineTo(cx, h * 0.46); x.lineTo(cx + w * 0.12, h * 0.52); for (const u of [-0.12, -0.04, 0.05, 0.13]) { x.moveTo(cx + u * w, h * 0.6); x.quadraticCurveTo(cx + u * w * 0.8, h * 0.72, cx + u * w * 1.2, h * 0.83); } x.stroke();
}
function shutter(x, w, h, s) { x.fillStyle = '#1f376f'; x.fillRect(0, 0, w, h); mottle(x, w, h, 0.7, 12 + s); const r = rng(6 + s); for (let i = 0; i < 46; i++) star(x, r() * w, r() * h, w * 0.014 + r() * w * 0.016, '#e6bf5c'); x.save(); x.translate(w / 2, h * 0.93); if (s) x.scale(-1, 1); x.translate(-w / 2, 0); saint(x, w / 2, 0, h * 0.72, s ? '#8d2f2a' : '#2c5b47', '#efe6d4', 'kniha'); x.restore(); x.strokeStyle = '#c6983c'; x.lineWidth = w * 0.05; x.strokeRect(w * 0.025, w * 0.025, w * 0.95, h - w * 0.05); }
function frieze(x, w, h) { // beránci ze dvou měst k středu
  x.fillStyle = '#c9962f'; x.fillRect(0, 0, w, h); x.fillStyle = '#3f7a48'; x.fillRect(0, h * 0.8, w, h * 0.2); for (let i = 0; i < 12; i++) { const s = i < 6 ? 1 : -1, a = w * (0.06 + i * 0.08); x.save(); x.translate(a, h * 0.55); x.scale(s * h * 0.25, h * 0.25); x.fillStyle = '#f4ecdc'; for (const [u, v, q] of [[-0.5, 0, 0.45], [0, -0.1, 0.5], [0.45, 0, 0.42]]) disc(x, u, v, q, '#f4ecdc'); x.beginPath(); x.ellipse(1.05, -0.35, 0.34, 0.22, 0.3, 0, TAU); x.fill(); x.fillStyle = '#6b4526'; for (const u of [-0.6, -0.35, 0.35, 0.6]) x.fillRect(u - 0.05, 0.35, 0.1, 0.75); x.restore(); } }

// ---------- obrázky z SVG (stolec, prapory, znaky na svíčkách) ----------
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const svg = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);
export async function pictures(throne) {
  const st = getComputedStyle(document.querySelector('.banners') || document.documentElement), flag = (k) => { const m = st.getPropertyValue(k).match(/url\("(.*)"\)/s); return m ? load(m[1].replace(/\\"/g, '"')) : null; };
  const signs = PLACE.map((n) => load(svg(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="256" viewBox="0 0 32 64">${sign(n, 16, 32, 1.45, '#6e1812')}</svg>`)));
  // Barvy figurek má stránka ve stylech, obrázek si je musí nést s sebou
  const look = '<style>.pc{--pb:#f8f0dd;--pt:#dba93f;--pl:#3a2817;--pd:#7d1f26;overflow:visible}.cerna{--pb:#2f2a31;--pl:#d8c49a;--pd:#a3121f}.pb{fill:var(--pb);stroke:var(--pl);stroke-width:2.4;stroke-linejoin:round}.pt{fill:var(--pt);stroke:var(--pl);stroke-width:1.3;stroke-linejoin:round}.pd{fill:var(--pd)}.ps{fill:none;stroke:var(--pt);stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}.pl{fill:none;stroke:var(--pl);stroke-width:2.6;stroke-linecap:round}.pf{fill:#f07a1a;stroke:var(--pl);stroke-width:1.3}.pf2{fill:#ffd34d}</style>', head = (box, a, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${a}" height="${b}">${look}`;
  const men = head('0 0 700 200', 700, 200) + [...'KQRBNCP'].flatMap((p, i) => [0, 1].map((s) => pieceSVG(p).replace('<svg class="pc"', `<svg class="pc${s ? ' cerna' : ''}" x="${i * 100}" y="${s * 100}" width="100" height="100"`))).join('') + '</svg>', vine = hem(), tall = +vine.match(/viewBox="0 0 26 ([\d.]+)"/)[1];
  const [T, W, B, I, M, V, ...S] = await Promise.all([load(svg(throne.replace('<svg ', '<svg width="960" height="1500" '))), flag('--bw'), flag('--bb'), load(svg(INITIAL.replace(/^<svg[^>]*>/, head('-12 -22 200 200', 480, 480)))), load(svg(men)), load(svg(vine.replace('<svg ', `<svg width="52" height="${2 * tall}" `))), ...signs]); return { throne: T, flagW: W, flagB: B, signs: S, kodex: { initial: I, men: M, vine: V } };
}

// Seznam políček velkého plátna: { n, w, h, draw }
export function pictureList(P) {
  const L = [{ n: 'apsida', w: 1600, h: 800, draw: apse }, { n: 'schizma', w: 1180, h: 330, draw: schizma }, { n: 'svitek', w: 424, h: 1250, draw: (x, w, h) => kodex(x, w, h, P.kodex) }, { n: 'kronika', w: 720, h: 480, draw: book }, { n: 'dopis', w: 340, h: 470, draw: letter }, { n: 'nahrobek', w: 400, h: 800, draw: tomb }, { n: 'moz0', w: 900, h: 730, draw: (x, w, h) => procession(x, w, h, 0) }, { n: 'moz1', w: 900, h: 730, draw: (x, w, h) => procession(x, w, h, 1) }, { n: 'beranci', w: 1180, h: 90, draw: frieze },
    { n: 'pas', w: 1024, h: 64, draw: (x, w, h) => strip(x, 0, 0, w, h, 0) }, { n: 'pole', w: 512, h: 256, draw: (x, w, h) => sectile(x, 0, 0, w, h, 32, [C.red, C.gold, C.blue, C.gold, C.green, C.cream], 8) }, { n: 'kridlo0', w: 230, h: 620, draw: (x, w, h) => shutter(x, w, h, 0) }, { n: 'kridlo1', w: 230, h: 620, draw: (x, w, h) => shutter(x, w, h, 1) }];
  L.push({ n: 'stolec', w: 800, h: 1250, draw: (x, w, h) => { if (P.throne) x.drawImage(P.throne, 0, 0, w, h); } });
  for (const k of ['W', 'B']) L.push({ n: 'prapor' + k, w: 213, h: 800, draw: (x, w, h) => { if (P['flag' + k]) x.drawImage(P['flag' + k], 0, 0, w, h); } });
  ['ANDĚL', 'ARCHANDĚL', 'CHERUBÍN', 'SERAFÍN'].forEach((t, i) => L.push({ n: 'jmeno' + (i + 1), w: 480, h: 110, draw: (x, w, h) => engraved(x, w, h, t) }));
  [['NOVICIÁT', 'nauč se hrát'], ['SKRIPTORIUM', 'hraj s přítelem']].forEach((t, i) => { L.push({ n: 'nad' + (i + 1), w: 640, h: 196, draw: (x, w, h) => plaque(x, w, h, ...t) }); });
  for (let i = 0; i < 7; i++) for (const d of [0, 1]) L.push({ n: `den${i}${d}`, w: i === 3 ? 230 : 200, h: i === 3 ? 560 : 440, draw: (x, w, h) => panelDay(x, w, h, i, !!d) });
  P.signs.forEach((s, i) => L.push({ n: 'znak' + i, w: 96, h: 192, draw: (x, w, h) => { if (s) x.drawImage(s, 0, 0, w, h); } }));
  return L;
}
export function atlas(list, W = 4096, H = 3072) {
  const c = canvas(W, H), x = c.getContext('2d'), uv = {}, asp = {}, px = {}; let X = 6, Y = 6, row = 0;
  for (const it of [...list].sort((a, b) => b.h - a.h)) {
    if (X + it.w + 6 > W) { X = 6; Y += row + 12; row = 0; }
    x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, it.w, it.h); x.clip(); it.draw(x, it.w, it.h); x.restore();
    if (Y + it.h > H) console.warn('Plátno s malbami je plné:', it.n); uv[it.n] = [X / W, 1 - (Y + it.h) / H, (X + it.w) / W, 1 - Y / H]; asp[it.n] = it.h / it.w; px[it.n] = [X, Y, it.w, it.h]; X += it.w + 12; row = Math.max(row, it.h);
  }
  return { canvas: c, uv, asp, px, used: Y + row };
}
// Dlaždicový šum pro shader: R jemný, G skvrny, B flíčky, A výška
export function grain(size = 512) {
  const o = new Uint8Array(size * size * 4), r = rng(7), at = (n) => { const i = new Uint16Array(size), k = new Uint16Array(size), a = new Float64Array(size); for (let x = 0; x < size; x++) { const X = x / size * n, u = X - Math.floor(X); i[x] = Math.floor(X) % n; k[x] = (Math.floor(X) + 1) % n; a[x] = u * u * (3 - 2 * u); } return { i, k, a }; },
    lay = (n) => { const g = Float32Array.from({ length: n * n }, r), { i, k, a } = at(n); return (x, y) => { const J = i[y] * n, K = k[y] * n, A = a[x], B = a[y], p = i[x], q = k[x]; return (g[J + p] * (1 - A) + g[J + q] * A) * (1 - B) + (g[K + p] * (1 - A) + g[K + q] * A) * B; }; };
  const a = lay(8), b = lay(17), c = lay(41), d = lay(97), e = lay(256), h1 = lay(6), h2 = lay(29), h3 = lay(75);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, C = c(x, y), D = d(x, y), E = e(x, y); o[i] = 255 * (D * 0.45 + E * 0.55); o[i + 1] = 255 * (a(x, y) * 0.5 + b(x, y) * 0.3 + C * 0.2); o[i + 2] = 255 * (h1(x, y) * 0.35 + h2(x, y) * 0.4 + h3(x, y) * 0.25); o[i + 3] = 255 * (C * 0.35 + D * 0.4 + E * 0.25); }
  return { data: o, size };
}
