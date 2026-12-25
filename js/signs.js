// Schizma – šest znaků písma. Lem Kodexu je píše jedním tahem pod sebe, na úvodu má každá svíčka jeden z nich.
// K čemu to je, se v aplikaci nikde nepíše.

const f = (v) => +v.toFixed(2), D = [1.5, 4.4]; // D = směr, kterým tah do znaku vstupuje i z něj odchází, takže znaky na sebe navazují

// hladká čára danými body (centripetální Catmull–Rom), na koncích s daným směrem
function curve(P, d0 = D, d1 = D) {
  const n = P.length, L = (a, b) => Math.max(0.03, Math.hypot(a[0] - b[0], a[1] - b[1])) ** 0.5, unit = ([x, y]) => [x / Math.hypot(x, y), y / Math.hypot(x, y)];
  const slope = (i, s) => {
    if (i === 0) return unit(d0).map((v) => v * s);
    if (i === n - 1) return unit(d1).map((v) => v * s);
    const a = L(P[i - 1], P[i]), b = L(P[i], P[i + 1]);
    return [0, 1].map((j) => (P[i][j] - P[i - 1][j]) / a - (P[i + 1][j] - P[i - 1][j]) / (a + b) + (P[i + 1][j] - P[i][j]) / b);
  };
  let d = `M${P[0].map(f).join(' ')}`;
  for (let i = 0; i < n - 1; i++) {
    const s = L(P[i], P[i + 1]), m = slope(i, s), k = slope(i + 1, s), a = P[i], b = P[i + 1];
    d += `C${[a[0] + m[0] * s / 3, a[1] + m[1] * s / 3, b[0] - k[0] * s / 3, b[1] - k[1] * s / 3, b[0], b[1]].map(f).join(' ')}`;
  }
  return d;
}

// Znaky v pořadí, v jakém jdou lemem shora dolů: [výška, tah]. Každý začíná v (0,0) a končí v (0, výška).
const SIGNS = [
  [33, curve([[0, 0], [0.8, 5.5], [-3.4, 11.5], [-3, 19.5], [3, 23], [8, 18], [4.6, 12.4], [-2, 15.5], [-5, 22], [-3, 28.5], [0, 33]])], // smyčka
  [34, curve([[0, 0], [1.3, 8], [0.2, 17], [-1.2, 26], [0, 34]]) + curve([[-4.6, 10.4], [-5.6, 7.4], [-8.4, 9], [-7.4, 15.6], [-3.6, 20.6], [0, 22], [3.8, 20.2], [7.4, 14.4], [8.2, 7.6], [5.4, 5.8], [4.4, 9]], [0, -3], [-0.6, 3])], // lilie
  [38, curve([[0, 0], [1.4, 7.4], [5, 11.8], [8.6, 8.8], [6.6, 4.8], [1.8, 7.4], [-1.8, 13], [0, 19], [1.8, 25], [-1.8, 30.6], [-6.6, 33.2], [-8.6, 29.2], [-5, 26.2], [-1.4, 30.6], [0, 38]])], // dvojsmyčka
  [36, curve([[0, 0], [0, 4.2], [-6, 12], [-6.2, 21], [-0.4, 30.4], [0, 36]]) + curve([[0, 4.2], [5, 11.4], [6.2, 20], [-0.4, 30.4]], [3, 3], [-4, 5]) + 'M-.2 13C1 15.500 1 18.500 -.2 21.500'], // zrno
  [35, curve([[0, 0], [-0.6, 4], [-6.6, 8.4], [-1.4, 11.2], [4.4, 12.2], [-2, 15.2], [-6.8, 18.6], [-1.4, 21.2], [4.4, 22.2], [-1.2, 25.4], [-3, 30], [0, 35]])], // vlnky
  [36, curve([[0, 0], [3.4, 8], [4.2, 17.5], [2, 28], [0, 36]]) + curve([[3.9, 11], [-1.8, 8], [-7.4, 11.8], [-7.8, 19.4], [-3.4, 23], [0.2, 19.6], [-1.6, 15.8], [-4.4, 17.4]], [-4, -4], [-0.6, 3])], // šnek
];
export const COUNT = SIGNS.length;
export const PLACE = [2, 5, 0, 3, 1, 4]; // znaky na svíčkách zleva doprava; žádné prosté pořadí (zleva, zprava, od kraje, od středu) nevychází

// Jdou znaky po sobě tak jako v lemu? Lem se opakuje pořád dokola, takže na začátku nezáleží.
export const inOrder = (seq) => seq.length === COUNT && seq.every((s, i) => s === (seq[0] + i) % COUNT);

// tah seříznutým brkem: několik posunutých tenkých čar dá šikmým směrům jinou tloušťku
const quill = (d, ink, w = 1.8, n = 5) => Array.from({ length: n }, (_, i) => {
  const t = (i / (n - 1) - 0.5) * w;
  return `<path transform="translate(${f(t * 0.74)} ${f(-t * 0.67)})" d="${d}"/>`;
}).join('').replace(/^/, `<g fill="none" stroke="${ink}" stroke-width="${f(w * 0.4)}" stroke-linecap="round" stroke-linejoin="round">`) + '</g>';

// jeden znak se středem v (cx, cy)
export const sign = (i, cx, cy, k, ink) => `<g transform="translate(${cx} ${f(cy - SIGNS[i][0] * k / 2)}) scale(${k})">${quill(SIGNS[i][1], ink)}</g>`;

// Lem: všech šest znaků pod sebou a přes ně tenký úponek s lístky, který má jinou délku vlny
export const TILE = SIGNS.reduce((a, s) => a + s[0], 0);
export function hem(ink = '#7a3a1c', vine = '#a3201a') {
  const n = 14, q = TILE / n, A = 10.2;
  let y = 0, line = 'M13 0', leaves = '', signs = '';
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? -1 : 1, a = i * q, x = f(13 + s * A * 1.32);
    line += `C${x} ${f(a + q * 0.32)} ${x} ${f(a + q * 0.68)} 13 ${f(a + q)}`;
    leaves += `<path transform="translate(${13 + s * A} ${f(a + q / 2)}) rotate(${s * 24}) scale(${s} 1)" d="M0 0C-1.500 -2 -4.200 -2.400 -6 -1C-4.200 .8 -1.800 1.400 0 0Z"/>`;
  }
  const put = ([, d], at) => { signs += `<g transform="translate(13 ${at})">${quill(d, ink)}</g>`; };
  put(SIGNS[COUNT - 1], -SIGNS[COUNT - 1][0]); // tah o vlásek přesahuje okraj dlaždice, proto se sousední znaky kreslí i za ním
  for (const s of SIGNS) { put(s, y); y += s[0]; }
  put(SIGNS[0], y);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 ${TILE}"><path d="${line}" fill="none" stroke="${vine}" stroke-width=".55" opacity=".5"/><g fill="${vine}" opacity=".42">${leaves}</g>${signs}</svg>`;
}
export function trim() { document.documentElement.style.setProperty('--vine', `url("data:image/svg+xml,${encodeURIComponent(hem())}")`); }
