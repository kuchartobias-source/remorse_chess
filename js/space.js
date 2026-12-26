// Schizma – stavebnice místností za dveřmi: rozměry, pomůcky na kreslení a ploché díly postavené do prostoru (CSS 3D).
// Každé světlo je součást některého dílu, takže stojí v místnosti a s pohledem hráče se nehýbe.
import { pieceSVG } from './pieces.js?v=70';

// Osa x doprava, y dolů, z k hráči; oko je v (0, 0, F), podlaha v y = FLOOR. MID: jak daleko stojí to hlavní uprostřed.
export const W = 1000, F = 760, FAR = -760, NEAR = 480, L = NEAR - FAR, FLOOR = 430, MID = -170;
export const X = [1, 0, 0], Y = [0, 1, 0], IN = [0, 0, -1], OUT = [0, 0, 1];

export const svg = (w, h, inner, more = '') => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"${more}>${inner}</svg>`;
export const rect = (x, y, w, h, fill, more = '') => `<path d="M${x} ${y}h${w}v${h}h${-w}Z" fill="${fill}"${more}/>`;

// díl: počátek o, osa šířky ex a osa výšky ey
export const plane = (w, h, o, ex, ey, inner, cls = '', style = '') => {
  const n = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]];
  const m = [...ex, 0, ...ey, 0, ...n, 0, ...o, 1].map((v) => +v.toFixed(5)).join(',');
  return `<div class="r-p ${cls}" style="width:${w}px;height:${h}px;transform:matrix3d(${m});${style}">${inner}</div>`;
};
// prvek otočený k hráči: stojí na podlaze v (x, z)
export const stand = (w, h, x, z, inner, cls = '', lift = 0, style = '') => plane(w, h, [x - w / 2, FLOOR - h - lift, z], X, Y, inner, cls, style);

// figurka ze hry na stěně: střed x, stojí na y, vysoká h
const BOX = { K: [15, 0, 70, 95], Q: [9, 8, 76, 87], R: [15, 7, 70, 88], B: [10, 13, 80, 82], N: [15, 5, 72, 90], C: [15, 14, 70, 81], P: [15, 28, 70, 67] };
export const saint = (t, x, y, h, black = false) => { const b = BOX[t], w = (h * b[2]) / b[3]; return pieceSVG(t).replace('<svg class="pc" viewBox="0 0 100 100"', `<svg class="pc${black ? ' cerna' : ''}" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" viewBox="${b.join(' ')}"`); };

export const flame = (cls = '', style = '') => `<svg class="r-fl ${cls}"${style ? ` style="${style}"` : ''} viewBox="0 0 40 60" aria-hidden="true"><path d="M20 2C9 20 4 30 4 40A16 16 0 0 0 36 40C36 31 30 24 27 14C24 19 23 22 21 25C22 17 22 9 20 2Z" fill="#ee7a18"/><path d="M20 20C13 32 11 37 11 43A9 9 0 0 0 29 43C29 37 25 33 23 28C22 32 21 33 20 35C20.500 30 20.500 25 20 20Z" fill="#ffc34a"/><path d="M20 38C17 43 16 45 16 48A4 4 0 0 0 24 48C24 45 22 42 20 38Z" fill="#fff3c4"/></svg>`;

// Klenba z rovných pruhů podél celé místnosti. at(i): bod levé půlky, i = 0 u paty a n ve vrcholu; strip(délka, výška, vlevo, i) kreslí pruh
export function vault(at, n, strip, cls, style) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i), [x1, y1] = at(i + 1), h = Math.hypot(x0 - x1, y0 - y1), ey = [(x0 - x1) / h, (y0 - y1) / h, 0];
    out.push(plane(L, h + 1.5, [x1, y1, NEAR], IN, ey, strip(L, h + 1.5, true, i), cls, style(i)), plane(L, h + 1.5, [-x1, y1, FAR], OUT, [-ey[0], ey[1], 0], strip(L, h + 1.5, false, i), cls, style(i)));
  }
  return out.join('');
}

// Světlo ohně na dílu: (x, y) je místo dílu, které je k ohni nejblíž
export const glow = (x, y, cls = 'r-sv') => `<i class="${cls}" style="--cx:${Math.round(x)}px;--cy:${Math.round(y)}px"></i>`;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Předmět z ruky letí po dráze; frames: [[dx, dy, měřítko, kdy], …] od místa, kde ležel v ruce
export async function fly(dlg, art, from, frames, ms, easing = 'ease-in-out', cls = '') {
  const e = document.createElement('div');
  e.className = 'r-leti ' + cls;
  e.innerHTML = art;
  e.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px`;
  dlg.appendChild(e);
  try { await e.animate(frames.map(([x, y, k, offset]) => ({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k})`, offset })), { duration: ms, easing, fill: 'both' }).finished; } catch (x) { /* bez animace je předmět na místě rovnou */ }
  e.remove();
}
