// Schizma – hádanka kolem dveří: co hráč našel, co odemkl a co zapálil.
// Celý stav leží pod jediným klíčem úložiště. Vývojářské menu (js/dev.js) ho proto umí vrátit na začátek,
// aniž by se dotklo partií, výuky nebo zásluh. V aplikaci o hádance nikde nic nestojí.
import { keysSVG, silverSVG, goldLeftSVG, coalSVG, heartSVG } from './items.js?v=71';
import { sfx, unlock } from './sound.js?v=71';

// Předměty a věta, která se pod nimi ukáže při nálezu: jen malá nápověda, odkud jsou nebo kam patří
export const THINGS = {
  klice: { line: 'Kde se dva dělí o jedno…', land: () => sfx.jingle(0) },
  uhlik: { line: 'Tu vzal anděl kadidelnici, nahrnul do ní oheň z oltáře…', from: 'Zj 8,5', land: () => sfx.kindle() },
  srdce: { line: 'Zřítila se z nebe veliká hvězda hořící jako pochodeň.', from: 'Zj 8,10', land: () => sfx.heart(1) },
};
// Vpravo odemyká zlatý klíč (dvere) a do relikviáře patří srdce (ohen); vlevo stříbrný (leve) a do kadidelnice uhlík (dym).
// Když vlevo lebky hledí tak, jak míří trny na koruně vpravo, otevře se schodiště (schody).
// Co bez čeho nemůže být: odemčené dveře bez klíčů, oheň bez toho, co ho rozdělalo, schodiště bez světla.
const NEEDS = { dvere: 'klice', leve: 'klice', ohen: 'srdce', dym: 'uhlik', schody: 'dym' };
export const PARTS = [...Object.keys(THINGS), ...Object.keys(NEEDS)];

// Do verze 69 dával uhlík Serafín a za výuku byla lucerna. Kdo je má, dostane místo nich srdce a uhlík a uvidí je jako nový nález.
// Oheň v pravé místnosti tehdy rozdělal uhlík; srdcem si ji hráč rozsvítí sám.
const NOW = 2;
export function upgrade(d) {
  if (d.v === NOW) return d;
  const { uhlik, lucerna, ohen, nove, ...rest } = d, out = { ...rest, v: NOW };
  if (uhlik) out.srdce = uhlik;
  if (lucerna) out.uhlik = lucerna;
  const fresh = [...(Array.isArray(nove) && nove.includes('klice') && d.klice ? ['klice'] : []), ...(lucerna ? ['uhlik'] : []), ...(uhlik ? ['srdce'] : [])];
  if (fresh.length) out.nove = fresh;
  return out;
}

// ---------- stav ----------
// { klice, uhlik, srdce, dvere, leve, ohen, dym, schody: čas, kdy se to stalo; nove: předměty, které hráč ještě neviděl; drive: dřívější partie už se prošly; v: podoba záznamu }
export function progress(store, key) {
  const read = () => { const d = store.get(key); return d && typeof d === 'object' && !Array.isArray(d) ? upgrade(d) : { v: NOW }; };
  const subs = [];
  const write = (d) => { store.set(key, d); for (const f of [...subs]) f(); };
  const put = (d, id, on, fresh) => {
    if (on) {
      if (NEEDS[id]) put(d, NEEDS[id], true, false);
      if (!d[id] && fresh) d.nove = [...(d.nove || []), id];
      d[id] = d[id] || Date.now();
    } else {
      delete d[id];
      d.nove = (d.nove || []).filter((x) => x !== id);
      for (const [k, need] of Object.entries(NEEDS)) if (need === id && d[k]) put(d, k, false);
    }
  };
  return {
    has: (id) => !!read()[id],
    set(id, on = true, fresh = false) { const d = read(); if (!!d[id] === !!on) return false; put(d, id, on, fresh); write(d); return true; },
    unseen: () => (Array.isArray(read().nove) ? read().nove : []).filter((id) => THINGS[id]),
    seen(id) { const d = read(); d.nove = (d.nove || []).filter((x) => x !== id); write(d); },
    again(id) { const d = read(); if (!d[id]) return; d.nove = [...(d.nove || []).filter((x) => x !== id), id]; write(d); },
    // jednou: předměty za to, co hráč dokázal, než hádanka vznikla
    catchUp(ids) { const d = read(); if (d.drive) return false; d.drive = 1; for (const id of ids) put(d, id, true, true); write(d); return ids.length > 0; },
    // na začátek; dřívější partie se podruhé neprocházejí, jinak by se předměty hned vrátily
    reset() { write({ drive: 1, v: NOW }); },
    onChange(f) { subs.push(f); return () => { const i = subs.indexOf(f); if (i >= 0) subs.splice(i, 1); }; },
  };
}

// ---------- společné kousky ----------
const sheets = {};
export const sheet = (name) => sheets[name] || (sheets[name] = new Promise((done) => {
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = new URL(`../css/${name}.css?v=71`, import.meta.url).href;
  l.onload = l.onerror = done;
  document.head.appendChild(l);
}));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Tma přes celou obrazovku; svíčky na úvodu v ní ukazují i klatbu
let dark = null;
export const curtain = {
  get el() {
    if (!dark) {
      dark = document.createElement('div');
      dark.className = 'cd-dark';
      dark.hidden = true;
      document.body.appendChild(dark);
    }
    return dark;
  },
  draw(html, cls) {
    const d = this.el;
    d.className = 'cd-dark ' + cls;
    d.innerHTML = html;
    d.hidden = false;
    void d.offsetWidth;
    d.classList.add('on');
  },
  lift() { this.el.classList.remove('on'); },
  hide() { this.el.hidden = true; },
  // Tma trvá, dokud hráč něco neudělá. První klepnutí nebo klávesa ji jen rozptýlí.
  touched: () => new Promise((done) => {
    const go = (e) => {
      if (e.type === 'keydown' && /^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
      if (e.type === 'click') { e.preventDefault(); e.stopPropagation(); } // klávesy (F5, Tab…) fungují dál
      document.removeEventListener('click', go, true);
      document.removeEventListener('keydown', go, true);
      done();
    };
    document.addEventListener('click', go, true);
    document.addEventListener('keydown', go, true);
  }),
};

export function setupPuzzle({ store, key, calmMotion }) {
  const quest = progress(store, key);
  const art = (id) => (id === 'klice' ? (quest.has('dvere') ? silverSVG() : quest.has('leve') ? goldLeftSVG() : keysSVG()) : id === 'uhlik' ? coalSVG() : heartSVG());

  // ---------- roh ----------
  // Nalezené předměty: na počítači v pravém dolním rohu okna, na telefonu vpravo v mezeře nad patičkou, kde nic nezakryjí (layout.css).
  // Použité zmizí: klíče zůstaly v zámcích, uhlík doutná v kadidelnici a srdce hoří v relikviáři.
  const spent = { klice: () => quest.has('dvere') && quest.has('leve'), uhlik: () => quest.has('dym'), srdce: () => quest.has('ohen') };
  const inHand = () => Object.keys(THINGS).filter((id) => quest.has(id) && !spent[id]());
  let bag = null;
  const place = (id) => bag && bag.querySelector(`[data-t="${id}"]`);
  function corner() {
    const list = inHand(), foot = document.querySelector('footer.foot');
    if (!bag) {
      bag = document.createElement('div');
      bag.className = 'bag';
      bag.id = 'bag';
      bag.setAttribute('aria-hidden', 'true');
    }
    const away = [...bag.querySelectorAll('.away')].map((e) => e.dataset.t); // co se zrovna nese do rohu, tam ještě není
    bag.innerHTML = list.map((id) => `<span data-t="${id}"${away.includes(id) ? ' class="away"' : ''}>${art(id)}</span>`).join('');
    foot.classList.toggle('kept', list.length > 0);
    if (list.length) foot.appendChild(bag); else bag.remove();
  }
  quest.onChange(corner);
  corner();

  // Velký předmět ze tmy doletí na své místo v rohu
  async function settle(big, id) {
    const small = place(id), calm = calmMotion();
    if (!small) { big.remove(); return; }
    const from = big.getBoundingClientRect();
    small.classList.add('away');
    small.scrollIntoView({ block: 'nearest' }); // na malém telefonu je roh až pod ohybem stránky
    const to = small.getBoundingClientRect(), gap = big.cloneNode(false); // prázdné místo, aby se text pod předmětem nehnul
    gap.style.cssText = `height:${from.height}px;visibility:hidden`;
    big.replaceWith(gap);
    document.body.appendChild(big);
    big.className = 'bag-fly';
    big.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px`;
    const end = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
    try {
      if (calm || !to.width || !from.width) await big.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished;
      else await big.animate([{ transform: 'none' }, { transform: end }], { duration: 1200, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' }).finished;
    } catch (e) { /* bez animace se předmět v rohu prostě objeví */ }
    const now = place(id); // roh se mezitím mohl překreslit
    if (now) now.classList.remove('away');
    big.remove();
    THINGS[id].land();
  }

  // ---------- nález ----------
  // Ve tmě se ukáže předmět a pod ním věta; po klepnutí tma zmizí a předmět zůstane v rohu.
  // `then` je druhá věta, která zazní, než tma zmizí (na úvodu se pak znovu rozhoří svíčky).
  async function reveal(id, then = '') {
    await sheet('puzzle');
    const t = THINGS[id];
    if (place(id)) place(id).classList.add('away');
    curtain.draw(`<div class="cd-thing">${art(id)}</div><p>${t.line}${t.from ? `<small>${t.from}</small>` : ''}</p>`, 'teneb');
    unlock();
    sfx.sede(0.3);
    await wait(calmMotion() ? 60 : 1500);
    await curtain.touched();
    unlock();
    quest.seen(id);
    curtain.el.querySelector('p').classList.add('gone');
    if (then) {
      curtain.el.insertAdjacentHTML('beforeend', `<p class="fiat">${then}</p>`);
      await wait(calmMotion() ? 60 : 1100);
    }
    settle(curtain.el.querySelector('.cd-thing'), id);
    curtain.lift();
  }

  // Předměty, které hráč dostal a ještě neviděl, se ukážou jeden po druhém, jakmile na ně nic nečeká (otevřené okno, skrytá stránka)
  let showing = false;
  async function present(after = 0) {
    if (showing || !quest.unseen().length) return;
    showing = true;
    await wait(after);
    for (let id; (id = quest.unseen()[0]);) {
      while (document.hidden || document.querySelector('dialog[open]') || !curtain.el.hidden) await wait(300);
      if (!quest.unseen().includes(id)) continue;
      await reveal(id);
      await wait(calmMotion() ? 60 : 900);
      curtain.hide();
      await wait(500);
    }
    showing = false;
  }

  return {
    ...quest, art, inHand, reveal, present,
    // hráč něco dokázal: předmět se zapíše hned, ukáže se za `after` ms
    gain(id, after = 0) { if (quest.set(id, true, true)) { const e = place(id); if (e) e.classList.add('away'); present(after); } },
  };
}

// ---------- vývojářské menu ----------
// Otevře ho slovo napsané na klávesnici, na telefonu několikeré klepnutí na patičku
export function listen(open, { word = 'klicnik', taps = 7 } = {}) {
  let typed = '', n = 0, last = 0;
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.key.length !== 1 || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
    typed = (typed + e.key.toLowerCase().normalize('NFD')[0]).slice(-word.length); // platí i s háčky a čárkami
    if (typed === word) { typed = ''; open(); }
  });
  document.querySelector('footer.foot').addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    n = e.timeStamp - last < 700 ? n + 1 : 1;
    last = e.timeStamp;
    if (n >= taps) { n = 0; open(); }
  });
}
