// Schizma – Zásluhy na obrazovce: pečeti (vlastní SVG), oddíl v knize Kronika a oznámení nové zásluhy.
import { pieceSVG } from './pieces.js?v=72';
import * as M from './merits.js?v=72';

// ---------- kresby na pečetích (střed 32,32; g = kresba, d = rytí, s = linka kresby, e = linka rytí) ----------
// figurka se středem x, stojící na y a vysoká h (výřez bez prázdných okrajů), natočená o r stupňů, m = zrcadlově
const BOX = { K: [15, 0, 70, 95], Q: [9, 8, 76, 87], R: [15, 7, 70, 88], B: [10, 13, 80, 82], N: [15, 5, 72, 90], C: [15, 14, 70, 81], P: [15, 28, 70, 67] };
const pc = (t, x, y, h, r = 0, m = false) => {
  const b = BOX[t], w = (h * b[2]) / b[3], f = (v) => +v.toFixed(2);
  const s = pieceSVG(t).replace('<svg class="pc" viewBox="0 0 100 100"', `<svg x="${f(x - w / 2)}" y="${f(y - h)}" width="${f(w)}" height="${f(h)}" viewBox="${b.join(' ')}"`);
  return r || m ? `<g transform="${r ? `rotate(${r} ${x} ${f(y - h / 2)})` : ''}${m ? ` translate(${2 * x} 0) scale(-1 1)` : ''}">${s}</g>` : s;
};
const FIRE = 'M10 1.500C5 7 4 10 4 13A6 6 0 0 0 16 13C16 9.500 13.500 8 13 5C11.500 7 11 8 10 8.500C10.500 6 10.500 3.500 10 1.500Z';
const CORE = 'M10 10C8 12.500 8 14 8 15A2 2 0 0 0 12 15C12 13.500 11 12 10 10Z';
const fire = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="g" d="${FIRE}"/><path class="d" d="${CORE}"/></g>`;
const halo = (x, y, rx = 8, ry = 2.6) => `<ellipse class="s" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const SWORD = '<path class="g" d="M32 9L34.200 12.500V38H29.800V12.500Z"/><path class="e" d="M32 14V36"/><path class="g" d="M24.500 37.500H39.500V41H24.500Z"/><path class="g" d="M30.600 41H33.400V47H30.600Z"/><circle class="g" cx="32" cy="49" r="2.600"/>';
const KEY = '<path class="g" fill-rule="evenodd" d="M32 9A6.500 6.500 0 1 1 31.990 9ZM32 12.500A3 3 0 1 0 32.010 12.500Z"/><path class="g" d="M30.300 21.500H33.700V50H30.300Z"/><path class="g" d="M33.700 40H39.500V43.200H36.800V45H39.500V48.200H33.700Z"/>';
const WING = '<path class="g" d="M30.500 25C27 16 18 13 11.500 15.500C14 17 15 18.500 15.300 20.500C13 20.400 11.800 21.200 11 22.700C13.800 23.200 15.300 24.800 16 27C14 27.200 13 28.200 12.700 29.800C15.500 30 17.500 31.500 18.500 33.500C17 33.900 16.300 34.800 16.200 36C22 35.500 28 39 30.500 46Z"/><path class="e" d="M28 27C24.500 22 20.500 20 16.500 19.500M28.500 31.500C25 27.500 21.500 26 17.500 26M29 36C26 33 23 32 20 32.500"/>';
const DROP = (x, y, k = 1) => `<path class="g" transform="translate(${x} ${y}) scale(${k})" d="M0 0C-2.500 3.600 -3.400 5.200 -3.400 6.800A3.400 3.400 0 0 0 3.400 6.800C3.400 5.200 2.500 3.600 0 0Z"/>`;

const GLYPH = {
  hrich: pc('P', 23, 46, 25, -9) + pc('P', 41, 46, 25, 9, true),
  odpust: pc('B', 32, 50, 29) + halo(32, 16.5, 10),
  zpoved: pc('P', 22, 47, 21) + pc('P', 42, 47, 21, 0, true) + halo(32, 18.5, 17, 3.8),
  stit: '<path class="g" d="M18 15H46V31C46 41 40 46.500 32 50.500C24 46.500 18 41 18 31Z"/><path class="e" d="M21.500 18.500H42.500V31C42.500 38.800 38 43.200 32 46.500C26 43.200 21.500 38.800 21.500 31Z"/><path class="e" d="M25.500 23V31C25.500 34 26.500 36.300 28 38.200"/>',
  flagel: pc('P', 32, 40, 27) + DROP(16, 24) + DROP(48, 24) + DROP(22, 41) + DROP(32, 43.5) + DROP(42, 41),
  santiago: '<path class="g" d="M29 50L27.500 44.500C18.500 41.500 12.500 33 14 24.500C15.500 20 19.500 18.300 23 19C24.500 15.300 29 13.500 32 15.500C35 13.500 39.500 15.300 41 19C44.500 18.300 48.500 20 50 24.500C51.500 33 45.500 41.500 36.500 44.500L35 50Z"/><path class="e" d="M32 44V19M30 43.500C26 37 24 29.500 24 22.500M34 43.500C38 37 40 29.500 40 22.500M28 43.500C22 38.500 18.500 32.500 17.500 26.500M36 43.500C42 38.500 45.500 32.500 46.500 26.500"/>',
  subito: pc('P', 32, 51, 26) + halo(32.5, 19.5, 9, 2.8) + '<path class="s" d="M32.500 13.500V9M23 15.500L20 12M42 15.500L45 12"/>',
  svati: pc('Q', 22.5, 30, 19) + pc('B', 42, 30, 17) + pc('N', 22.5, 51, 19) + pc('C', 41.5, 51, 18),
  inkvizice: pc('Q', 32, 50, 37),
  ohne: fire(7.5, 15.5, 1.5) + fire(26.5, 15.5, 1.5),
  necekala: pc('Q', 32, 48, 34, 78),
  psi: pc('Q', 21.5, 46, 26, 0, true) + pc('Q', 42.5, 46, 26),
  david: pc('Q', 41, 49, 27, 82) + pc('P', 21, 47, 24),
  rim: `<g transform="rotate(-38 32 31)">${KEY}</g><g transform="rotate(38 32 31) translate(64 0) scale(-1 1)">${KEY}</g>`,
  upaleni: pc('R', 32, 52, 34) + fire(22.5, 7, 0.95),
  marnost: fire(12, 8, 2) + '<path class="g" d="M16 41L46 47L45 50.500L15 44.500Z"/><path class="g" d="M48 41L18 47L19 50.500L49 44.500Z"/>',
  templar: pc('C', 32, 43, 31) + fire(11.5, 30, 0.95) + fire(22.500, 34, 0.95) + fire(33.500, 30, 0.95),
  vyprava: pc('C', 32, 50, 36),
  mece: `<g transform="rotate(-40 32 31)">${SWORD}</g><g transform="rotate(40 32 31)">${SWORD}</g>`,
  ctvrta: '<path class="g" d="M31 11.500H33.200V38H31Z"/><path class="g" d="M34.500 15C43 17.500 46.500 27 44 35.500H34.500Z"/><path class="g" d="M29.700 18.500C22.500 21 18.500 28 19.500 35.500H29.700Z"/><path class="g" d="M13.500 38.500H50.500C49 45.500 45 49 39 49H25C19 49 15 45.500 13.500 38.500Z"/><path class="e" d="M39 21V33M35.800 26H42.500M18 43.300H46"/>',
  hned: '<path class="g" d="M17.500 11H20.300V52H17.500Z"/><path class="g" d="M20.300 13H49L43 22.500L49 32H20.300Z"/><path class="d" d="M30 15.500H33.400V20.800H39.500V24.200H33.400V29.500H30V24.200H24V20.800H30Z"/>',
  avignon: pc('K', 32, 50, 39) + '<g transform="rotate(-14 32 37)"><path class="k" d="M12 37H52"/><path class="c" d="M12.500 37a4.300 3.300 0 1 0 8.600 0a4.300 3.300 0 1 0 -8.600 0M19.700 37a4.300 3.300 0 1 0 8.600 0a4.300 3.300 0 1 0 -8.600 0M26.900 37a4.300 3.300 0 1 0 8.600 0a4.300 3.300 0 1 0 -8.600 0M34.100 37a4.300 3.300 0 1 0 8.600 0a4.300 3.300 0 1 0 -8.600 0M41.300 37a4.300 3.300 0 1 0 8.600 0a4.300 3.300 0 1 0 -8.600 0"/></g>',
  bojovnici: '<path class="g" d="M19.500 13H44.500C45 25.500 40.500 32 34 33.300V41.500C38.500 42.500 42 44.800 42.500 49.500H21.500C22 44.800 25.500 42.500 30 41.500V33.300C23.500 32 19 25.500 19.500 13Z"/><path class="e" d="M23 17.500H41M29 37.500H35M26 46.300H38"/>',
  vyhra: '<path class="g" d="M32 10C40.500 15.500 46.500 24 46 34.500H18C17.500 24 23.500 15.500 32 10Z"/><path class="g" d="M18 36.500H46V43H18Z"/><path class="g" d="M20 45H26.500L24.500 53.500H18.500Z"/><path class="g" d="M37.500 45H44L45.500 53.500H39.500Z"/><path class="d" d="M30.400 16.500H33.600V22.300H39V25.500H33.600V33H30.400V25.500H25V22.300H30.400Z"/><path class="e" d="M21 39.700H43"/>',
  marne: pc('B', 21.5, 45, 24) + pc('B', 42.5, 45, 24),
  habemus: '<path class="g" d="M25 52V36H39V52Z"/><path class="g" d="M22.500 32H41.500V36.500H22.500Z"/><path class="g" d="M29 31C23 30 22 24.500 26 22.500C23.500 17.500 29 13.500 32.500 16C35 10.500 43.500 12 43 18C47 20 45.500 25.500 41 25.500C40 29.500 36 31.500 35 31Z"/><path class="e" d="M29.500 26.500C31 28 33.500 27.800 34.500 26M33 20.500C34.500 22 37.500 21.800 38.500 19.800M28.500 41H35.500M28.500 46H35.500"/>',
  kostnice: pc('K', 18.5, 47, 25) + pc('K', 45.5, 47, 25) + pc('K', 32, 51, 34),
  toci: Array.from({ length: 8 }, (_, i) => `<path class="g" transform="rotate(${i * 45} 32 32)" d="M32 19.500L34 25H30Z"/>`).join('') + '<circle class="g" cx="32" cy="32" r="6.500"/><g transform="rotate(-24 32 32)"><ellipse class="s" cx="32" cy="32" rx="20.500" ry="11" stroke-dasharray="2.500 3.600"/><circle class="g" cx="47.500" cy="24.800" r="4.600"/><path class="e" d="M44.500 23.500Q47.500 26 51 24"/></g>',
  vira: pc('K', 42, 52, 28, 84) + pc('K', 23, 49, 35),
  hrstka: pc('P', 17.5, 48, 19) + pc('P', 46.5, 48, 19, 0, true) + pc('K', 32, 51, 36),
  cesty: '<g class="r">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path class="g" transform="rotate(${a} 32 32)" d="M30.600 20.500L29.300 11H34.700L33.400 20.500Z"/>`).join('') + '</g><circle class="s" cx="32" cy="32" r="11.300"/><path class="g" d="M25.500 38V27.500H28V29.500H30.700V27.500H33.300V29.500H36V27.500H38.500V38H34.300V35A2.300 2.300 0 0 0 29.700 35V38Z"/>',
  stoleta: '<path class="g" d="M20.500 11.500H43.500V15.500H41C41 24 36.500 28 34.500 32C36.500 36 41 40 41 48.500H43.500V52.500H20.500V48.500H23C23 40 27.500 36 29.500 32C27.500 28 23 24 23 15.500H20.500Z"/><path class="d" d="M27 21.500H37C36 25 33.500 27.500 32 30C30.500 27.500 28 25 27 21.500ZM26 47.500C26.500 43.500 30 41.500 32 40C34 41.500 37.500 43.500 38 47.500Z"/><path class="e" d="M32 30V40"/>',
  andel: `<g transform="translate(0 4)">${WING}<g transform="translate(64 0) scale(-1 1)">${WING}</g></g>` + halo(32, 14.5, 7.5),
  emauzy: pc('P', 23, 48, 27) + '<path class="g" d="M38.500 27.500C38.500 23 41.500 20.500 45 20.500C48.800 20.500 51.500 23 51.500 26.500C51.500 31.500 46.800 32 46.800 36.500H42.800C42.800 30.500 47.300 30 47.300 26.800C47.300 25.200 46.300 24.300 45 24.300C43.500 24.300 42.500 25.500 42.500 27.500Z"/><circle class="g" cx="44.800" cy="41.500" r="2.500"/>',
  smir: '<path class="g" d="M11.500 31.500C18 32.500 22.500 30.500 25 26.500C23 19.500 26 13.500 32 10.500C31.500 17 35 21 40 22.500C43.500 20 48 20.500 50 24L55 26.500L50.300 28C50 36.500 43 43.500 33.500 43.500C29.500 43.500 26.500 42.800 24 41.500L14.500 45.500L18.500 38.800C15.500 37 13 34.500 11.500 31.500Z"/><circle class="d" cx="46.300" cy="25" r="1.200"/><path class="e" d="M27 28.500C30 33 35.500 33.500 39.500 30"/><path class="s" d="M54.500 28C54 33 51 37 46.500 39.500"/><path class="g" d="M53.700 33.500C57 33.500 57.500 36.500 56.500 38.500C53.500 38.500 52.500 36 53.700 33.500ZM50 37.700C52.800 39 52.300 42 50.300 43.500C48 42 48 39.500 50 37.700Z"/>',
  sedmy: '<g>' + Array.from({ length: 12 }, (_, i) => `<path class="g" transform="rotate(${i * 30} 32 32)" d="M32 9.500L34.300 18H29.700Z"/>`).join('') + '</g><circle class="g" cx="32" cy="32" r="13"/><path class="e" d="M24.500 27L27.500 37L30.500 27M34.300 27V37M32.900 27H35.700M32.900 37H35.700M39 27V37M37.600 27H40.400M37.600 37H40.400"/>',
  teneb: '<path class="g" d="M28 28C29.500 26.500 31 29 32.500 27.500C34 26.500 35 28 36 28V46H28Z"/><path class="g" d="M20.500 46H43.500L41 52H23Z"/><path class="s" d="M32 25V22.500C28 19 36.500 17 32.500 11"/><path class="e" d="M31 32V42"/>',
  kamen: '<path class="g" d="M13 47V28.500A11.500 11.500 0 0 1 36 28.500V47Z"/><path class="d" d="M16.200 47V28.500A8.300 8.300 0 0 1 32.800 28.500V47Z"/><path class="g" d="M17 47V43.800H32V47ZM18.200 42.500V39.900H30.800V42.500ZM19.300 38.700V36.500H29.700V38.700ZM20.300 35.400V33.600H28.700V35.400Z"/><circle class="d" cx="42" cy="37.200" r="11.200"/><circle class="g" cx="42" cy="37.200" r="9.500"/><circle class="e" cx="42" cy="37.200" r="6.300"/><path class="e" d="M42 33.200V41.200M38 37.200H46"/><path class="g" d="M13 48.300H52V50.600H13Z"/>',
};

// okraj pečeti: rozlitý vosk, u každé trochu jinak
function waxEdge(seed) {
  const N = 12, P = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI, r = 28.7 + 1.9 * Math.sin(seed * 1.7 + i * 2.4); return [32 + r * Math.cos(a), 32 + r * Math.sin(a)]; });
  const f = (v) => v.toFixed(1), mid = (p, q) => `${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`;
  return `M${mid(P[N - 1], P[0])}` + P.map((p, i) => `Q${f(p[0])} ${f(p[1])} ${mid(p, P[(i + 1) % N])}`).join('') + 'Z';
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

// Pečeť zásluhy: rudý vosk, zlatá bula po dosažení posledního stupně, prázdný kruh, dokud ji hráč nemá
export function seal(m, stage) {
  const all = M.steps(m), full = stage >= all, cls = !stage ? 'none' : full && all > 1 ? 'gold' : m.secret ? 'dark' : 'wax', seed = M.MERITS.indexOf(m);
  const mark = !stage && m.secret ? '<path class="g" d="M25 25.500C25 20.500 28.300 17.500 32.500 17.500C36.800 17.500 40 20.500 40 24.700C40 30.500 34.600 31.300 34.600 36.800H30C30 29.800 35 29 35 25C35 23 34 21.900 32.400 21.900C30.700 21.900 29.700 23.200 29.700 25.500Z"/><circle class="g" cx="32.300" cy="43" r="3"/>' : GLYPH[m.id];
  return `<svg class="seal ${cls}" viewBox="0 0 64 64" aria-hidden="true"><path class="sw" d="${waxEdge(seed)}"/><circle class="sr" cx="32" cy="32" r="${stage ? 24 : 25}"/>${stage ? '<path class="sh" d="M7.500 25A25.500 25.500 0 0 1 24 7.800"/>' : ''}<g class="sg">${mark}</g></svg>`;
}

const date = (t) => { try { return new Date(t).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' }); } catch (e) { return ''; } };

export const career = (d) => { const m = M.byId('vyhra'), s = M.stageOf(d, m); return s ? m.names[s - 1] : 'Novic'; };
export const countOf = (d) => `${M.MERITS.filter((m) => M.stageOf(d, m)).length} z ${M.MERITS.length}`;

function row(d, m, ctx) {
  const s = M.stageOf(d, m), all = M.steps(m), got = d.got[m.id] || [];
  const hidden = m.secret && !s, name = hidden ? 'Skrytá zásluha' : M.titleOf(m, s);
  let goal = hidden ? 'Co skrývá, se nikde nepíše.' : m.text, extra = '', now = 0, max = 0;
  if (m.steps) {
    const next = Math.min(all, s + 1);
    goal = M.textOf(m, s < all ? next : all);
    if (s && s < all) goal = `<i>${m.names[s]}:</i> ${goal}`;
    if (s < all && m.id !== 'andel') { now = M.total(d, m.count); max = m.steps[next - 1]; }
  } else if (m.count === 'kampan' && !s) { now = ctx.done || 0; max = ctx.all || 39; }
  if (max > 1) extra = `<span class="mbar"><i style="width:${Math.min(100, (100 * now) / max).toFixed(1)}%"></i></span><span class="mnum">${now} / ${max}</span>`;
  if (m.kinds && !s) extra = `<span class="mkinds">${m.kinds.map((k) => `<span class="${d.kinds.includes(k) ? 'on' : ''}">${pieceSVG(k)}</span>`).join('')}</span>`;
  const mark = m.steps ? `<span class="mst" title="stupeň">${s ? ROMAN[s] : '–'}<small> / ${ROMAN[all]}</small></span>` : s ? `<span class="mst"><small>${date(got[got.length - 1])}</small></span>` : '';
  return `<div class="hrow mrow${s ? ' on' : ''}" data-merit="${m.id}">${seal(m, s)}<div class="mtx"><div class="mhd"><b>${name}</b>${mark}</div><div class="mgo">${goal}</div>${extra ? `<div class="mex">${extra}</div>` : ''}</div></div>`;
}

// Celý oddíl do sloupců knihy
export function listHTML(d, ctx = {}) {
  return M.CHAPTERS.map((c) => `<h3 class="mch">${c.title}</h3>` + c.list.map((m) => row(d, m, ctx)).join('')).join('')
    + '<p class="note mnote">Zásluhy přinášejí jen partie s náhodným hráčem, kromě Zápasu s andělem, výuky a skrytých zásluh. Výhra vzdáním nebo kontumací a remíza se počítají až od dvacátého tahu. Ukládá se jen v tomto prohlížeči.</p>';
}

// ---------- oznámení ----------
const queue = [];
let shown = null, live = null, close = () => {};
const show = (x, after) => { queue.push(x); if (!shown) setTimeout(next, after); };
// items = [{ m, stage }], after = za kolik ms smí první přijít (až doběhnou ohlášení na šachovnici)
export function announce(items, { after = 0, onShow = null, onOpen = null } = {}) {
  for (const { m, stage } of items) {
    show({ id: m.id, onShow, onOpen, html: `${seal(m, stage)}<span class="mn-t"><small>Nová zásluha${m.steps ? ` · stupeň ${ROMAN[stage]}` : ''}</small><b>${M.titleOf(m, stage)}</b><span>${M.textOf(m, stage)}</span></span>` }, after);
  }
}
// Zásluhy dopočítané z partií, které už v Kronice byly
export function summary(n, { after = 0, onShow = null, onOpen = null } = {}) {
  const word = n === 1 ? 'zásluhu' : n < 5 ? 'zásluhy' : 'zásluh';
  show({ onShow, onOpen, long: true, html: `${seal(M.byId('vyhra'), 1)}<span class="mn-t"><small>Kronika</small><b>Máš už ${n} ${word}</b><span>Sečteno z dřívějších partií. Klepnutím je otevřeš.</span></span>` }, after);
}
function next() {
  if (shown || !queue.length) return;
  const x = queue.shift(), el = document.createElement('button');
  shown = el;
  el.type = 'button';
  el.className = 'merit-note';
  el.innerHTML = x.html;
  if (!live) { // oblast, jejíž změny přečte odečítač obrazovky
    live = document.createElement('div');
    live.setAttribute('role', 'status');
  }
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body; // otevřené okno (místnost za dveřmi) by oznámení zakrylo
  if (live.parentNode !== host) {
    host.appendChild(live);
    if (host !== document.body) host.addEventListener('close', () => { if (live.parentNode === host) document.body.appendChild(live); }, { once: true }); // zavřelo se dřív, než si ho hráč přečetl
  }
  live.appendChild(el);
  if (x.onShow) x.onShow();
  let gone = false;
  const away = () => {
    if (gone) return;
    gone = true;
    el.classList.add('off');
    setTimeout(() => { el.remove(); shown = null; next(); }, 420);
  };
  const t = setTimeout(away, x.long ? 9000 : queue.length > 1 ? 3400 : 5200);
  close = () => { clearTimeout(t); away(); };
  el.onclick = () => { close(); if (x.onOpen) x.onOpen(x.id); };
}
// Otevřelo se okno s výsledkem, kde jsou všechny zásluhy z partie: oznámení by je jen opakovala a na telefonu zakrývala nadpis
export function hush() { queue.length = 0; if (shown) close(); }
// Seznam do okna s výsledkem; klepnutí otevře zásluhu v knize
export const names = (items) => items.map(({ m, stage }, i) => `<button type="button" data-id="${m.id}" title="${M.textOf(m, stage)}" style="--i:${i}">${seal(m, stage)}<span>${M.titleOf(m, stage)}</span></button>`).join('');
