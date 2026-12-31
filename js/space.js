// Schizma – stavebnice místností za dveřmi: rozměry, pomůcky na kreslení, ploché díly postavené do prostoru a jejich promítnutí.
// Každé světlo je součást některého dílu, takže stojí v místnosti a s pohledem hráče se nehýbe.
import { pieceSVG } from './pieces.js?v=78';

// Osa x doprava, y dolů, z k hráči; oko je v (0, 0, F), podlaha v y = FLOOR. MID: jak daleko stojí to hlavní uprostřed.
export const W = 1000, F = 760, FAR = -760, NEAR = 480, L = NEAR - FAR, FLOOR = 430, MID = -170;
export const X = [1, 0, 0], Y = [0, 1, 0], IN = [0, 0, -1], OUT = [0, 0, 1];

export const svg = (w, h, inner, more = '') => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"${more}>${inner}</svg>`;
export const rect = (x, y, w, h, fill, more = '') => `<path d="M${x} ${y}h${w}v${h}h${-w}Z" fill="${fill}"${more}/>`;

// Díl: počátek o, osa šířky ex a osa výšky ey. Díly natočené k hráči se kreslí odzadu dopředu podle hloubky, plášť místnosti pod nimi.
// fine: kolikrát zblízka se na díl dá nejvíc dívat (1 = ve skutečné velikosti). Vzdálené a rozostřené věci stačí připravit v menším rozlišení.
export const plane = (w, h, o, ex, ey, inner, cls = '', style = '', fine = 0, more = '') => {
  const n = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]];
  const m = [...ex, ...ey, ...n, ...o].map((v) => +v.toFixed(5)).join(','), z = ex === X && ey === Y && o[2] > FAR ? `z-index:${Math.round(o[2]) + 1000};` : '';
  return `<div class="r-p ${cls}" data-m="${m}"${more} style="width:${w}px;height:${h}px;${z}${style}">${fine ? `<div class="r-q" data-fine="${fine}" style="width:${w}px;height:${h}px">${inner}</div>` : inner}</div>`;
};
// Promítnutí všech dílů: hráč má oko v místě (x, y, z) a hledí skloněný o úhel tilt a stočený o turn.
// Každý díl dostane rovnou celou matici. Společný 3D prostor v CSS dá stejný obraz, jenže prohlížeč v něm kreslí každý díl
// nejdřív do vlastního mezisnímku v plné velikosti a na velké obrazovce je to několikrát víc práce.
export function projector(root) {
  const parts = [...root.querySelectorAll('.r-p')].map((el) => ({ el, m: el.dataset.m.split(',').map(Number), box: el.querySelector(':scope > .r-q'), q: 1, high: +el.dataset.high })), small = CSS.supports('zoom', '1');
  const num = (v) => Math.round(v * 1e6) / 1e6, tiny = (v) => Math.round(v * 1e10) / 1e10;
  const project = (tilt, turn, [x, y, z]) => {
    const sa = Math.sin(tilt), ca = Math.cos(tilt), sb = Math.sin(turn), cb = Math.cos(turn);
    const col = (a, b, c, k, far = 0) => { const d = cb * c - sb * a, e = sa * b + ca * d; return `${num((cb * a + sb * c) / k)},${num((ca * b - sa * d) / k)},${num(e / k + far)},${tiny(-e / F / k)}`; };
    for (const { el, m, q } of parts) el.style.transform = `matrix3d(${col(m[0], m[1], m[2], q)},${col(m[3], m[4], m[5], q)},${col(m[6], m[7], m[8], 1)},${col(m[9] - x, m[10] - y, m[11] - z, 1, F)})`;
  };
  // Přizpůsobení oknu. s: kolik bodů stránky má jednotka kresby; podle toho se zmenší to, co se nikdy neukáže ve skutečné velikosti.
  // up a aside: jak daleko nahoru a do strany se dá ohlédnout; pruhy klenby se nechají jen tak dlouhé, jak jsou v okně vidět.
  project.fit = (s, up, aside) => {
    const slope = Math.tan(Math.atan(innerHeight / 2 / s / F) + up);
    for (const p of parts) {
      const q = p.box && small ? Math.min(1, Math.ceil(p.box.dataset.fine * s * 20) / 20) : 1;
      if (q !== p.q) { p.q = q; p.box.style.zoom = q; }
      if (!p.high) continue;
      const near = Math.max(0, (p.high - 24) / slope - (W / 2) * Math.sin(aside)) / Math.cos(aside), cut = Math.max(0, Math.round(L - Math.max(90, F - FAR - near))); // blíž u hráče už je pruh nad oknem
      p.el.style.width = `${(L - cut) * q}px`;
      if (p.m[2] < 0) { p.m[11] = NEAR - cut; p.box.style.left = `${-cut}px`; } // levé pruhy začínají u hráče, pravé v rohu
    }
  };
  return project;
}
// prvek otočený k hráči: stojí na podlaze v (x, z)
export const stand = (w, h, x, z, inner, cls = '', lift = 0, style = '', fine = 0) => plane(w, h, [x - w / 2, FLOOR - h - lift, z], X, Y, inner, cls, style, fine);

// figurka ze hry na stěně: střed x, stojí na y, vysoká h
const BOX = { K: [15, 0, 70, 95], Q: [9, 8, 76, 87], R: [15, 7, 70, 88], B: [10, 13, 80, 82], N: [15, 5, 72, 90], C: [15, 14, 70, 81], P: [15, 28, 70, 67] };
export const saint = (t, x, y, h, black = false) => { const b = BOX[t], w = (h * b[2]) / b[3]; return pieceSVG(t).replace('<svg class="pc" viewBox="0 0 100 100"', `<svg class="pc${black ? ' cerna' : ''}" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" viewBox="${b.join(' ')}"`); };

// hýbe se vždy obal kolem kresby: s ním pohne grafická karta sama, kdežto se samotným <svg> by musel v každém snímku procesor
// id: plamen svíčky, kterou může hráč klepnutím sfouknout (js/room.js). Které už sfoukl, se drží, dokud je stránka otevřená; řídí se tím i 3D pohled za dveřmi (js/lateran/behind.js).
export const snuffed = new Set();
export const flame = (cls = '', style = '', id = '') => `<i class="r-fl ${cls}${snuffed.has(id) ? ' zhasla' : ''}"${id ? ` data-s="${id}"` : ''}${style ? ` style="${style}"` : ''}><svg viewBox="0 0 40 60" aria-hidden="true"><path d="M20 2C9 20 4 30 4 40A16 16 0 0 0 36 40C36 31 30 24 27 14C24 19 23 22 21 25C22 17 22 9 20 2Z" fill="#ee7a18"/><path d="M20 20C13 32 11 37 11 43A9 9 0 0 0 29 43C29 37 25 33 23 28C22 32 21 33 20 35C20.500 30 20.500 25 20 20Z" fill="#ffc34a"/><path d="M20 38C17 43 16 45 16 48A4 4 0 0 0 24 48C24 45 22 42 20 38Z" fill="#fff3c4"/></svg></i>`;

// Klenba z rovných pruhů podél celé místnosti. at(i): bod levé půlky, i = 0 u paty a n ve vrcholu; strip(délka, výška, vlevo, i) kreslí pruh
export function vault(at, n, strip, cls, style) {
  const fine = (i) => Math.max(0.6, 1 - 0.08 * i), out = []; // čím výš, tím dál od hráče
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i), [x1, y1] = at(i + 1), h = Math.hypot(x0 - x1, y0 - y1), ey = [(x0 - x1) / h, (y0 - y1) / h, 0];
    const more = [cls + ' r-pruh', style(i), fine(i), ` data-high="${Math.round(-y0)}"`];
    out.push(plane(L, h + 1.5, [x1, y1, NEAR], IN, ey, strip(L, h + 1.5, true, i), ...more), plane(L, h + 1.5, [-x1, y1, FAR], OUT, [-ey[0], ey[1], 0], strip(L, h + 1.5, false, i), ...more));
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
