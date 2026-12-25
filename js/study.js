// Schizma – pomoc v partii proti stroji (Rada) a rozbor dohrané partie. Počítá rádce (mind.js), tady je jen to, co je vidět.
import * as E from './engine.js?v=67';
import * as Mind from './mind.js?v=67';
import { NAME, ACC } from './narrate.js?v=67';

const WITH = { P: 'Poutníkem', N: 'Misionářem', C: 'Křižákem', B: 'Kardinálem', Q: 'Inkvizitorem', K: 'Papežem', R: 'Hranicí' };
const OF = { w: 'bílého', b: 'černého' };
const pct = (v) => Math.round(v * 100);
const HIGH = 74, TOP = 18; // výška grafu; nahoře je pruh s čísly zlomů
const KEY_ARROW = '<svg class="st-key" viewBox="0 0 16 10" aria-hidden="true"><path d="M1 3.8H9V1L15 5L9 9V6.2H1Z"/></svg>'; // tatáž šipka jako na desce

// akce → pole odkud a kam (konkláve má jen cíl)
const squares = (a) => (a[0] === '@' ? { to: E.sqIndex(a.slice(1)) } : { from: E.sqIndex(a.slice(0, 2)), to: E.sqIndex(a.slice(2, 4)) });
// Šipka tahu; Hranice, kterou má tah rozpálit, se k ní zakroužkuje
const marks = (a, cls) => [{ ...squares(a), cls }, ...(a.includes('>') ? [{ to: E.sqIndex(a.slice(-2)), cls }] : [])];

// Číslo tahu ke každé akci, stejné jako v zápisu: po sobě jdoucí akce jedné barvy (tah a konkláve) patří k sobě
export function moveNumbers(colors) {
  let n = 0, full = true, last = null;
  return colors.map((c) => {
    if (c !== last) { if (c === 'w' || full) { n++; full = c === 'b'; } else full = true; last = c; }
    return n;
  });
}

export class Study {
  constructor(game, { $, toast }) {
    this.g = game; this.$ = $; this.toast = toast;
    this.tip = null;    // { n, a, full } rada pro pozici po n akcích: nejdřív jen figurka, pak celý tah
    this.asking = false;
    this.run = null;    // rozbor, který patří k právě zobrazené partii: { key: její tahy }
    this.data = null;   // hotový rozbor
    this.part = null;   // 0–1, dokud se počítá
    this.folded = false; // hotový rozbor hráč skryl, aby zase viděl zápis tahů
    const el = $('study');
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-turn]'); if (b) this.g.showPly(this.data.turns[+b.dataset.turn].ply); });
    el.addEventListener('pointermove', (e) => this.point(e));
    el.addEventListener('pointerleave', () => this.read(null));
    if (window.ResizeObserver) new ResizeObserver(() => { if (this.data && el.clientWidth && el.clientWidth !== this.width) { this.draw(); this.mark(); } }).observe(el);
  }

  // ---------- rada ----------
  current() { return this.tip && this.tip.n === this.g.actions.length && this.g.viewPly == null && !this.g.result() ? this.tip : null; }

  async advise() {
    const g = this.g, n = g.actions.length, now = this.current();
    if (g.canAct()) g.closeOverlay(); // rada se ukazuje na desce, výzva ke konkláve by ji zakryla
    if (now) { now.full = true; g.refreshPanels(); return; }
    if (this.asking || !g.canAct()) return;
    this.asking = true;
    g.refreshPanels();
    let a = null;
    try { a = (await Mind.best(g.actions.slice())).action; } catch (e) { // starší prohlížeč nebo výpadek: poradí aspoň soupeřův stroj naplno
      const r = await g.aiCall({ type: 'move', level: 4 }).catch(() => null);
      a = r && r.ok ? r.action : null;
    }
    this.asking = false;
    if (a && g.actions.length === n) this.tip = { n, a, full: a[0] === '@' };
    else if (!a) this.toast('Rádce teď neodpovídá. Zkus to za chvíli.');
    g.refreshPanels();
  }

  words() {
    if (this.asking) return 'Rádce přemýšlí…';
    const t = this.current();
    if (!t) return '';
    if (t.a[0] === '@') return `Rada: zvol Kardinála na <b>${t.a.slice(1)}</b>.`;
    const [, from, to, promo, , heat] = t.a.match(/^(..)(..)([qbn]?)(>(..))?$/), p = this.g.state.board[E.sqIndex(from)];
    if (!t.full) return `Rada: táhni <b>${WITH[p.t]} z ${from}</b>.`;
    const into = promo === 'n' && this.g.state.crusade[p.c] ? 'C' : promo.toUpperCase();
    return `Rada: <b>${NAME[p.t]} ${from}–${to}</b>${promo ? `, proměna v ${ACC[into]}` : ''}${heat ? `, rozpálit Hranici na ${heat}` : ''}.`;
  }

  // ---------- rozbor ----------
  get shown() { return this.part != null || (!!this.data && !this.folded); }

  toggle() { if (this.shown && this.data) { this.folded = true; this.g.refreshPanels(); } else this.open(); }

  async open() {
    const g = this.g;
    if (this.part != null) return;
    this.folded = false;
    if (this.data) { g.refreshPanels(); return; }
    const run = this.run = { key: g.actions.join(' ') };
    this.part = 0;
    g.refreshPanels();
    const el = this.$('study'), show = () => { if (innerWidth <= 900 && !el.hidden) el.scrollIntoView({ block: 'end', behavior: 'smooth' }); }; // na telefonu tak, aby byla vidět i deska
    show();
    try {
      const r = await Mind.review(g.actions.slice(), ({ part }) => { if (this.run !== run) return; this.part = part; const b = el.querySelector('.st-bar i'); if (b) b.style.width = `${pct(part)}%`; });
      if (this.run !== run) return;
      this.no = moveNumbers(g.hist.map((h) => h.color));
      this.turns = r.turns.map((t) => ({ ...t, better: this.html(t) }));
      this.data = r;
    } catch (e) {
      if (this.run !== run) return;
      this.toast(e.old ? 'Rozbor potřebuje novější prohlížeč.' : 'Rádce se nepodařilo stáhnout. Zkus to znovu.', 5000);
    }
    this.part = null;
    g.refreshPanels();
    if (this.data) show();
  }

  close() { if (this.part != null) Mind.stop(); this.run = this.data = this.part = this.tip = null; } // partie pokračuje (vrácený tah)

  html(t) { // lepší tah zapsaný stejně jako v seznamu tahů
    const before = t.ply ? this.g.hist[t.ply - 1].after : E.initialState();
    return this.g.moveHTML({ a: t.best, events: E.applyAction(before, t.best).events });
  }

  // Tvůj 12. tah, Soupeřův 12. tah, v partii bez vlastní barvy 12. tah bílého
  whose(ply) { const c = this.g.hist[ply].color, n = `${this.no[ply]}. tah`; return !this.g.me ? `${n} ${OF[c]}` : `${c === this.g.me ? 'Tvůj' : 'Soupeřův'} ${n}`; }

  // šance hráče, o kterého jde: moje, jinak bílého
  mine(v) { return this.g.me === 'b' ? 1 - v : v; }

  render() {
    const el = this.$('study'), g = this.g;
    if (this.run && this.run.key !== g.actions.join(' ')) this.close(); // dorazily další tahy (pozdní zpráva od soupeře)
    el.hidden = !this.shown;
    if (el.hidden) { if (this.drawn || this.part == null) el.textContent = ''; this.drawn = null; return; }
    if (!this.data) {
      if (!el.querySelector('.st-bar')) el.innerHTML = '<div class="st-head"><b>Rozbor partie</b></div><p class="st-note">Rádce prochází partii tah po tahu.</p><div class="st-bar"><i></i></div>';
      return;
    }
    if (this.drawn !== this.data) this.draw();
    this.mark();
  }

  // zlom, jehož pozice je právě na desce, a svislice v grafu
  mark() {
    const g = this.g, k = g.viewPly == null ? g.hist.length : g.viewPly;
    this.$('study').querySelectorAll('button[data-turn]').forEach((b) => b.setAttribute('aria-pressed', String(this.turns[+b.dataset.turn].ply === k)));
    this.read(null);
  }

  draw() {
    const el = this.$('study'), g = this.g, { p } = this.data, n = p.length - 1;
    this.drawn = this.data;
    this.width = el.clientWidth;
    const W = Math.max(120, el.clientWidth), x = (i) => (i / n) * W, y = (v) => TOP + 2 + (1 - v) * (HIGH - TOP - 4), pts = p.map((v, i) => `${x(i).toFixed(1)} ${y(this.mine(v)).toFixed(1)}`);
    // čísla zlomů stojí v pruhu nad grafem a tenkou čarou ukazují na místo; blízká se rozestoupí
    const at = this.turns.map((t) => x(t.ply + 1)), pos = at.slice();
    for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + 18);
    for (let i = pos.length - 1, max = W - 8; i >= 0; i--, max -= 18) pos[i] = Math.max(8 + 18 * i, Math.min(pos[i], max));
    const dots = this.turns.map((t, i) => `<g class="st-dot" data-turn="${i}"><path d="M${pos[i].toFixed(1)} 8L${at[i].toFixed(1)} ${y(this.mine(t.to)).toFixed(1)}"/><circle cx="${pos[i].toFixed(1)}" cy="8" r="7"/><text x="${pos[i].toFixed(1)}" y="11.6">${i + 1}</text></g>`).join('');
    const key = (cls, move) => `<span class="mv ${cls}">${KEY_ARROW}${move}</span>`;
    const rows = this.turns.map((t, i) => `<li><button type="button" data-turn="${i}" aria-pressed="false"><i>${i + 1}</i><span class="st-row"><b>${this.whose(t.ply)}</b><small>${pct(this.mine(t.from))} % → ${pct(this.mine(t.to))} %</small></span>`
      + `<span class="st-row">${key('bad', g.moveHTML(g.hist[t.ply]))}<span>lepší ${key('good', t.better)}</span></span></button></li>`).join('');
    el.innerHTML = `<div class="st-head"><b>${g.me ? 'Tvoje šance na výhru' : 'Šance bílého na výhru'}</b><span class="st-read"></span></div>`
      + `<svg class="st-graph" width="${W}" height="${HIGH}" viewBox="0 0 ${W} ${HIGH}" role="img" aria-label="Průběh šancí na výhru. Zlomy partie jsou vypsané pod grafem.">`
      + `<path class="st-area" d="M0 ${HIGH}L${pts.join('L')}L${W} ${HIGH}Z"/><path class="st-half" d="M0 ${y(0.5)}H${W}"/><text class="st-lab" x="${W - 2}" y="${y(0.5) - 3}">50 %</text>`
      + `<path class="st-line" d="M${pts.join('L')}"/><path class="st-now" d=""/><path class="st-hover" d=""/>${dots}</svg>`
      + (rows ? `<ol class="st-turns">${rows}</ol>` : '<p class="st-note">Žádný jednotlivý tah partii nezlomil, rozhodlo se postupně.</p>');
    el.parentNode.style.setProperty('--zlomy', Math.max(1, this.turns.length));
    el.querySelector('.st-graph').onclick = (e) => { if (!e.target.closest('[data-turn]')) g.showPly(this.at(e)); };
  }

  at(e) { const r = this.$('study').querySelector('.st-graph').getBoundingClientRect(), n = this.data.p.length - 1; return Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n))); }
  point(e) { if (this.data && e.target.closest('.st-graph')) this.read(this.at(e)); else if (this.data) this.read(null); }

  // odečet nad grafem: pozice pod ukazatelem, jinak ta, která je právě na desce
  read(i) {
    const el = this.$('study'), out = el.querySelector('.st-read');
    if (!out || !this.data) return;
    const { p } = this.data, n = p.length - 1, cur = this.g.viewPly == null ? n : this.g.viewPly, k = i == null ? cur : i, W = this.width, line = (j) => `M${((j / n) * W).toFixed(1)} ${TOP}V${HIGH}`;
    out.textContent = `${k ? this.whose(k - 1) : 'Na začátku'}: ${pct(this.mine(p[k]))} %`;
    el.querySelector('.st-now').setAttribute('d', line(Math.min(cur, n)));
    el.querySelector('.st-hover').setAttribute('d', i == null || i === cur ? '' : line(i));
  }

  // ---------- šipky na desce ----------
  arrows() {
    const g = this.g, tip = this.current();
    if (tip) return tip.full ? marks(tip.a, 'good') : [{ to: squares(tip.a).from, cls: 'good' }];
    const t = this.shown && this.data && g.viewPly != null && this.data.turns.find((x) => x.ply === g.viewPly);
    return t ? [...marks(g.actions[t.ply], 'bad'), ...marks(t.best, 'good')] : [];
  }
}
