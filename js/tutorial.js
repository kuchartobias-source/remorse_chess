// Schizma – obrazovka kampaně „Sedm dní“: Bůh, kužel světla, provází hráče úlohami na skutečné šachovnici.
// Logika úloh je v tutorial-core.js, texty a pozice v tutorial-levels.js; tady je jen to, co je vidět.
import * as E from './engine.js?v=80';
import { Lesson } from './tutorial-core.js?v=80';
import { DAYS, LEVELS, MOVES, habitOf, PRAISE, whyText, deadText } from './tutorial-levels.js?v=80';
import { narrate, NAME, cap1 } from './narrate.js?v=80';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const ACCENT = /^[ČĎĚŇŘŠŤŽÁÉÍÓÚŮÝ]/; // iniciála s háčkem potřebuje nad písmenem víc místa
const WITH = { P: 'Poutníkem', N: 'Misionářem', C: 'Křižákem', B: 'Kardinálem', R: 'Hranicí', Q: 'Inkvizitorem', K: 'Papežem' };
const readMs = (t) => 1400 + t.length * 45; // jak dlouho světlo ukazuje to, o čem se právě mluví
// přepíše obsah, jen když se změnil (ať se nespouštějí znovu animace a čtečka nečte totéž)
const put = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };

// ---------- světlo ----------
// Až tři paprsky z jednoho místa nad horním okrajem okna; každý má na šachovnici svůj kruh světla, zbytek se zešeří.
class Light {
  constructor(view, calm, signal) {
    this.view = view;
    this.calm = calm;
    const sky = document.createElement('div');
    sky.className = 'k-light';
    sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<i></i><i></i><i></i>';
    document.getElementById('game').appendChild(sky); // uvnitř hry, aby svitek zůstal nad paprskem
    this.rays = [...sky.children];
    const on = document.createElement('div');
    on.className = 'k-onboard';
    on.innerHTML = '<canvas class="k-shade" width="256" height="256"></canvas><i></i><i></i><i></i>';
    view.el.insertBefore(on, document.getElementById('fx'));
    this.shade = on.firstChild;
    this.dusk = this.shade.getContext('2d');
    this.pools = [...on.querySelectorAll('i')];
    this.cur = { b: [0, 1, 2].map(() => ({ x: 4, y: -5, r: 0.4, a: 0 })), s: 0 };
    const redraw = () => { this.at = null; this.draw(); };
    addEventListener('resize', redraw, { signal });
    addEventListener('scroll', redraw, { passive: true, signal });
    if (window.ResizeObserver) new ResizeObserver(redraw).observe(view.el);
  }

  // Posvítí na pole (nejvýš tři), bez polí na celou šachovnici; power = síla světla, 0 = zhasne
  aim(squares, { power = 1, ms = 900, dim = 0.4 } = {}) {
    const n = squares ? Math.min(3, squares.length) : 0;
    const b = [0, 1, 2].map((i) => {
      if (!n) return { x: 4, y: 4, r: 5.1, a: i ? 0 : 0.6 * power };
      const p = this.view.posOf(squares[Math.min(i, n - 1)]);
      return { x: p.x + 0.5, y: p.y + 0.5, r: 0.92, a: i < n ? power : 0 };
    });
    this.to({ b, s: n ? dim : power < 0.7 && power > 0 ? 0.22 : 0 }, ms);
  }

  to(goal, ms) {
    cancelAnimationFrame(this.raf);
    this.at = null;
    if (ms <= 0 || this.calm() || document.hidden) { this.cur = goal; this.draw(); return; }
    const from = this.cur, t0 = performance.now(), mix = (a, b, e) => a + (b - a) * e;
    const step = (now) => {
      const k = Math.min(1, Math.max(0, now - t0) / ms), e = k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2;
      this.cur = {
        b: from.b.map((p, i) => ({ x: mix(p.x, goal.b[i].x, e), y: mix(p.y, goal.b[i].y, e), r: mix(p.r, goal.b[i].r, e), a: mix(p.a, goal.b[i].a, e) })),
        s: mix(from.s, goal.s, e),
      };
      if (k === 1) this.at = null; // kde šachovnice leží, se měří jen na začátku a na konci, ne v každém snímku
      this.draw();
      if (k < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  draw() {
    const R = this.at || (this.at = this.view.el.getBoundingClientRect());
    if (!R.width) return;
    const st = this.view.stage; // v bazilice svítí světlo přímo na desku a figury, na stránce zůstávají jen paprsky
    if (st) {
      const { b, s } = this.cur, c = st.cv.getBoundingClientRect(), sx = R.left + R.width / 2, sy = -(70 + 0.2 * R.height);
      b.forEach((q, i) => {
        st.spots.set([q.x - 4, q.y - 4, q.r, q.r > 3 ? q.a * 0.35 : q.a], i * 4);
        const p = st.screen([q.x - 4, 0.02, q.y - 4]), e = st.screen([q.x - 4 + q.r, 0.02, q.y - 4]), r = Math.max(4, Math.abs(e.x - p.x)), dx = c.left + p.x - sx, dy = c.top + p.y - sy, len = Math.hypot(dx, dy) || 1, reach = len + r * 0.6, ray = this.rays[i].style;
        ray.opacity = q.a.toFixed(3);
        ray.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) rotate(${Math.atan2(-dx, dy).toFixed(4)}rad) scale(${(r * reach / len / 100).toFixed(4)},${(reach / 1000).toFixed(4)})`;
      });
      st.dusk = s; st.need();
      return;
    }
    const u = R.width / 8, { b, s } = this.cur;
    const sx = R.left + R.width / 2, sy = -(70 + 0.2 * R.height); // zdroj je nad oknem, kužel tak začíná u jeho horního okraje
    b.forEach((q, i) => {
      const dx = R.left + q.x * u - sx, dy = R.top + q.y * u - sy, len = Math.hypot(dx, dy) || 1;
      const r = q.r * u, reach = len + r * 0.85;
      const ray = this.rays[i].style, pool = this.pools[i].style;
      ray.opacity = q.a.toFixed(3);
      ray.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) rotate(${Math.atan2(-dx, dy).toFixed(4)}rad) scale(${(r * reach / len / 100).toFixed(4)},${(reach / 1000).toFixed(4)})`;
      pool.opacity = (q.r > 3 ? q.a * 0.35 : q.a).toFixed(3);
      pool.transform = `translate(${(q.x * u).toFixed(1)}px,${(q.y * u).toFixed(1)}px) scale(${(r / 100).toFixed(4)})`;
    });
    this.shade.style.opacity = s.toFixed(3);
    if (s > 0.001) this.dim(b);
  }

  // Šero: plocha, ve které má každé světlo díru s měkkým okrajem. Kreslí se malá a na šachovnici ji roztáhne grafická karta.
  dim(b) {
    const g = this.dusk, N = 256, k = N / 8;
    g.globalCompositeOperation = 'copy';
    g.fillStyle = '#0a0410';
    g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'destination-in';
    for (const q of b) {
      const r = (q.a > 0.01 ? q.r : b[0].r) * k, x = q.x * k, y = q.y * k, hole = g.createRadialGradient(x, y, r * 0.48, x, y, r * 1.22);
      hole.addColorStop(0, 'transparent');
      hole.addColorStop(1, '#000');
      g.fillStyle = hole;
      g.fillRect(0, 0, N, N);
    }
  }
}

// ---------- kresby ----------
const CANDLE = '<span class="cnd" aria-hidden="true"><svg viewBox="0 0 14 34"><path class="smk" d="M7 11C4.6 8 9.4 6 7 1"/>'
  + '<path class="wk" d="M7 13.6V10.2" stroke="#2a1608" stroke-width=".9"/><g class="wax"><path d="M3 14.4Q3.2 12.6 5 13.2Q7 13.9 9 13Q11 12.4 11 14.4V33H3Z" fill="#efe2c2" stroke="#6b5334" stroke-width=".7"/>'
  + '<path d="M4.4 14.8V20.4Q5.1 21.8 5.8 20.4V16" fill="#fff8e4" stroke="#b79c6c" stroke-width=".4"/><path d="M9.6 15V33" stroke="#c3a878" stroke-width="1.3" opacity=".6"/></g></svg>'
  + '<i class="fl"><svg viewBox="0 0 14 34"><path d="M7 .8C4.5 4.6 3.9 6.6 3.9 8.1A3.1 3.1 0 0 0 10.1 8.1C10.1 6.4 9 4.2 7 .8Z" fill="#ef8f1c"/><path d="M7 4.4C5.9 6.4 5.7 7.3 5.7 8.4A1.3 1.3 0 0 0 8.3 8.4C8.3 7.3 7.9 6 7 4.4Z" fill="#fff0a6"/></svg></i></span>';

const ico = (d) => `<svg class="kico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const DO = {
  undo: ico('<path d="M9.5 5 4 10.2l5.5 5.2M4.6 10.2H14a5.4 5.4 0 0 1 0 10.8h-3.4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="miter"/>'),
  reset: ico('<path d="M19.4 12a7.4 7.4 0 1 1-2.3-5.3" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M20.4 3.2v6h-6z" fill="currentColor"/>'),
  hint: ico('<path d="M10.6 1.5h2.8L20 19.6c0 1.5-3.6 2.7-8 2.7s-8-1.2-8-2.7z" fill="currentColor" opacity=".5"/><ellipse cx="12" cy="19.6" rx="8" ry="2.7" fill="currentColor"/>'),
  reach: ico('<path d="M12 2.5C8.4 7.2 7.6 9.4 7.6 11.6a4.4 4.4 0 0 0 8.8 0c0-2.4-1.8-3.8-2.2-6.2-1 1.7-1.6 2.3-2.4 2.7.3-1.9.5-3.9.2-5.6z" fill="currentColor"/><path d="M4.2 14.4A9 5 0 1 0 19.8 14.4" fill="none" stroke="currentColor" stroke-width="1.8"/>'),
  skip: ico('<path d="M5 4.5l7 7.5-7 7.5M12.5 4.5l7 7.5-7 7.5" fill="none" stroke="currentColor" stroke-width="2.1"/>'),
  home: ico('<path d="M4.5 21V11.5L12 3l7.5 8.5V21h-5v-5.5a2.5 2.5 0 0 0-5 0V21z" fill="currentColor"/>'),
  next: ico('<path d="M8 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="2.6"/>'),
};

// Sedm oken: kamenný lancet, olovem dělené sklo a znamení dne
const GLASS = [null,
  { a: '#7d1522', b: '#4d0d1c', c: '#23407e', m: '<path d="M20 34c-6 9.4-8.4 13.4-8.4 17.6a8.4 8.4 0 0 0 16.8 0c0-4.2-2.4-8.2-8.4-17.6z" fill="#d8303f"/><path d="M15.4 51.4a4.8 4.8 0 0 0 4 4.6" fill="none" stroke="#f6b7ae" stroke-width="1.6"/>' },
  { a: '#23407e', b: '#16284f', c: '#8c2a12', m: '<path d="M20 31c-7.2 8.8-9 13-9 17.4a9 9 0 0 0 18 0c0-5-3.8-7.6-4.6-12.4-2.2 3.2-3.2 4.2-4.8 5 .6-3.6.8-6.6.4-10z" fill="#e8641c"/><path d="M20 45c-2.8 3.6-3.4 5.2-3.4 7a3.4 3.4 0 0 0 6.8 0c0-1.8-.8-3.6-3.4-7z" fill="#f7c48a"/>' },
  { a: '#4a2470', b: '#2c1546', c: '#7d1522', m: '<path d="M12 59c-1.4-10.6.6-20.6 8-26.6 7.4 6 9.4 16 8 26.6z" fill="#efe6d2"/><path d="M11.6 53.6h16.8M11.8 46.4h16.4M13.8 39.8h12.4" stroke="#a3201a" stroke-width="2"/><path d="M20 26v7M17.4 28.6h5.2" stroke="#efe6d2" stroke-width="1.8"/>' },
  { a: '#1f5a3c', b: '#123826', c: '#23407e', m: '<path d="M20 33c8 0 11.4 6 10.2 12.2-.8 4.2-4 8.8-6.2 11.8h-8c-2.2-3-5.4-7.6-6.2-11.8C8.6 39 12 33 20 33z" fill="#efe6d2"/><path d="M20 56V35M16.6 56 12.6 38M23.4 56l4-18" stroke="#8a6a44" stroke-width="1.3" fill="none"/><path d="M14.6 57h10.8v3H14.6z" fill="#efe6d2"/>' },
  { a: '#5b1220', b: '#340a15', c: '#1d2f5c', m: '<path d="M20 29l2.6 4.6V49h-5.2V33.6z" fill="#d9dde4"/><path d="M12.6 49h14.8v2.8H12.6z" fill="#b98a3a"/><path d="M18.6 51.8h2.8v7.6h-2.8z" fill="#5a3a1c"/><circle cx="20" cy="61" r="2.2" fill="#b98a3a"/>' },
  { a: '#1d3f6e', b: '#12294a', c: '#e4d8bc', m: '<path d="M17 32h6v8.6h7.6v6H23V61h-6V46.6H9.4v-6H17z" fill="#b3202c"/>' },
  { a: '#1a2a5c', b: '#0f1838', c: '#4a2470', m: '<path d="M25.6 54.6A11.6 11.6 0 1 1 22 33.2a9 9 0 1 0 3.6 21.4z" fill="#e9e4d6"/><path d="M27.8 38.2l1.1 2.6 2.7.2-2.1 1.8.7 2.7-2.4-1.5-2.4 1.5.7-2.7-2.1-1.8 2.7-.2z" fill="#e9e4d6"/>' },
];
const LANCET = 'M3 97V34C3 18 11 7 20 2c9 5 17 16 17 32v63z';
const pane = (d) => {
  const g = GLASS[d];
  return `<svg viewBox="0 0 40 100" aria-hidden="true"><defs><clipPath id="kw${d}"><path d="${LANCET}"/></clipPath></defs><g clip-path="url(#kw${d})">`
    + `<g class="gl"><rect width="40" height="100" fill="${g.a}"/>`
    + `<path d="M0 12L40 52M0 52L40 12M0 92L40 52M0 52L40 92M0 -28L40 12M40 -28L0 12" stroke="${g.b}" stroke-width="9" opacity=".75"/>`
    + `<circle cx="20" cy="46" r="17.5" fill="${g.c}"/><circle cx="20" cy="84" r="8" fill="${g.c}"/><circle cx="20" cy="84" r="3.4" fill="${g.a}"/><circle cx="20" cy="15" r="6" fill="${g.c}"/>${g.m}</g>`
    + '<path d="M20 0v29M20 63.5V100M0 46h2.5M37.5 46H40M3 66l10-6M37 66l-10-6M3 27l10 5M37 27l-10 5M3 78l9 3M37 78l-9 3" stroke="#0e0906" stroke-width="1.5" fill="none"/>'
    + '<circle cx="20" cy="46" r="17.5" fill="none" stroke="#0e0906" stroke-width="1.7"/><circle cx="20" cy="84" r="8" fill="none" stroke="#0e0906" stroke-width="1.3"/><circle cx="20" cy="15" r="6" fill="none" stroke="#0e0906" stroke-width="1.3"/></g>'
    + `<path class="rim" d="${LANCET}" fill="none"/></svg>`;
};

// Znamení dne jednou barvou: kresba pod textem svitku a otisk v pečeti
const SIGN = [null,
  '<path d="M20 5C13 16 10.5 20.6 10.5 25a9.5 9.5 0 0 0 19 0C29.5 20.6 27 16 20 5z"/>',
  '<path d="M20.5 4C12.5 14 10 18.5 10 23.8a10 10 0 0 0 20 0c0-5.6-4.2-8.6-5.1-14-2.4 3.7-3.6 4.8-5.4 5.7.7-4.1 1-7.5 1-11.5z"/>',
  '<path fill-rule="evenodd" d="M11 35C9.5 24 11.6 14.5 20 9c8.4 5.5 10.5 15 9 26zM11.2 27.5h17.6v2H11.2zM11.8 20.5h16.4v2H11.8zM14.4 14.5h11.2v1.8H14.4z"/><path d="M19 3h2v2h2v2h-2v2.5h-2V7h-2V5h2z"/>',
  '<path fill-rule="evenodd" d="M20 7c9.5 0 13.5 7.5 12 14.5-1 4.5-4.6 9-7 12.5H15c-2.4-3.5-6-8-7-12.5C6.5 14.5 10.5 7 20 7zM19.3 11h1.4v20h-1.4zM13.2 13.5l1.4-.4 3 17.6-1.4.3zM26.8 13.5l-1.4-.4-3 17.6 1.4.3z"/>',
  '<path d="M20 2l2.6 5v18h-5.2V7zM11.5 25h17v3.2h-17zM18.4 28.2h3.2v5.4h-3.2z"/><circle cx="20" cy="35.6" r="2.4"/>',
  '<path d="M16.5 6h7L22 16.5 32.5 15v10L22 23.5 23.5 34h-7L18 23.5 7.5 25V15L18 16.5z"/>',
  '<path d="M26 32A13 13 0 1 1 22 7.6 10.5 10.5 0 1 0 26 32z"/><path d="M28.5 13l1.4 3.4 3.7.3-2.8 2.4.9 3.6-3.2-1.9-3.2 1.9.9-3.6-2.8-2.4 3.7-.3z"/>',
];
const tail = (d) => `<svg class="k-tail" viewBox="0 0 220 44"><g transform="translate(90 2)">${SIGN[d]}</g>`
  + '<path d="M82 22H30c-9 0-13-5-9-9s10 0 8 4-10 3-16-1M138 22h52c9 0 13-5 9-9s-10 0-8 4 10 3 16-1" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  + '<path d="M82 22l-5-3.4-5 3.4 5 3.4zM138 22l5-3.4 5 3.4-5 3.4z"/></svg>';
const seal = (d) => `<svg class="k-seal" viewBox="0 0 80 80"><path d="M40 4c7 0 9 4 15 5s12 4 14 10 7 10 7 17-5 10-6 17-5 12-12 14-10 8-18 8-11-5-18-7S11 61 9 54s-6-10-5-18 6-10 8-16 8-9 14-11 7-5 14-5z" fill="#8f1420"/>`
  + '<path d="M40 7c6 0 9 3 14 5s11 4 12 9 6 9 6 15" fill="none" stroke="#d6505a" stroke-width="2" opacity=".7" stroke-linecap="round"/><circle cx="40" cy="39" r="24.5" fill="#a51a28" stroke="#5f0913" stroke-width="2.2"/><circle cx="40" cy="39" r="21" fill="none" stroke="#c9414c" stroke-width="1"/>'
  + `<g transform="translate(16.5 16) scale(1.18)"><g transform="translate(.9 1)" fill="#d4606a">${SIGN[d]}</g><g fill="#560711">${SIGN[d]}</g></g></svg>`;

// Zpráva o tahu; vlastní prostý tah hráč právě udělal, ten se neopakuje
const NEED = / Teď musí k Hranici\.$/;
export const tell = (ev, mine = false, s = null) => {
  const t = narrate(ev, true).slice(mine && !ev.some((e) => e.type === 'capture' || e.type === 'conclave') ? 1 : 0), c = ev.find((e) => e.type === 'capture');
  // v některých úlohách strana žádnou Hranici nemá a Inkvizitor nemá kam jít
  return c && s && !s.board.some((p) => p && p.t === 'R' && p.c === c.by.c) ? t.map((x) => x.replace(NEED, '')) : t;
};

const btn = (act, long, short, cls = '') => `<button class="btn small ${cls}" type="button" data-do="${act}">${DO[act]}<span class="lg">${long}</span><span class="sm">${short}</span></button>`;

export async function startCampaign({ Game, $, store, KEY, sfx, calmMotion, at, whole = () => {} }) {
  const SAVE = KEY + 'kampan';
  const save = store.get(SAVE) || {};
  const done = new Set((Array.isArray(save.done) ? save.done : []).filter((id) => LEVELS.some((l) => l.id === id)));
  const persist = () => store.set(SAVE, { ...save, done: [...done], all: LEVELS.length });
  const indexOf = (id) => LEVELS.findIndex((l) => l.id === id);
  const firstOpen = (from = 0) => { const i = LEVELS.findIndex((l, k) => k >= from && !done.has(l.id)); return i >= 0 ? i : LEVELS.findIndex((l) => !done.has(l.id)); };

  // vzhled se načte, až když je potřeba; obrazovka se ukáže hotová
  await new Promise((res) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL('../css/tutorial.css?v=80', import.meta.url).href;
    l.onload = l.onerror = res;
    document.head.appendChild(l);
  });

  const game = $('game'), side = game.querySelector('.side');
  game.classList.add('kampan');
  document.body.classList.add('v-kampani');
  [...side.children].forEach((x) => { x.hidden = true; });
  side.insertAdjacentHTML('afterbegin', `<section class="panel scroll k-word" id="k-word"><div class="k-text" id="k-text">
      <div class="god" id="k-god" aria-live="polite"></div><div class="now" id="k-now" aria-live="polite"></div>
      <p class="task" id="k-task"></p><p class="habit" id="k-habit"></p></div><div class="k-orn" id="k-orn" aria-hidden="true"></div><span class="k-dots" id="k-dots" aria-hidden="true"></span></section>
    <div class="panel k-ctl" id="k-ctl">${btn('undo', 'Vrátit tah', 'Zpět')}${btn('reset', 'Znovu', 'Znovu')}${btn('hint', 'Rada', 'Rada')}${btn('reach', 'Dosah Hranic', 'Dosah')}${btn('skip', 'Přeskočit úlohu', 'Přeskočit', 'ghost')}${btn('home', 'Na úvod', 'Úvod', 'ghost')}${btn('next', 'Dál', 'Dál', 'primary')}</div>
    <nav class="panel k-days" id="k-days" aria-label="Sedm dní"><div class="k-wins">${DAYS.map((d) => `<button type="button" data-day="${d.n}" title="${cap1(d.eve)}: ${d.name}">${pane(d.n)}<b>${ROMAN[d.n]}</b></button>`).join('')}</div>
      <p class="k-dname" id="k-dname"></p><ol class="k-lvls" id="k-lvls"></ol><p class="k-motto" id="k-motto"></p></nav>`);
  const over = () => text.scrollHeight > text.clientHeight + 6; // dolní dotažnice písma řádek o pár bodů přesahují
  const word = $('k-word'), text = $('k-text'), god = $('k-god'), now = $('k-now'), days = $('k-days'), ctl = $('k-ctl');

  class Campaign extends Game {
    constructor() {
      super({ mode: 'lesson' });
      this.me = 'w';
      this.synced = true;
      this.tick = 0;       // každá akce hráče zneplatní rozběhnuté časovače
      this.told = [];      // vyprávění o posledním tahu
      this.settled = true; // animace posledního tahu doběhla, výsledek se smí ohlásit
      this.light = new Light(this.view, calmMotion, this.life.signal);
      word.addEventListener('click', (e) => this.onWord(e));
      days.addEventListener('click', (e) => this.onDays(e));
      $('pl-top').addEventListener('click', (e) => { if (e.target.closest('[data-do]')) this.run('skip'); else this.openDays(); });
      addEventListener('resize', () => { if (this.L) { this.measure(); this.renderStory(); } }, { signal: this.life.signal });
    }

    // ---------- napojení na hru ----------
    canAct() { const L = this.L; return !!L && L.status === 'play' && !L.waitsForFoe && this.state === L.state; }
    persist() { /* úlohy se do Kroniky neukládají */ }
    prompts() { /* výzvy a výsledek ohlašuje svitek */ }
    renderNav() { /* bez zápisu tahů */ }
    renderMoves() { /* bez zápisu tahů */ }
    renderBanners() { /* bez soupeře po síti */ }
    renderNet() { /* bez soupeře po síti */ }

    bindKeys() {
      document.addEventListener('keydown', (e) => {
        if (e.altKey || e.metaKey || document.querySelector('dialog[open]') || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) return;
        const k = e.key;
        if (k === 'Escape') { if (this.heatPick) { this.closeOverlay(); this.endHeat(); } else if (days.classList.contains('open')) this.openDays(false); else if (this.overlayEl) this.closeOverlay(); else this.deselect(); return; }
        if (k === 'Enter' || k === ' ') {
          if (e.target && e.target.tagName === 'BUTTON') return;
          e.preventDefault();
          if (this.L.status === 'won') { if (this.settled) this.run('next'); else this.settle(); } else this.turnPage();
        } else if (k === 'Backspace' || k === 'ArrowLeft' || (e.ctrlKey && k === 'z')) { e.preventDefault(); this.run('undo'); }
      }, { signal: this.life.signal });
    }

    bindControls() {
      ctl.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.run(b.dataset.do); });
      const out = $('btn-new');
      out.hidden = false;
      const all = done.size === LEVELS.length;
      out.innerHTML = all ? 'Na úvod' : '<span class="lg">Přeskočit výuku</span><span class="sm">Ukončit</span>';
      out.title = all ? '' : 'Zpět na úvod, postup zůstane uložený';
      out.onclick = () => this.run('home');
    }

    run(what) {
      const L = this.L;
      if (what === 'undo') {
        if (!L.canUndo || !L.undo()) return;
        sfx.select();
        this.restart();
      } else if (what === 'reset') { L.reset(); sfx.select(); this.restart(true); }
      else if (what === 'hint') this.hint();
      else if (what === 'reach') { this.reach = !this.reach; this.renderMarks(); this.renderControls(); }
      else if (what === 'skip') { if (this.i + 1 < LEVELS.length) this.load(this.i + 1); }
      else if (what === 'next') {
        if (this.i + 1 < LEVELS.length) this.load(this.i + 1);
        else location.hash = 'stroj=w&uroven=1'; // po posledním dni první celá partie
      } else if (what === 'home') {
        if (done.size < LEVELS.length) { save.skipped = true; persist(); }
        if (location.hash) location.hash = ''; else location.reload();
      }
    }

    // ---------- průběh úlohy ----------
    load(i, quiet = false) {
      const lv = LEVELS[i], before = this.L && this.L.lv.day;
      this.i = i;
      this.L = new Lesson(lv);
      this.hints = 0;
      this.viewDay = lv.day;
      save.at = lv.id;
      delete save.skipped;
      persist();
      this.openDays(false);
      if (before !== lv.day && !quiet) this.dawnUntil = performance.now() + 2300;
      this.restart(true);
      this.measure();
      this.renderStory();
      if (before !== lv.day && !quiet) this.dawn(lv.day);
      this.speak();
    }

    // Postaví desku podle úlohy (nová úloha, Znovu, Vrátit tah)
    restart(whole = false) {
      this.tick++;
      this.closeOverlay();
      this.cancelDrag();
      this.clearSel();
      this.why = this.beam = null;
      this.told = [];
      this.news = false;
      this.page = 0;
      this.settled = true;
      this.touched = !whole;
      if (whole) this.reach = false;
      this.foresees = !this.L.lv.noHalo;
      this.view.flush();
      if (whole) this.view.fx.clear();
      this.show();
      const L = this.L, t = this.tick;
      if (whole && L.intro && !L.past.length) { // nejdřív pozice před tahem černého, pak se ten tah odehraje
        this.state = L.intro.pre;
        this.hist = [];
        this.refresh();
        const wait = Math.max(1300, (this.dawnUntil || 0) - performance.now() + 600);
        setTimeout(() => {
          if (t !== this.tick) return;
          this.told = tell(L.intro.events, false, L.state);
          this.news = true;
          this.show(L.intro.events);
          this.aim();
        }, wait);
      }
      this.aim();
    }

    show(events = null) {
      this.state = this.L.state;
      this.hist = this.L.log.filter((x) => x.a !== '-').map((x) => ({ a: x.a, events: x.events }));
      this.refresh(events);
    }

    act(a) {
      const ev = this.L.me(a);
      if (!ev) { sfx.error(); return; }
      this.tick++;
      this.clearSel();
      this.why = this.beam = null;
      this.touched = true;
      if (this.mode === 'all') this.page = this.lines().length - 1; // když se svitek musí složit, zůstane poslední odstavec: v něm je pravidlo úlohy
      this.told = tell(ev, true, this.L.state);
      this.foeTold = [];
      this.after(ev);
    }

    // Po tahu hráče i soupeře: ukázat, předat tah, nebo ohlásit výsledek
    after(ev) {
      const L = this.L, t = this.tick, soon = (ms, f) => setTimeout(() => { if (t === this.tick) f(); }, ms);
      this.settled = L.status === 'play';
      this.news = true;
      if (L.status === 'won') {
        done.add(L.lv.id); persist();
        if (done.size >= LEVELS.length) whole(this.view.busyMs() + 4200); // celá výuka: žhavý uhlík, až dozní poslední slova
      }
      if (L.status === 'dead') this.fate = deadText(L);
      if (ev.length) this.show(ev);
      else { this.state = L.state; this.legal = this.canAct() ? E.legalMoves(this.state) : []; this.refreshPanels(); }
      this.aim();
      if (!L.waitsForFoe) { if (!this.settled) soon(Math.max(450, this.view.busyMs() + 120), () => this.settle()); return; }
      soon(40, () => {
        const r = L.foe();
        if (L.status !== 'play') this.settled = false; // výsledek už je znám, ale ohlásí se, až tah soupeře doběhne
        const reply = () => {
          // padl-li hráčův Inkvizitor, rada „musí k Hranici“ už neplatí
          const lostQ = r.events.some((e) => e.type === 'capture' && e.piece.c === this.me && e.piece.t === 'Q');
          this.foeTold = r.a === '-' ? ['Černý nemá čím táhnout, a tak stojí. V opravdové partii by tím prohrál, ale o tom až šestý den.'] : tell(r.events, false, this.L.state);
          this.told = (lostQ ? this.told.map((x) => x.replace(NEED, '')) : this.told).concat(this.foeTold); this.after(r.events);
        };
        if (r.a === '-') reply(); else soon(Math.max(450, this.view.busyMs() + 250), reply);
      });
    }

    settle() {
      this.tick++;
      this.settled = true;
      if (this.L.status === 'won') sfx.amen(); else sfx.error();
      this.refreshPanels();
      this.aim();
    }

    // ---------- světlo a řeč ----------
    lines() {
      const lv = this.L.lv, out = lv.id === 'krev' ? lv.say.slice(1) : lv.say.slice(); // „Budiž světlo.“ zazní do tmy
      if (this.hints) out.push({ t: lv.hint });
      return out;
    }

    state_() { return this.settled ? this.L.status : 'play'; }

    aim(ms) {
      const { L } = this, st = this.state_(), o = ms == null ? {} : { ms };
      if (L.state.conclave) o.dim = 0.16; // při Konkláve už šachovnici zešeřuje hra sama
      if (st === 'won') { this.light.aim(null, { ...o, power: 1.5 }); return; }
      const rest = L.lv.day === 7 && !this.hints && !this.vesper; // sedmý den světlo odpočívá
      if (st === 'dead') { this.light.aim(this.fate.at ? this.fate.at.map(E.sqIndex) : null, { ...o, power: rest ? 0 : 0.5 }); return; }
      if (rest) { this.light.aim(null, { ...o, power: 0 }); return; }
      if (this.beam) { this.light.aim(this.beam.at, o); return; }
      const line = !this.touched && this.lines()[this.page];
      this.light.aim(line && line.at ? line.at.map(E.sqIndex) : null, o);
    }

    // Světlo jde za řečí: na větších obrazovkách ukazuje samo, na telefonu listuje hráč
    speak() {
      const t = this.tick, lines = this.lines();
      this.vesper = this.L.lv.id === 'dvoji-stit' && !done.has('dvoji-stit');
      this.aim();
      if (this.vesper) setTimeout(() => { this.vesper = false; if (t === this.tick) this.aim(2600); }, 4200);
      if (this.mode !== 'all') return;
      let d = 0;
      lines.slice(1).forEach((x, i) => {
        d += readMs(lines[i].t);
        setTimeout(() => { if (t === this.tick && !this.touched) { this.page = i + 1; this.renderStory(); this.aim(); } }, d);
      });
    }

    dawn(day) {
      const d = DAYS[day - 1];
      this.dawnUntil = performance.now() + 2300;
      this.view.fx.proclaim({ title: `${cap1(d.eve)}`, sub: d.motto, cls: 'k-dawn', icon: `<b>${ROMAN[day]}</b>`, ms: 2300 });
    }

    async genesis() {
      const dark = document.createElement('div');
      dark.className = 'k-dark';
      dark.innerHTML = '<p>Budiž světlo.</p>';
      document.body.appendChild(dark);
      const click = new Promise((r) => { dark.onclick = r; document.addEventListener('keydown', r, { once: true }); });
      const pause = (ms) => Promise.race([click, new Promise((r) => setTimeout(r, ms))]);
      this.light.cur = { b: [0, 1, 2].map(() => ({ x: 4, y: -5, r: 0.4, a: 0 })), s: 0 };
      this.light.draw();
      this.load(0, true);
      cancelAnimationFrame(this.light.raf);
      await pause(1900);
      if (this.gone) return;
      dark.classList.add('lift');
      sfx.light();
      this.light.aim(null, { ms: 1500 });
      await pause(1500);
      dark.remove();
      this.aim();
    }

    hint() {
      const L = this.L;
      if (L.status !== 'play' || L.waitsForFoe) return;
      this.why = null;
      if (!this.hints) { // 1. slova
        this.hints = 1;
        this.news = false;
        this.touched = false;
        this.page = this.lines().length - 1;
      } else { // 2. světlo na figurku, 3. světlo na cíl
        const b = L.best();
        if (!b) return;
        const same = this.beam && this.beam.state === this.state, last = same && this.beam.last;
        const p = b.from >= 0 ? this.state.board[b.from] : null;
        if (p && (!same || last)) this.beam = { state: this.state, at: [b.from], t: `Táhni ${WITH[p.t]} z ${E.sqName(b.from)}.` };
        else {
          const promo = p && p.t === 'P' && /[qbn]$/.test(b.a) ? ` Ať se z něj stane ${NAME[b.a.slice(-1).toUpperCase()]}.` : '';
          const heat = b.a.includes('>') ? ` Pak klepni na Hranici na ${b.a.split('>')[1]}.` : '';
          this.beam = { state: this.state, last: true, at: [b.to], t: `${p ? `Táhni s ${p.t === 'R' ? 'ní' : 'ním'} na ${E.sqName(b.to)}` : `Zvol Kardinála na ${E.sqName(b.to)}`}.${promo}${heat}` };
        }
        this.news = true;
      }
      sfx.select();
      this.refreshPanels();
      this.aim();
    }

    // ---------- výběr figurek ----------
    select(sq) {
      this.touched = true;
      this.why = null;
      this.news = true;
      super.select(sq);
      if (!this.beam) this.aim();
    }

    deselect() { this.why = null; super.deselect(); }

    onDown(e) {
      if (this.L.status === 'won' && !this.settled) { this.view.flush(); this.settle(); return; }
      if (this.state.conclave && this.canAct() && this.unfit(e)) return;
      super.onDown(e);
    }

    // Konkláve: klepnutí na někoho, koho zvolit nejde. Důvod řekne svitek slovy, která hráč už zná.
    unfit(e) {
      const sq = this.view.sqFromPoint(e.clientX, e.clientY), p = sq >= 0 ? this.state.board[sq] : null;
      if (!p || this.state.conclave.options.includes(sq)) return false;
      const own = p.c === this.state.conclave.color && p.t === 'B';
      this.why = { t: own && p.pen ? `Kardinál na ${E.sqName(sq)} se kaje. Papežem se smí stát jen čistý.` : 'Teď je Konkláve: klepni na jednoho z osvětlených Kardinálů.', to: sq };
      this.news = true;
      sfx.error();
      this.renderStory();
      return true;
    }

    // Tah, který nejde: místo mlčení důvod (druhé klepnutí na totéž pole výběr zruší, nebo vybere soupeřovu figurku)
    refuse(from, to) {
      const p = this.state.board[from], v = this.state.board[to];
      if (!p || p.c !== 'w' || (v && v.c === 'w') || (this.why && this.why.to === to)) return false;
      const t = v ? whyText(this.state, from, to, this.L.lv.day)
        : (p.t === 'K' || p.t === 'B') && E.isCaptiveAt(this.state, from) ? `${NAME[p.t]} je v Zajetí Křižáka. Nesmí se ani hnout.` : `Tam to nejde. ${MOVES[p.t]}`;
      if (!t) return false;
      this.why = { t, to };
      this.news = true;
      sfx.error();
      this.renderStory();
      return true;
    }

    pieceTip(p) {
      const sq = this.state.board.indexOf(p);
      let s = (p.c === 'b' ? (p.t === 'R' ? 'Černá ' : 'Černý ') : '') + MOVES[p.t];
      if (p.pen) s += p.t === 'Q' ? ' <b>Má žeton, a tak nesmí nikoho vzít.</b>' : ' <b>Kaje se, a tak nesmí zabíjet.</b>';
      if ((p.t === 'K' || p.t === 'B') && E.isCaptiveAt(this.state, sq)) s += ' <b>Je v Zajetí a nesmí se ani hnout.</b>';
      if (p.t === 'R' && E.rookHeat(p) > 1) s += ' <b>Žár 2: dosah i skok o dvě pole.</b>';
      return s;
    }

    // ---------- svitek ----------
    // Co se právě stalo, podle důležitosti: slepá ulička → proč to nejde → paprsek rady → vybraná figurka → poslední tah
    latest() {
      if (this.state_() === 'dead') { // čím černý odpověděl a proč to dál nejde; na telefonu je důvod jen na šachovnici
        const foe = (this.foeTold || []).join(' ');
        return { cls: 'dead', html: `${foe ? `<p class="k-foe">${foe}</p>` : ''}<p>${this.fate.t.startsWith('Svíčky') ? '' : '<b>Slepá ulička.</b> '}<span class="k-why">${this.fate.t}</span></p>` };
      }
      if (this.why) return { cls: 'why', html: `<p>${this.why.t}</p>` };
      if (this.sel >= 0 && this.state.board[this.sel]) return { cls: 'tip', html: `<p>${this.pieceTip(this.state.board[this.sel])}</p>` };
      if (this.beam) return { cls: 'ray', html: `<p>${this.beam.t}</p>` };
      // víc událostí najednou: jeden odstavec (krátké odstavce zbytečně berou řádky); u čtyř a víc vynecháme vlastní tah hráče
      if (this.told.length) return { cls: 'told', html: (this.told.length > 3 ? [this.told.slice(1).join(' ')] : this.told.length > 2 ? [this.told.join(' ')] : this.told).map((x) => `<p>${x}</p>`).join('') };
      return null;
    }

    renderStory() {
      const L = this.L;
      if (!L) return;
      const lv = L.lv, st = this.state_(), lines = this.lines(), n = this.latest();
      if (this.page >= lines.length) this.page = lines.length - 1;
      const news = !!n && (this.news || st === 'dead');
      word.dataset.st = st;
      word.classList.toggle('moved', L.past.length > 0);
      word.classList.toggle('news', news && st !== 'won');
      if (st === 'won') {
        const last = !LEVELS[this.i + 1] || LEVELS[this.i + 1].day !== lv.day;
        put(god, `<p class="say cur">${PRAISE}</p><p class="done">${lv.done}</p>${last ? `<p class="eve">Byl večer a bylo jitro, ${DAYS[lv.day - 1].eve}.</p>` : ''}`);
        put(now, '');
      } else {
        put(god, lines.map((x, i) => `<p class="say${i === this.page ? ' cur' : ''}${ACCENT.test(x.t) ? ' acc' : ''}" data-i="${i}">${x.t}</p>`).join(''));
        put(now, n ? n.html : '');
        now.className = 'now ' + (n ? n.cls : '');
      }
      put($('k-task'), lv.task);
      put($('k-habit'), habitOf(lv));
      const pages = lines.length + (n ? 1 : 0), cur = news ? lines.length : this.page;
      put($('k-dots'), st === 'play' && this.mode === 'one' && pages > 1
        ? Array.from({ length: pages }, (x, i) => `<i${i === cur ? ' class="on"' : ''}></i>`).join('') + `<b>${cur + 1 < lines.length ? '<em>číst dál</em> ' : ''}❯</b>` : '');
      this.squeeze();
    }

    // Vejde se celá řeč i se zprávou o tahu najednou? Když ne, ukazuje se vždy jen jedna věc a listuje se klepnutím.
    measure() {
      const lv = this.L.lv, keep = [god, now].map((el) => [el, el._html]);
      word.dataset.st = 'play';
      word.dataset.fit = 'all';
      word.classList.remove('news');
      put($('k-task'), lv.task);
      put($('k-habit'), habitOf(lv));
      put(god, lv.say.map((x) => `<p class="say">${x.t}</p>`).join(''));
      put(now, `<p>${'Černý Papež stojí v dosahu '.repeat(5)}</p>`);
      this.mode = over() ? 'one' : 'all';
      word.dataset.fit = this.mode;
      for (const [el, h] of keep) put(el, h || '');
    }

    // Když se text nevejde: nejdřív se složí to, co hráč už četl, pak se zmenší písmo a nakonec ustoupí méně důležitá věta, aby se žádná neusekla
    // (důvod slepé uličky je i na šachovnici, úkol se vrátí při listování, po výhře odejde závěrečný verš)
    squeeze() {
      word.classList.remove('tiny', 'lean', 'brief');
      if (over()) word.classList.add('lean');
      if (over()) word.classList.add('tiny');
      if (over()) word.classList.add('brief');
    }

    turnPage() {
      const lines = this.lines(), n = this.latest();
      if (this.L.status !== 'play' || lines.length + (n ? 1 : 0) < 2) return;
      if (this.news && n) { this.news = false; this.page = 0; } else if (this.page + 1 < lines.length) this.page++;
      else if (n) this.news = true; else this.page = 0;
      this.touched = false;
      this.renderStory();
      this.aim();
    }

    onWord(e) {
      if (this.state_() !== 'play') return;
      const p = e.target.closest('[data-i]');
      if (this.mode === 'all') {
        if (!p) return;
        this.page = +p.dataset.i;
        this.touched = false;
        this.tick += 0;
        this.renderStory();
        this.aim();
      } else this.turnPage();
    }

    // ---------- lišty, svíčky, ovládání ----------
    renderPlayers() {
      const L = this.L;
      if (!L) return;
      const lv = L.lv, d = DAYS[lv.day - 1], top = $('pl-top'), low = $('pl-bottom');
      top.className = 'player k-bar';
      put(top, `<span class="k-num">${ROMAN[lv.day]}</span><b class="k-title">${lv.title}</b><span class="k-day">${cap1(d.eve)}</span>${this.i + 1 < LEVELS.length ? '<button class="k-skip" type="button" data-do="skip">Přeskočit úlohu</button>' : ''}`);
      top.classList.toggle('won', this.state_() === 'won');
      low.className = 'player k-low';
      const orn = $('k-orn');
      if (orn._day !== lv.day) { orn._day = lv.day; orn.innerHTML = tail(lv.day) + seal(lv.day); }
      if (low._lv !== lv.id) {
        low._lv = lv.id;
        low._html = null;
        put(low, `<span class="k-cnds" role="img">${CANDLE.repeat(lv.moves)}</span><span class="k-habit2">${habitOf(lv)}</span>`);
      }
      const box = low.firstChild;
      box.setAttribute('aria-label', `Zbývá tahů: ${L.left}`);
      box.title = `Zbývá tahů: ${L.left}`;
      [...box.children].forEach((c, i) => c.classList.toggle('out', i >= L.left));
      this.renderDays();
    }

    renderControls() {
      const L = this.L;
      if (!L) return;
      const st = this.state_(), b = (k) => ctl.querySelector(`[data-do="${k}"]`), end = this.i + 1 >= LEVELS.length;
      ctl.dataset.st = st;
      b('undo').disabled = !L.canUndo;
      b('reset').disabled = !L.past.length;
      b('undo').classList.toggle('primary', st === 'dead');
      b('hint').disabled = L.status !== 'play';
      b('reach').hidden = st === 'won' || !this.state.board.some((p) => p && p.t === 'R');
      b('reach').classList.toggle('on', this.reach);
      b('undo').hidden = b('hint').hidden = st === 'won';
      b('skip').hidden = st === 'won' || end;
      ctl.classList.toggle('few', b('reach').hidden && st !== 'won');
      b('next').hidden = st !== 'won';
      b('next').querySelector('.lg').textContent = end ? 'Zahrát první partii' : 'Dál';
      b('next').querySelector('.sm').textContent = end ? 'První partie' : 'Dál';
      b('home').hidden = !(st === 'won' && end);
      ctl.classList.toggle('fin', st === 'won' && end);
      this.renderFate();
    }

    // Slepá ulička přímo na šachovnici: pruh u okraje, kde stojí méně figurek, s cestou zpět
    renderFate() {
      const frame = $('board').parentNode;
      let el = frame.querySelector('.k-fate');
      if (this.state_() !== 'dead' || !this.fate) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement('div');
        el.className = 'k-fate';
        el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) this.run(b.dataset.do); });
        el.addEventListener('pointerdown', (e) => e.stopPropagation());
        frame.appendChild(el);
      }
      const talk = (this.fate.at || []).map(E.sqIndex); // o kom důvod mluví, toho pruh nesmí zakrýt
      const row = (r) => this.state.board.filter((p, i) => p && (i >> 3) === r).length + 9 * talk.filter((i) => (i >> 3) === r).length, w = this.view.orient === 'w';
      const up = 3 * row(w ? 7 : 0) + row(w ? 6 : 1), low = 3 * row(w ? 0 : 7) + row(w ? 1 : 6); // pruh zakryje hlavně krajní řadu
      el.classList.toggle('k-up', up < low); // ne „top“: to je lišta kampaně
      const t = this.fate.t, head = t.startsWith('Svíčky') ? '' : '<b>Slepá ulička.</b> ';
      put(el, `<p>${head}${t}</p><div class="row">${this.L.canUndo ? btn('undo', 'Vrátit tah', 'Zpět', 'primary') : ''}${btn('reset', 'Znovu', 'Znovu')}</div>`);
    }

    // ---------- mapa dnů ----------
    renderDays() {
      const cur = this.L.lv.day, v = this.viewDay, of = (n) => LEVELS.filter((l) => l.day === n);
      days.querySelectorAll('[data-day]').forEach((w) => {
        const n = +w.dataset.day, k = of(n).filter((l) => done.has(l.id)).length;
        w.classList.toggle('lit', k === of(n).length);
        w.classList.toggle('part', k > 0 && k < of(n).length);
        w.classList.toggle('cur', n === cur);
        w.classList.toggle('view', n === v);
      });
      const d = DAYS[v - 1];
      put($('k-dname'), `${cap1(d.eve)} <i>·</i> ${d.name}`);
      put($('k-motto'), d.motto);
      put($('k-lvls'), of(v).map((l, i) => `<li><button type="button" data-lv="${l.id}" title="${l.title}" class="${done.has(l.id) ? 'done' : ''}${l.id === this.L.lv.id ? ' cur' : ''}"><b>${i + 1}</b><span>${l.title}</span></button></li>`).join(''));
    }

    openDays(on = !days.classList.contains('open')) {
      if (on) { this.viewDay = this.L.lv.day; this.renderDays(); }
      days.classList.toggle('open', on);
    }

    onDays(e) {
      const w = e.target.closest('[data-day]'), l = e.target.closest('[data-lv]');
      if (w) { this.viewDay = +w.dataset.day; this.renderDays(); } else if (l) this.load(indexOf(l.dataset.lv));
    }
  }

  game.hidden = false;
  if (document.fonts) await Promise.race([document.fonts.load('16px "EB Garamond"', 'ěščř'), new Promise((r) => setTimeout(r, 1200))]).catch(() => {}); // měří se skutečným písmem
  const g = new Campaign();
  window.__game = g;
  let i = indexOf(at);
  if (i < 0) i = indexOf(save.at);
  if (i < 0 || (done.has(LEVELS[i].id) && done.size < LEVELS.length && indexOf(at) < 0)) i = Math.max(0, firstOpen(Math.max(0, i)));
  if (i === 0 && !done.size) g.genesis(); else g.load(i);
}
