// Schizma – aplikace (lobby, deska, online hra)
import * as E from './engine.js?v=81';
import { pieceSVG, CHIP_SVG, HEAT_SVG, CRUSADE_CHIP_SVG, ICON } from './pieces.js?v=81';
import { FX } from './fx.js?v=81';
import { Channel, newRoomId, clientId, ROOM_RE } from './net.js?v=81';
import { setupSeek } from './seek.js?v=81';
import { Study } from './study.js?v=81'; // rada proti stroji a rozbor partie
import * as Lim from './limit.js?v=81';
import { trim } from './signs.js?v=81';
import { RULES_HTML } from './rules.js?v=81';
import { sfx, playEvents, prepare, unlock, tap, isMuted, setMuted, getCtx } from './sound.js?v=81';
import { MusicPlayer } from './music.js?v=81';

const music = new MusicPlayer(getCtx);
import { LEVELS, loadModel } from './ai.js?v=81';
import { narrate, NAME, PLAYER } from './narrate.js?v=81';

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* úložiště nedostupné */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* nic */ } },
};
const other = E.other;
const SIDE = { w: 'bílé', b: 'černé' };
const colorsOf = (acts) => { let s = E.initialState(); return acts.map((a) => { const c = s.turn; s = E.applyAction(s, a).state; return c; }); };
const QUICK = ['Dobrý tah!', 'Kaj se!', 'Ignis!', 'Deus vult!', 'ViniKAJÍCNĚ!'];
const POLITE = ['Zdravím!', ...QUICK, 'Chvilku…', 'Díky za hru!']; // s náhodným hráčem jen tyhle věty, nic vlastního
const SIDE_HR = { w: 'Bílé', b: 'Černé' };
const ACTION_RE = /^([a-h][1-8][a-h][1-8][qbn]?(>[a-h][1-8])?|@[a-h][1-8])$/;
const KEY = 'sz2-';
const CAMPAIGN = 39; // počet úloh kampaně (hlídá test)
const inqWord = (n) => (n >= 1 && n <= 4 ? 'inkvizice' : 'inkvizic');
const mini = (t, c) => `<span class="mini ${c}">${pieceSVG(t)}</span>`;
// Znamení druhu braní: v rohu cílového pole i v zápisu tahů (Svedení žádné nemá)
const CAP_ICON = { penance: ICON.blood, burn: ICON.fire, execute: ICON.fire, crusade: ICON.sword, inquisition: ICON.seal, ambush: ICON.sword };
let params = new URLSearchParams(location.hash.slice(1));

const INFO = {
  K: 'Papež – táhne o 1 pole. Soupeřovu figurku smí odstranit jen Upálením (cíl v dosahu jeho Hranice) a sám padne jen Upálením v dosahu soupeřovy Hranice – Poutník ho neodstraní nikdy. Pokání nepropadá. Zpovídá všechny (i diagonálně). Ohrožuje-li ho soupeřův Křižák skokem jezdce, je v Zajetí: nesmí se pohnout ani zpovídat.',
  Q: 'Inkvizitor – má odpustky a nikdy nepropadá Pokání. V dosahu Hranice upaluje. Mimo dosah zahájí Inkvizici: dostane červený žeton a nesmí brát, dokud nedojde vedle své Hranice – žeton se pak přesune pod ni a její Žár stoupne na 2. úroveň (maximum; u dvou Hranic si vybereš).',
  R: 'Hranice – nebere a nelze ji odstranit. Skáče na volné pole v poloměru svého Žáru (1–2). Soupeřovy figurky v jejím dosahu lze upálit bez Pokání (neplatí pro Poutníky).',
  B: 'Kardinál – zpovídá Poutníky a Misionáře (jen vodorovně a svisle), sám se zpovídá u Papeže. Bezúhonný Kardinál padne jen Upálením a může být zvolen Papežem. Ohrožuje-li ho soupeřův Křižák skokem jezdce, je v Zajetí.',
  N: 'Misionář – táhne jako jezdec, po zabití mimo dosah Hranice propadá Pokání. Zpověď u Kardinála nebo Papeže. Když strana přijde o posledního Kardinála nebo Inkvizitora, stane se Křižákem.',
  C: 'Křižák – táhne jako jezdec a díky papežskému odpustku nikdy nepropadá Pokání. Papeže a bezúhonného Kardinála smí jen upálit (v dosahu Hranice); ohrožuje-li je skokem jezdce, drží je v Zajetí.',
  P: 'Poutník – smí kdykoliv o 1 nebo 2 pole vpřed. Nikdy neupaluje: každé Krveprolití znamená Pokání (kromě Svedení a přepadení Inkvizitora). Papeže ani bezúhonného Kardinála odstranit nesmí. Zpověď u Kardinála nebo Papeže.',
};
const PEN_INFO = {
  P: 'Kaje se – nesmí brát (Svedení en passant ale smí), dokud nestojí vodorovně či svisle vedle Kardinála nebo kdekoliv vedle Papeže.',
  N: 'Kaje se – nesmí brát, dokud nestojí vodorovně či svisle vedle Kardinála nebo kdekoliv vedle Papeže.',
  Q: 'Probíhá Inkvizice – nesmí brát, dokud nestojí vedle své Hranice (i diagonálně).',
  B: 'Kaje se – přišel o imunitu (padne i běžným zabitím), nesmí brát a nemůže být zvolen Papežem, dokud se nevyzpovídá u Papeže.',
};

let toastTimer = null;
function toast(msg, ms = 3200) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), ms);
}

// ---------------- Zásluhy (achievementy) ----------------
// Moduly se stahují až po spuštění stránky; když se nestáhnou, hra běží dál bez nich.
const MERITS_KEY = KEY + 'zasluhy';
let meritMods = null, merits = null; // příslib a hotové moduly { M, U }
const loadMerits = () => {
  if (!meritMods) meritMods = Promise.all([import('./merits.js?v=81'), import('./merits-ui.js?v=81')]).then(([M, U]) => (merits = { M, U })).catch(() => (meritMods = null));
  return meritMods;
};
let openBook = () => {}; // openBook('partie' | 'zasluhy', zásluha, na které se má otevřít), nastaví setupHistory
const MERIT_SHOW = { onShow: () => sfx.seal(), onOpen: (id) => openBook('zasluhy', id) };
const awardMerit = (id, after = 0) => loadMerits().then((x) => { if (x) x.U.announce(x.M.award(store, MERITS_KEY, id), { after, ...MERIT_SHOW }); });
const campaignDone = () => { const k = store.get(KEY + 'kampan') || {}; return { done: (k.done || []).length, all: k.all || CAMPAIGN }; };

// Na úvodu: poprvé se dopočítají partie, které už v Kronice jsou; dokončená výuka se kontroluje pokaždé
async function pastMerits() {
  const x = await loadMerits(), c = campaignDone(), whole = c.done >= c.all;
  if (!x) return;
  const old = ['Misionář', 'Kardinál', 'Inkvizitor', 'Papež']; // tak se úrovně jmenovaly do 30. 11. 2026
  const level = (desc) => +Object.keys(LEVELS).find((l) => desc.includes(`(${LEVELS[l].name})`) || desc.includes(`(${old[l - 1]})`)) || 0;
  const n = await x.M.past(store, MERITS_KEY, store.get(KEY + 'archive') || [], level, whole ? ['sedmy'] : []);
  if (n) x.U.summary(n, { after: 900, ...MERIT_SHOW }); else if (whole) awardMerit('sedmy', 900);
}

// ---------------- Hádanka kolem dveří ----------------
// Klíče dají svíčky na úvodu, žhavý uhlík dokončená výuka a své srdce Serafín poražený bez Rady a vrácených tahů. Stav, roh s předměty a nálezy má js/puzzle.js.
let questMod = null;
const loadQuest = () => {
  if (!questMod) questMod = import('./puzzle.js?v=81').then((m) => {
    const quest = m.setupPuzzle({ store, key: KEY + 'hadanka', calmMotion });
    m.listen(() => import('./dev.js?v=81').then((d) => d.openMenu({ quest, calmMotion })).catch(() => {}));
    return quest;
  }).catch(() => (questMod = null));
  return questMod;
};
const gainThing = (id, after) => loadQuest().then((q) => { if (q) q.gain(id, after); });
// Kdo Serafína porazil nebo výuku dokončil dřív, než předměty vznikly, dostane je při první návštěvě úvodu
async function pastThings() {
  const q = await loadQuest(), c = campaignDone();
  if (!q) return;
  const beaten = (store.get(KEY + 'archive') || []).some((x) => x && x.kind === 'ai' && !x.help && /\(Serafín/.test(x.desc) && x.res && x.res.winner === x.me) || (store.get(MERITS_KEY) || {}).andel >= 4;
  q.catchUp([...(c.done >= c.all ? ['uhlik'] : []), ...(beaten ? ['srdce'] : [])]);
  q.present(1400);
}

// ---------------- Svitky (Kodex a Kronika) ----------------
// Otevření: svitek se rozvine od středu nahoru i dolů (CSS animace). Zavření: nejdřív se sroluje, pak se dialog zavře.
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rustle = (dlg, open) => (dlg.classList.contains('book') ? sfx.book : sfx.scroll)(open, calmMotion()); // zvuk knihy nebo svitku
function openScroll(dlg) {
  dlg.classList.remove('closing');
  if (dlg.open) return;
  rustle(dlg, true);
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
}
function closeScroll(dlg) {
  if (!dlg.open || dlg.classList.contains('closing')) return;
  const finish = () => {
    if (!dlg.classList.contains('closing')) return;
    dlg.classList.remove('closing');
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  };
  rustle(dlg, false);
  if (calmMotion()) { dlg.classList.add('closing'); finish(); return; }
  dlg.classList.add('closing');
  dlg.classList.remove('has-left');
  const sheet = dlg.querySelector('.rsheet, .bk');
  sheet.addEventListener('animationend', function done(e) {
    if (e.target !== sheet) return;
    sheet.removeEventListener('animationend', done);
    finish();
  });
  setTimeout(finish, 900);
}
function setupScroll(dlg, closeBtn) {
  closeBtn.onclick = () => closeScroll(dlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeScroll(dlg); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeScroll(dlg); });
}

// ---------------- Pravidla ----------------
function setupRules() {
  const dlg = $('rules');
  trim(); // lem na okraji Kodexu
  $('rules-body').innerHTML = RULES_HTML;
  const open = () => openScroll(dlg);
  $('btn-rules').onclick = open;
  $('btn-rules2').onclick = open;
  setupScroll(dlg, $('rules-close'));
}

// prapory na pozadí jdou strhnout (na úvodu i během hry)
function setupFlags() {
  document.querySelectorAll('.flag').forEach((b) => {
    if (b._flag) return;
    b._flag = true;
    tap(b, () => {
      if (b.classList.contains('torn')) return;
      b.classList.add('torn'); sfx.tear();
    });
  });
}

// Síť stroje (1,4 MB) se stáhne do mezipaměti, zatímco hráč vybírá barvu a sílu
let warmed = false;
function warmNet() {
  if (warmed) return;
  warmed = true;
  loadModel(new URL('../model/', import.meta.url).href).catch(() => { warmed = false; });
}

// ---------------- Lobby ----------------
let again = null; // co udělat, když se na úvod přichází podruhé: tlačítka už svoje obsluhy mají
let hush = () => {}; // hledání soupeře skončí, když hráč z úvodu odejde jinam
function showLobby() {
  $('lobby').hidden = false;
  if (again) return again();
  $('hero-pieces').innerHTML = ['P', 'N', 'B', 'K', 'Q', 'R', 'C'].map((t, i) => (t === 'R'
    ? `<span class="hp ${i % 2 ? 'b' : 'w'} hp-rook" data-heat="1"><span class="rflame"><i></i><i></i><i></i><i></i><i></i></span>${pieceSVG(t)}<span class="rfront"><i></i><i></i><i></i></span><span class="rembers"><u></u><b></b><b></b><b></b><b></b></span></span>`
    : `<span class="hp ${i % 2 ? 'b' : 'w'}">${pieceSVG(t)}</span>`)).join('');
  setupFlags();
  // hranice v úvodu hoří vždy; kliknutím se rozhoří na 2. úroveň Žáru
  const heroRook = document.querySelector('#hero-pieces .hp-rook');
  if (heroRook) tap(heroRook, () => {
    const up = heroRook.dataset.heat !== '2';
    heroRook.dataset.heat = up ? '2' : '1';
    if (up) sfx.heat(0, 2); else sfx.extinguish(0);
  });
  let color = 'w', flip = false;
  const seeking = params.has('nahodny');
  const seg = (id, attr, cb) => {
    const el = $(id);
    el.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        cb(b.dataset[attr]);
      };
    });
  };
  seg('color-seg', 'c', (v) => { color = v; });
  seg('flip-seg', 'f', (v) => { flip = v === '1'; });
  $('btn-create').onclick = () => {
    const room = newRoomId();
    const c = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    store.set(KEY + 'seat-' + room, c);
    store.set(KEY + 'host-' + room, true);
    // ceka = barva zakladatele: kdo adresu dostane, vybírá jen ze zbylé (bez úložiště by se ale o svou připravil i zakladatel)
    location.hash = 'hra=' + room + (store.get(KEY + 'seat-' + room) === c ? '&ceka=' + c : '');
  };
  $('btn-local').onclick = () => {
    store.del(KEY + 'local');
    location.hash = 'mistni' + (flip ? '&otacet=1' : '');
  };
  let aiColor = 'w', aiLevel = '2';
  seg('ai-color-seg', 'c', (v) => { aiColor = v; });
  // síla stroje na ose: Anděl → Archanděl → Cherubín → Serafín (andělské kůry od nejnižšího)
  const lvl = $('ai-level-range'), lvlName = $('ai-level-name');
  const setLvl = () => {
    aiLevel = lvl.value;
    const n = LEVELS[lvl.value].name;
    lvlName.textContent = n; lvl.setAttribute('aria-valuetext', n);
    lvl.style.setProperty('--p', ((lvl.value - 1) / 3 * 100) + '%');
  };
  lvl.addEventListener('input', () => { setLvl(); sfx.notch(lvl.value - 1); }); setLvl();
  // postup: Hrát / Kodex / Kronika → mód → nastavení módu
  const lobby = $('lobby');
  // „Pokračovat ve hře“ stojí vedle „Hrát“ ve stejně velké dlaždici
  if (!lobby.querySelector('.play-row')) {
    const row = document.createElement('div');
    row.className = 'play-row';
    $('btn-play').before(row);
    row.append($('btn-play'), $('continue-card'), $('learn-card'));
  }
  // jediná rozehraná partie se otevře rovnou, více partií nabídne svitek s výběrem
  const cdlg = $('continue-dlg');
  if (!cdlg._ready) {
    cdlg._ready = true;
    $('continue-body').append($('continue-list'));
    setupScroll(cdlg, $('continue-close'));
    $('continue-list').addEventListener('click', (e) => { if (e.target.closest('[data-go]')) closeScroll(cdlg); });
    const card = $('continue-card');
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    const go = () => {
      const btns = $('continue-list').querySelectorAll('[data-go]');
      if (btns.length === 1) btns[0].click(); else if (btns.length) openScroll(cdlg);
    };
    card.addEventListener('click', go);
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  }
  const step = (st) => { lobby.dataset.step = st; if (innerWidth <= 900) scrollTo(0, 0); if (st === 'home') setTimeout(() => tw(), 50); };
  // velká okna stojí těsně vedle stolce: --tw = půl šířky stolce + mezera
  const thr = lobby.querySelector('.throne');
  const tw = () => {
    if (!thr.offsetWidth) return;
    lobby.style.setProperty('--tw', Math.round(thr.offsetWidth / 2 + 14) + 'px');
    // poloha a výška stolce pro ostatní kroky (stolec tam zůstává na stejném místě)
    lobby.style.setProperty('--thy', Math.round(thr.getBoundingClientRect().top - lobby.getBoundingClientRect().top) + 'px');
    lobby.style.setProperty('--thh', thr.offsetHeight + 'px');
    // poloha bez vlivu animací (offsetTop/offsetLeft ignorují transformace)
    for (const [id, k] of [['btn-rules2', 'k'], ['btn-history', 'h']]) {
      const b = $(id); let x = b.offsetWidth / 2, y = 0;
      for (let el = b; el && el !== lobby; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
      lobby.style.setProperty(`--${k}x`, Math.round(x) + 'px');
      lobby.style.setProperty(`--${k}y`, Math.round(y) + 'px');
    }
  };
  new ResizeObserver(tw).observe(thr); tw();
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', tw); // písmo dorazí až po vykreslení
  const seek = setupSeek({ $, store, KEY, sfx, unlock });
  hush = seek.stop;
  // Každý krok je i v historii prohlížeče: tlačítko Zpět (na telefonu gesto) vrátí o krok a neodejde ze stránky
  const kept = () => (history.state && history.state.krok) || '';
  const show = (st) => { if (st === 'ai') warmNet(); step(st); };
  const go = (st) => { history.pushState({ krok: st }, ''); show(st); };
  addEventListener('popstate', () => { if (!location.hash) { seek.stop(); show(kept() || 'home'); } });
  if (kept()) show(kept()); // návrat z partie
  $('btn-play').onclick = () => go('mode');
  lobby.querySelectorAll('#lobby-modes [data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  $('lobby-back').onclick = () => { seek.stop(); if (kept()) history.back(); else step(lobby.dataset.step === 'mode' ? 'home' : 'mode'); };
  $('btn-ai').onclick = () => {
    const c = aiColor === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : aiColor;
    store.del(KEY + 'ai');
    location.hash = `stroj=${c}&uroven=${aiLevel}`;
  };
  setupContinue();
  setupLearn();
  const nave = (from) => Promise.all([import('./lateran/lobby.js?v=81'), import('./puzzle.js?v=81'), import('./signs.js?v=81')]).then(([m, p, signs]) => { lat.lobby = m.makeLobby(lat, { $, store, KEY, sfx, music, isMuted, calmMotion, unlock, warmNet, quest: loadQuest, curtain: p.curtain, signs, awardMerit: (id) => awardMerit(id, 700) }); lat.open(seeking ? 'zvon' : null, from); });
  if (lat) nave(); else Promise.all([import('./candles.js?v=81'), loadQuest()]).then(([m, quest]) => m.setupCandles({ $, sfx, calmMotion, quest, secret: (id) => awardMerit(id, 700) })).catch(() => {}); // ozdoba: bez ní úvod funguje dál
  setTimeout(pastMerits, 600);
  if (!params.has('nahodny')) pastThings();
  again = () => { seek.reset(); step(kept() || 'home'); setupContinue(); setupLearn(); setTimeout(pastMerits, 600); pastThings(); return lat && nave(true); };
  // „Hledat dalšího soupeře“ z partie: hledání začne hned, po obnovení stránky už ne
  if (seeking) { history.replaceState(null, '', location.pathname + location.search); step('online'); seek.start(); }
}

// Rozehrané partie, ve kterých lze pokračovat (z historie v tomto prohlížeči)
function resumeHash(x) {
  if (x.res) return null;
  if (x.kind === 'online') return ROOM_RE.test(x.id) && store.get(KEY + 'rnd-' + x.id) !== 'opuštěná' ? 'hra=' + x.id : null;
  if (x.kind === 'ai') {
    const s = store.get(KEY + 'ai');
    return s && s.id === x.id && !s.ext ? `stroj=${other(s.color)}&uroven=${s.level}` : null;
  }
  const s = store.get(KEY + 'local');
  return s && s.id === x.id && !s.ext ? 'mistni' + (s.flip ? '&otacet=1' : '') : null;
}

function setupContinue() {
  const list = (store.get(KEY + 'archive') || []).map((x) => ({ x, h: resumeHash(x) })).filter((r) => r.h).slice(0, 5);
  const card = $('continue-card');
  card.hidden = !list.length;
  if (!list.length) return;
  $('continue-list').innerHTML = list.map(({ x, h }, i) => {
    const side = x.me ? ` · hraješ za ${x.me === 'w' ? 'bílé' : 'černé'}` : '';
    return `<div class="hrow"><div class="hinfo"><b>${escapeHTML(x.desc)}</b>${side}<br><small>${fmtDate(x.u || x.t)} · ${x.a.length} půltahů</small></div>`
      + `<button class="btn small${i === 0 ? ' primary' : ''}" data-go="${escapeHTML(h)}" type="button">Pokračovat</button></div>`;
  }).join('');
  $('continue-list').querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { location.hash = b.dataset.go; }; });
}

// Výuka: v seznamu je vždy; vedle „Hrát“ jen dokud není co dohrát a hráč ji nedokončil ani hned napoprvé nepřeskočil
function setupLearn() {
  const s = store.get(KEY + 'kampan') || {}, n = (s.done || []).length, all = s.all || CAMPAIGN, whole = n >= all;
  const go = () => { location.hash = 'kampan'; };
  const tile = $('btn-learn'), card = $('learn-card');
  if (n) $('learn-s').textContent = whole ? 'všech sedm dní splněno' : `splněno ${n} z ${all} úloh`;
  if (whole) { const list = $('lobby-modes'), div = tile.nextElementSibling; if (div && div.className === 'tome-div') list.append(div, tile); } // kdo už umí, hledá napřed soupeře
  tile.onclick = go;
  card.hidden = !$('continue-card').hidden || whole || (!!s.skipped && !n); // kdo odešel uprostřed, má se kam vrátit
  card.firstElementChild.textContent = n ? 'Pokračovat ve výuce' : 'Naučit se hrát';
  card.firstElementChild.classList.toggle('long', n > 0);
  card.onclick = go;
  card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
}

// ---------------- Historie partií ----------------
const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (t) => {
  try { return new Date(t).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
};

function historyResult(x) {
  const r = x.res;
  if (!r) return 'rozehraná';
  if (r.reason === 'draw') return 'remíza';
  const why = { anathema: 'Exstirpatio', interdict: 'Abjuratio', resign: 'vzdání', away: 'kontumace', idle: 'kontumace' }[r.reason] || '';
  const who = x.me ? (r.winner === x.me ? 'výhra' : 'prohra') : `vítězí ${PLAYER[r.winner].toLowerCase()}`;
  return why ? `${who} · ${why}` : who;
}

const PARTS = {
  partie: { title: 'Kronika<br>partií', head: 'Kronika partií', sub: 'Liber chronicorum Schismatis' },
  zasluhy: { title: 'Zásluhy', head: 'Zásluhy', sub: 'Thesaurus meritorum' },
};
function setupHistory() {
  const dlg = $('history'), list = $('history-body'), list2 = $('history-body2');
  let part = 'partie', spread = 0, cols = 1, turning = false;
  // titulní strana oddílu p v prvku el (levá strana knihy nebo rub otáčeného listu)
  const titlePage = (el, p) => {
    el.querySelector('h2').innerHTML = PARTS[p].title;
    el.querySelector('.bk-sub').textContent = PARTS[p].sub;
    const rank = el.querySelector('.bk-rank'), d = p === 'zasluhy' && merits ? merits.M.read(store, MERITS_KEY) : null;
    rank.hidden = !d;
    if (d) rank.innerHTML = `Hodnost: <b>${merits.U.career(d)}</b><br>${merits.U.countOf(d)} zásluh`;
  };
  const tabs = (p) => $('bk-tabs').querySelectorAll('[data-part]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.part === p)));
  const content = (p) => {
    if (p === 'zasluhy') return merits ? merits.U.listHTML(merits.M.read(store, MERITS_KEY), campaignDone()) : '<p class="note">Listuji…</p>';
    const games = store.get(KEY + 'archive') || [];
    if (!games.length) return '<p class="note">Odehrané partie se ukládají jen v tomto prohlížeči.</p>';
    return games.map((x) => {
      const side = x.me ? ` · ${x.me === 'w' ? 'bílé' : 'černé'}` : '';
      const res = historyResult(x);
      const cls = x.res && x.me ? (x.res.winner === x.me ? 'win' : x.res.winner ? 'loss' : '') : '';
      return `<div class="hrow"><div class="hinfo"><b>${escapeHTML(x.desc)}</b>${side}<br><small>${fmtDate(x.t)} · ${x.a.length} půltahů · <span class="hres ${cls}">${res}</span></small></div>`
        + `<div class="row"><button class="btn small primary" data-play="${escapeHTML(x.id)}">Přehrát</button><button class="btn small ghost" data-del="${escapeHTML(x.id)}" title="Smazat záznam">✕</button></div></div>`;
    }).join('');
  };
  const render = () => {
    const n = (store.get(KEY + 'archive') || []).length;
    $('history-count').textContent = n ? `Uložených partií: ${n}` : 'Zatím žádné odehrané partie.';
    list.innerHTML = list2.innerHTML = content(part);
    titlePage(dlg.querySelector('.bk-left'), part);
    tabs(part);
    $('bk-mtitle').textContent = PARTS[part].head + (part === 'zasluhy' && merits ? ` · ${merits.U.countOf(merits.M.read(store, MERITS_KEY))}` : '');
    if (part === 'zasluhy' && !merits) {
      loadMerits().then((x) => {
        if (part !== 'zasluhy' || turning) return;
        if (x) render(); else list.innerHTML = list2.innerHTML = '<p class="note">Zásluhy se nepodařilo načíst. Zkontroluj připojení a otevři je znovu.</p>';
      });
    }
  };
  // ✕ se nejdřív zeptá přímo v řádku partie; dotaz se vejde na její místo, takže se strana nepřeskládá
  const unask = () => { for (const a of dlg.querySelectorAll('.hask')) { a.parentElement.classList.remove('asking'); a.remove(); } };
  const ask = (row, id) => {
    unask();
    row.classList.add('asking');
    row.insertAdjacentHTML('beforeend', '<div class="hask" role="group" aria-label="Smazat partii?"><span><b>Smazat partii?</b><small>Zmizí z Kroniky natrvalo.</small></span>'
      + `<div class="row"><button class="btn small primary" type="button" data-erase="${escapeHTML(id)}">Smazat</button><button class="btn small ghost" type="button" data-keep>Nechat</button></div></div>`);
    row.querySelector('[data-keep]').focus({ preventScroll: true });
  };
  dlg.addEventListener('click', (e) => {
    const play = e.target.closest('[data-play]'), del = e.target.closest('[data-del]'), erase = e.target.closest('[data-erase]');
    if (play) location.hash = 'zaznam=' + play.dataset.play;
    if (del) ask(del.closest('.hrow'), del.dataset.del);
    else if (erase) { store.set(KEY + 'archive', (store.get(KEY + 'archive') || []).filter((x) => x.id !== erase.dataset.erase)); render(); }
    else if (!e.target.closest('.hask') || e.target.closest('[data-keep]')) unask();
  });
  render();
  // listování jako v knize: seznam je ve sloupcích (CSS columns), každý sloupec = jedna strana.
  // Dvoustrana s: vlevo strana 2s-1 (u s = 0 titulní list), vpravo strana 2s; list se otáčí kolem hřbetu.
  const single = () => matchMedia('(max-width: 720px)').matches;
  const colW = () => parseFloat(getComputedStyle(list).width) + 40;
  const at = (el, c) => { el.style.transform = `translateX(${-Math.max(0, c) * colW()}px)`; el.style.visibility = c >= 0 && c < cols ? '' : 'hidden'; };
  const maxSpread = () => (single() ? cols - 1 : Math.floor(cols / 2));
  const show = () => {
    list.parentNode.scrollLeft = 0; list2.parentNode.scrollLeft = 0;
    cols = Math.max(1, Math.round((list.scrollWidth + 40) / colW()));
    spread = Math.min(spread, maxSpread());
    const s1 = single();
    at(list, s1 ? spread : 2 * spread); at(list2, 2 * spread - 1);
    dlg.classList.toggle('has-left', !s1 && spread > 0);
    $('bk-next').hidden = spread >= maxSpread() || (!s1 && 2 * spread + 1 >= cols);
    $('bk-prev').hidden = $('bk-prev-m').hidden = spread === 0;
  };
  const face = (src, c, cls) => {
    const f = src.cloneNode(true);
    f.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    f.querySelectorAll('.bk-arrow, .bk-x').forEach((n) => n.remove());
    f.querySelectorAll('.bk-list').forEach((n) => at(n, c));
    f.classList.add(cls);
    return f;
  };
  const turn = (d) => {
    const ns = Math.max(0, Math.min(maxSpread(), spread + d));
    if (ns === spread || turning) return;
    sfx.page();
    if (single() || calmMotion()) { spread = ns; show(); return; }
    const R = dlg.querySelector('.bk-right'), L = dlg.querySelector('.bk-lcont');
    const leaf = document.createElement('div');
    leaf.className = 'bk-leaf ' + (d > 0 ? 'fwd' : 'back');
    // líc listu = pravá strana, rub = levá strana další dvoustrany
    const lo = Math.min(spread, ns);
    leaf.append(face(R, 2 * lo, 'lf-front'), face(L, 2 * lo + 1, 'lf-back'));
    turning = true;
    dlg.querySelector('.bk').append(leaf);
    // pod otáčeným listem se hned ukáže to, co bude odkryto
    if (d > 0) { at(list, 2 * ns); list.parentNode.parentNode.querySelector('.bk-arrow.next').hidden = true; }
    else { at(list2, 2 * ns - 1); dlg.classList.toggle('has-left', ns > 0); $('bk-prev').hidden = true; }
    const done = () => { if (!leaf.isConnected) return; spread = ns; show(); leaf.remove(); turning = false; };
    leaf.addEventListener('animationend', done, { once: true });
    setTimeout(done, 1200);
  };
  tap($('bk-next'), () => turn(1));
  tap($('bk-prev'), () => turn(-1)); tap($('bk-prev-m'), () => turn(-1));
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { turn(1); e.preventDefault(); e.stopPropagation(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { turn(-1); e.preventDefault(); e.stopPropagation(); }
  });
  new MutationObserver(() => setTimeout(() => { if (!turning) show(); }, 0)).observe(list, { childList: true });
  addEventListener('resize', () => { if (dlg.open) show(); });
  // Jiný oddíl: ze zásluh se listuje zpátky, do zásluh dopředu; titulní strana oddílu je na rubu otáčeného listu
  const turnTo = (p) => {
    if (p === part || turning) return;
    sfx.page();
    const fwd = p === 'zasluhy', R = dlg.querySelector('.bk-right'), L = dlg.querySelector('.bk-lcont'), T = dlg.querySelector('.bk-left');
    if (single() || calmMotion()) { part = p; spread = 0; render(); show(); return; }
    const leaf = document.createElement('div');
    leaf.className = 'bk-leaf ' + (fwd ? 'fwd' : 'back');
    const title = (q) => { const f = face(T, 0, 'lf-back'); f.classList.add('lf-title'); titlePage(f, q); return f; };
    const first = (q) => { const f = face(R, 0, 'lf-front'), l = f.querySelector('.bk-list'); l.innerHTML = content(q); l.style.visibility = ''; return f; };
    if (fwd) leaf.append(face(R, 2 * spread, 'lf-front'), title(p));
    else leaf.append(first(p), spread ? face(L, 2 * spread - 1, 'lf-back') : title(part));
    turning = true;
    dlg.querySelector('.bk').append(leaf);
    tabs(p);
    $('bk-next').hidden = $('bk-prev').hidden = true;
    // pod listem je hned vidět strana, kterou otočení odkryje
    if (fwd) { list.innerHTML = content(p); at(list, 0); } else { titlePage(T, p); dlg.classList.remove('has-left'); }
    const done = () => { if (!leaf.isConnected) return; part = p; spread = 0; render(); show(); leaf.remove(); turning = false; };
    leaf.addEventListener('animationend', done, { once: true });
    setTimeout(done, 1200);
  };
  tap($('bk-tabs'), (e) => { const b = e.target.closest('[data-part]'); if (b) turnTo(b.dataset.part); });
  openBook = (p, id = '') => {
    if (dlg.open) { turnTo(p); return; }
    part = p; spread = 0;
    dlg.classList.toggle('solo', $('lobby').hidden); // ve hře jen Zásluhy: přehrát jinou partii by znamenalo odejít z rozehrané
    render(); openScroll(dlg);
    setTimeout(() => {
      show();
      const row = id && list.querySelector(`[data-merit="${id}"]`);
      if (!row) return;
      const c = Math.round((row.offsetLeft - (row.offsetParent === list ? 0 : list.offsetLeft)) / colW()); // strana (sloupec), na které zásluha je
      spread = single() ? c : Math.ceil(c / 2);
      show();
      dlg.querySelectorAll(`[data-merit="${id}"]`).forEach((r) => r.classList.add('look'));
    }, 0);
  };
  $('btn-history').onclick = () => openBook('partie');
  $('btn-merits').onclick = () => openBook('zasluhy');
  setupScroll(dlg, $('history-close'));
}

// ---------------- Deska ----------------
class BoardView {
  constructor() {
    this.el = $('board');
    this.sqLayer = $('squares');
    this.hintLayer = $('hints');
    this.pieceLayer = $('pieces');
    this.fx = new FX($('fx'), (sq) => this.posOf(sq), $('fx-under'));
    this.els = new Map();
    this.timers = new Set();
    this.busyUntil = 0;
    this.state = null;
    this.sqEls = new Array(64);
    this.orient = 'w';
    this.buildSquares();
  }

  posOf(sq) {
    const f = sq & 7, r = sq >> 3;
    return this.orient === 'w' ? { x: f, y: 7 - r } : { x: 7 - f, y: r };
  }

  sqAt(x, y) { return this.orient === 'w' ? (7 - y) * 8 + x : y * 8 + (7 - x); }

  sqFromPoint(cx, cy) {
    const r = this.el.getBoundingClientRect();
    const x = Math.floor(((cx - r.left) / r.width) * 8);
    const y = Math.floor(((cy - r.top) / r.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
    return this.sqAt(x, y);
  }

  buildSquares() {
    this.sqLayer.innerHTML = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const sq = this.sqAt(x, y);
        const d = document.createElement('div');
        const light = ((sq & 7) + (sq >> 3)) % 2 === 1;
        d.className = 'sq ' + (light ? 'l' : 'd');
        if (y === 7) d.insertAdjacentHTML('beforeend', `<span class="coord f">${E.FILES[sq & 7]}</span>`);
        if (x === 0) d.insertAdjacentHTML('beforeend', `<span class="coord r">${(sq >> 3) + 1}</span>`);
        this.sqLayer.appendChild(d);
        this.sqEls[sq] = d;
      }
    }
  }

  setOrient(o) {
    if (o === this.orient) return;
    this.orient = o;
    this.el.classList.add('noanim');
    this.buildSquares();
    for (const el of this.els.values()) this.place(el, el._sq);
    this.fx.clear();
    requestAnimationFrame(() => requestAnimationFrame(() => this.el.classList.remove('noanim')));
  }

  // Šipky rady a rozboru: [{ from, to, cls }] v osminách desky; bez `from` se pole jen zakroužkuje
  showArrows(list) {
    const mid = (sq) => { const { x, y } = this.posOf(sq); return [x + 0.5, y + 0.5]; }, f = (n) => n.toFixed(3);
    const html = list.map(({ from, to, cls }) => {
      const [x2, y2] = mid(to), ring = (r) => `M${f(x2 - r)} ${f(y2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
      if (from == null) return `<path class="${cls}" fill-rule="evenodd" d="${ring(0.47)}${ring(0.39)}"/>`;
      const [x1, y1] = mid(from), L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      const at = (along, side) => `${f(x1 + ux * along - uy * side)} ${f(y1 + uy * along + ux * side)}`; // podél šipky a do strany
      const s = 0.3, e = L - 0.06, h = e - 0.4;
      return `<path class="${cls}" d="M${at(s, -0.05)}L${at(h, -0.085)}L${at(h - 0.05, -0.23)}L${at(e, 0)}L${at(h - 0.05, 0.23)}L${at(h, 0.085)}L${at(s, 0.05)}Z"/>`;
    }).join('');
    if (html === this.arrowsHTML) return;
    this.arrowsHTML = html;
    $('arrows').innerHTML = html;
  }

  place(el, sq) {
    const { x, y } = this.posOf(sq);
    el._sq = sq;
    el.style.setProperty('--x', x);
    el.style.setProperty('--y', y);
  }

  createPiece(p, sq) {
    const el = document.createElement('div');
    el.className = 'piece ' + p.c + (p.t === 'R' ? ' rook' : '') + (p.t === 'Q' ? ' inq' : '');
    el.innerHTML = p.t === 'R'
      ? HEAT_SVG + '<span class="rflame"><i></i><i></i><i></i><i></i><i></i></span>' + pieceSVG(p.t) + '<span class="rfront"><i></i><i></i><i></i></span><span class="rembers"><u></u><b></b><b></b><b></b><b></b></span>'
      : CHIP_SVG + CRUSADE_CHIP_SVG + pieceSVG(p.t);
    el.classList.toggle('cru', p.t === 'C');
    el._shownT = p.t;
    el._t = p.t;
    el._pen = p.pen;
    el._heat = el._shownHeat = p.t === 'R' ? E.rookHeat(p) : 0;
    el.classList.toggle('pen', p.pen);
    if (p.t === 'R') el.dataset.heat = el._heat;
    this.place(el, sq);
    this.pieceLayer.appendChild(el);
    this.els.set(p.id, el);
    return el;
  }

  applyLook(el) {
    if (el._shownT !== el._t) {
      const pc = el.querySelector('.pc');
      if (pc) pc.outerHTML = pieceSVG(el._t);
      el._shownT = el._t;
    }
    el.classList.toggle('pen', el._pen);
    el.classList.toggle('cru', el._t === 'C');
    el.classList.toggle('inq', el._t === 'Q');
    if (el._t === 'R' && el._shownHeat !== el._heat) {
      el._shownHeat = el._heat;
      el.dataset.heat = el._heat;
    }
  }

  // Srovná DOM se stavem; `events` (události posledního tahu) spustí animace
  sync(state, events = null) {
    const evs = events || [];
    if (events) this.flush();
    this.state = state;
    const capEv = evs.find((e) => e.type === 'capture');
    const mvEv = evs.find((e) => e.type === 'move');
    const special = new Set(evs.filter((e) => ['promote', 'conclave', 'penance', 'absolve', 'inqStart', 'inqDone'].includes(e.type)).map((e) => e.id));
    for (const e of evs) if (e.type === 'crusade') e.ids.forEach((id) => special.add(id));
    for (const e of evs) if (e.type === 'inqDone') special.add(e.rookId);
    const present = new Set();
    for (let sq = 0; sq < 64; sq++) {
      const p = state.board[sq];
      if (!p) continue;
      present.add(p.id);
      let el = this.els.get(p.id);
      if (!el) { this.createPiece(p, sq); continue; }
      if (el._sq !== sq) {
        this.place(el, sq);
        if (events) {
          const leap = mvEv && mvEv.id === p.id && mvEv.piece.t === 'R';
          const hop = mvEv && mvEv.id === p.id && (mvEv.piece.t === 'N' || mvEv.piece.t === 'C');
          el.classList.add('moving');
          if (hop) el.classList.add('hop');
          if (leap) el.classList.add('leap');
          setTimeout(() => el.classList.remove('moving', 'hop', 'leap'), leap ? 560 : 360);
        }
      }
      el._t = p.t;
      el._pen = p.pen;
      el._heat = p.t === 'R' ? E.rookHeat(p) : 0;
      if (!special.has(p.id)) this.applyLook(el);
    }
    for (const [id, el] of this.els) {
      if (present.has(id)) continue;
      this.els.delete(id);
      if (events && capEv && capEv.piece.id === id) this.kill(el, capEv.kind, capEv.piece.t === 'K', capEv.rooks, capEv.sq);
      else el.remove();
    }
    if (events) {
      if (document.hidden) {
        for (const id of special) { const el = this.els.get(id); if (el) this.applyLook(el); }
      } else {
        this.animate(evs);
        playEvents(evs, this.dropped);
        music.react(evs);
      }
    }
  }

  kill(el, kind, pope = false, rooks = null, sq = -1) {
    // upálená figurka je vhozena do Hranice, která ji upálila (při více Hranicích do nejbližší)
    if ((kind === 'burn' || kind === 'execute') && rooks && rooks.length && sq >= 0 && el.animate
        && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const d = (r) => Math.max(Math.abs((r & 7) - (sq & 7)), Math.abs((r >> 3) - (sq >> 3)));
      const rook = rooks.reduce((a, b) => (d(b) < d(a) ? b : a));
      const a = this.posOf(sq), b = this.posOf(rook);
      const top = Math.min(a.y, b.y) - 1.3, dir = b.x >= a.x ? 1 : -1;
      const T = (x, y, rot, sc) => `translate(${x * 100}%, ${y * 100}%) rotate(${rot}deg) scale(${sc})`;
      el.style.transition = 'none';
      el.style.zIndex = 6;
      el.classList.add('thrown');
      el.animate([
        { transform: T(a.x, a.y, 0, 1), offset: 0 },
        { transform: T(a.x, a.y - .3, -10 * dir, 1.06), offset: .16, easing: 'cubic-bezier(.3,.6,.5,1)' },
        { transform: T((a.x + b.x) / 2, top, 170 * dir, .86), offset: .55, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: T(b.x, b.y - .1, 380 * dir, .38), opacity: .9, offset: .97 },
        { transform: T(b.x, b.y, 400 * dir, .25), opacity: 0, offset: 1 },
      ], { duration: 1150, fill: 'forwards' });
      setTimeout(() => { this.fx.fire(rook, true); this.fx.sparks(rook); this.fx.embers(rook); }, 1080);
      setTimeout(() => el.remove(), 1250);
      return;
    }
    const v = pope ? 'pope' : ({ penance: 'blood', burn: 'burn', execute: 'burn', crusade: 'fall', ambush: 'blood', inquisition: 'seized', ep: 'astray' }[kind] || 'quiet');
    el.classList.add('die');
    setTimeout(() => el.classList.add('die-' + v), 170);
    setTimeout(() => el.remove(), 1500);
  }

  animate(evs) {
    const later = (ms, fn) => this.later(ms, fn);
    const Q = []; // fronta ohlášení { ms, run }
    let end = null;
    const get = (id) => this.els.get(id);
    const popeFell = evs.some((e) => e.type === 'popeFall');
    const mv = evs.find((e) => e.type === 'move');
    if (mv && mv.piece.t === 'R') {
      later(40, () => this.fx.embers(mv.from));
      later(470, () => { this.fx.dust(mv.to); this.fx.sparks(mv.to); });
    } else if (mv && !evs.some((e) => e.type === 'capture')) later(270, () => this.fx.dust(mv.to));
    for (const e of evs) {
      switch (e.type) {
        case 'capture':
          if (e.kind === 'penance') later(200, () => this.fx.blood(e.sq));
          else if (e.kind === 'burn' || e.kind === 'execute') {
            // plamen běží od každé Hranice, která oběť viděla
            (e.rooks || []).forEach((r) => this.fx.fireLine(r, e.sq));
            later(280, () => this.fx.fire(e.sq, true));
            later(420, () => this.fx.scorch(e.sq));
            later(650, () => this.fx.ash(e.sq));
          } else if (e.kind === 'crusade') {
            later(160, () => this.fx.slash(e.sq));
            later(260, () => this.fx.blood(e.sq));
            const el = mv && get(mv.id);
            if (el) {
              const a = this.posOf(mv.from), b = this.posOf(mv.to);
              el.style.setProperty('--rx', Math.sign(b.x - a.x) * 14 + '%');
              el.style.setProperty('--ry', Math.sign(b.y - a.y) * 14 + '%');
              later(290, () => { el.classList.add('recoil'); later(380, () => el.classList.remove('recoil')); });
            }
          } else if (e.kind === 'inquisition') {
            later(120, () => this.fx.seize(e.sq));
          } else if (e.kind === 'ambush') {
            later(160, () => this.fx.slash(e.sq));
            later(240, () => this.fx.blood(e.sq));
          } else if (e.kind === 'ep') later(140, () => this.fx.astray(e.sq, mv && E.fileOf(mv.to) < E.fileOf(e.sq) ? 1 : -1));
          break;
        case 'penance': {
          const el = get(e.id);
          if (!el || evs.some((x) => x.type === 'promote' && x.id === e.id)) break;
          const absolved = evs.some((x) => x.type === 'absolve' && x.id === e.id);
          later(300, () => this.fx.bloodDrop(e.sq));
          later(680, () => {
            el.classList.add('pen', 'chip-in');
            later(650, () => el.classList.remove('chip-in'));
            if (!absolved) this.applyLook(el);
          });
          break;
        }
        case 'absolve': {
          const el = get(e.id);
          if (!el) break;
          const t0 = evs.some((x) => x.type === 'penance' && x.id === e.id) ? 1300 : 400;
          later(t0, () => this.fx.beam(e.by, e.sq));
          later(t0 + 150, () => { this.fx.halo(e.sq); this.fx.shards(e.sq); el.classList.add('chip-out', 'glow'); });
          later(t0 + 700, () => { el.classList.remove('chip-out'); this.applyLook(el); });
          later(t0 + 1500, () => el.classList.remove('glow'));
          break;
        }
        case 'promote': {
          const el = get(e.id);
          if (!el) break;
          later(280, () => this.fx.pillar(e.sq));
          later(520, () => { this.applyLook(el); el.classList.add('morph'); later(700, () => el.classList.remove('morph')); });
          break;
        }
        case 'popeFall': {
          later(260, () => this.shake());
          if (evs.some((x) => x.type === 'gameover')) break; // Exstirpatio – ohlásí ji konec partie
          const auto = evs.some((x) => x.type === 'conclave');
          Q.push({ ms: auto ? 1700 : 2300, run: () => {
            this.fx.proclaim({ title: 'SEDE VACANTE', cls: 'sede', icon: ICON.crown, ms: auto ? 1700 : 2300,
              sub: auto ? `${PLAYER[e.color]} Papež padl – na stolec usedá jediný bezúhonný Kardinál`
                : `${PLAYER[e.color]} Papež padl – Konkláve volí nástupce` });
            this.fx.fumata(false, auto ? 1500 : 2600);
            if (auto) this.fx.wash('sede', 1800);
            sfx.sede(0);
          } });
          break;
        }
        case 'conclave': {
          const el = get(e.id);
          Q.push({ ms: 2500, run: () => {
            this.fx.proclaim({ title: 'HABEMUS PAPAM', sub: `Nový Papež na ${E.sqName(e.sq)}`, cls: 'habemus', icon: ICON.crown, ms: 2500 });
            this.fx.fumata(true, 2600);
            this.fx.wash('habemus', 2400);
            this.fx.smoke(e.sq);
            sfx.conclave(0.15);
            later(250, () => this.fx.tiaraDrop(e.sq));
            later(650, () => this.fx.heaven(e.sq));
            later(1050, () => {
              if (!el) return;
              this.applyLook(el);
              el.classList.add('morph');
              later(800, () => el.classList.remove('morph'));
            });
          } });
          break;
        }
        case 'inqStart': {
          const el = get(e.id);
          Q.push({ ms: 1700, run: () => {
            this.fx.proclaim({ title: 'INKVIZICE', sub: 'Zajatec čeká na Hranici – Inkvizitor do té doby nesmí brát', cls: 'inquisition', icon: ICON.seal, ms: 1700 });
            if (el) { this.applyLook(el); el.classList.add('chip-in'); later(650, () => el.classList.remove('chip-in')); }
          } });
          break;
        }
        case 'inqDone': {
          const el = get(e.id);
          later(300, () => this.fx.chipFly(e.sq, e.rook));
          later(350, () => this.fx.fireLine(e.sq, e.rook, 320));
          later(650, () => {
            this.fx.fire(e.sq, false);
            if (el) { el.classList.add('chip-out'); later(650, () => { el.classList.remove('chip-out'); this.applyLook(el); }); }
          });
          if (!e.raised) later(900, () => { const x = this.pieceAt(e.rook); if (x) this.applyLook(x); });
          break;
        }
        case 'inqFoiled':
          later(380, () => this.fx.sealBreak(e.sq));
          later(520, () => this.fx.extinguish(e.sq));
          break;
        case 'heat': {
          Q.push({ ms: 1800, run: () => {
            this.fx.proclaim({ title: `ŽÁR ${'I'.repeat(e.level)}`, sub: `Hranice teď sahá na ${e.level} pole a skáče dál`, cls: 'heat', icon: ICON.heat, ms: 1800 });
            sfx.heat(0, e.level);
            e.rooks.forEach((sq, i) => {
              later(200 + i * 180, () => {
                this.fx.heatUp(sq, e.level);
                const x = this.pieceAt(sq);
                if (x) { this.applyLook(x); x.classList.add('heat-in'); later(900, () => x.classList.remove('heat-in')); }
              });
            });
          } });
          break;
        }
        case 'heatLost': {
          const t0 = 700;
          e.rooks.forEach((sq, i) => {
            later(t0 + i * 160, () => {
              this.fx.extinguish(sq);
              const x = this.pieceAt(sq);
              if (x) { x.classList.add('heat-out'); later(650, () => { x.classList.remove('heat-out'); this.applyLook(x); }); }
            });
          });
          break;
        }
        case 'captive': {
          // více zajatých v jednom tahu (vidlička) = jedno ohlášení
          if (evs.find((x) => x.type === 'captive') !== e) break;
          const all = evs.filter((x) => x.type === 'captive');
          const who = all.map((x) => `${NAME[x.t]} na ${E.sqName(x.sq)}`).join(' a ');
          Q.push({ ms: 1900, run: () => {
            all.forEach((x) => x.by.forEach((from, i) => later(i * 120, () => this.fx.chainLine(from, x.sq))));
            later(450, () => {
              all.forEach((x) => {
                this.fx.shackle(x.sq);
                const el = this.pieceAt(x.sq);
                if (el) { el.classList.add('jolt'); later(500, () => el.classList.remove('jolt')); }
              });
              this.fx.proclaim({ title: 'ZAJETÍ', sub: `${PLAYER[e.color]} ${who} – nesmí se pohnout ani zpovídat`, cls: 'captive', icon: ICON.chain, ms: 1500 });
            });
            sfx.clank(0.15);
          } });
          break;
        }
        case 'freed':
          later(380, () => { this.fx.breakChains(e.sq); this.fx.freed(e.sq); });
          break;
        case 'monitum': {
          const rooks = [];
          const st = this.state;
          if (st) {
            st.board.forEach((p, sq) => {
              if (p && p.t === 'R' && p.c === e.by
                && Math.max(Math.abs(E.fileOf(sq) - E.fileOf(e.sq)), Math.abs(E.rankOf(sq) - E.rankOf(e.sq))) <= E.rookHeat(p)) rooks.push(sq);
            });
          }
          Q.push({ ms: 1900, run: () => {
            this.fx.proclaim({ title: 'IGNIS!', sub: `${PLAYER[e.color]} Papež na ${E.sqName(e.sq)} je v dosahu Hranice – hrozí mu poprava`, cls: 'ignis', icon: ICON.fire, ms: 1900 });
            this.fx.wash('ignis', 1800);
            rooks.forEach((r) => this.fx.fireLine(r, e.sq, 420));
            later(300, () => { this.fx.ignite(e.sq); this.fx.warn(e.sq); });
            sfx.ignis(0);
          } });
          break;
        }
        case 'crusade': {
          const lost = e.cause === 'inquisitor' ? 'Inkvizitora' : 'posledního Kardinála';
          Q.push({ ms: 2600, run: () => {
            this.fx.proclaim({ title: 'DEUS VULT!', cls: 'crusade', icon: ICON.cross, ms: 2600,
              sub: `${PLAYER[e.color]} přišel o ${lost} – ${e.ids.length ? 'Misionáři se stávají Křižáky' : 'Křížová výprava je vyhlášena'}` });
            this.fx.wash('crusade', 2300);
            this.fx.crosses(2000);
            sfx.deusVult(0);
            e.ids.forEach((id, i) => {
              const el = get(id);
              if (!el) return;
              const t1 = 500 + i * 180;
              later(t1, () => el.classList.add('shed'));
              later(t1 + 380, () => {
                el.classList.remove('shed');
                this.applyLook(el);
                el.classList.add('slam');
                this.fx.dust(el._sq);
                later(520, () => el.classList.remove('slam'));
              });
            });
          } });
          break;
        }
        case 'gameover': {
          const r = e.result;
          if (!r || !r.winner) break;
          const loser = other(r.winner);
          const anathema = r.reason === 'anathema';
          end = { ms: 2800, run: () => {
            if (anathema) {
              this.fx.proclaim({ title: 'EXSTIRPATIO', sub: `${PLAYER[loser]} nemá koho dosadit na papežský stolec – prohra extirpací`, cls: 'anathema', icon: ICON.fire, ms: 2800 });
              this.fx.wash('anathema', 2800);
              const sqs = [];
              this.state.board.forEach((p, sq) => { if (p && p.c === loser) sqs.push(sq); });
              later(500, () => this.fx.snuff(sqs));
              sfx.anathema(0);
            } else {
              this.fx.proclaim({ title: 'ABJURATIO', sub: `${PLAYER[loser]} nemá tah aktivní figurkou – prohra abjurací`, cls: 'interdict', icon: ICON.chain, ms: 2800 });
              this.fx.wash('interdict', 2800);
              this.fx.sealStamp(2600);
              later(420, () => this.shake());
              sfx.interdict(0);
            }
          } };
          break;
        }
        default: break;
      }
    }
    // Ohlášení jdou za sebou, nikdy přes sebe; konec partie vždy jako poslední
    if (end) Q.push(end);
    let t = popeFell ? 1350 : evs.some((x) => x.type === 'inqDone') ? 950 : 520;
    for (const it of Q) { later(t, it.run); t += it.ms + 140; }
    this.busyUntil = performance.now() + (Q.length ? t : 700);
  }

  shake() {
    this.el.classList.remove('shake');
    void this.el.offsetWidth;
    this.el.classList.add('shake');
    this.later(650, () => this.el.classList.remove('shake'));
  }

  // Figurka v ruce: drží se kurzoru; polož ji zpátky, nebo jen odlož na pole, dokud se tah nedokončí
  lift(el, cx, cy) {
    const r = this.el.getBoundingClientRect(), cell = r.width / 8;
    el.classList.add('dragging');
    el.style.transform = `translate(${cx - r.left - cell / 2}px, ${cy - r.top - cell / 2}px)`;
  }

  putBack(el) { el.classList.remove('dragging'); el.style.transform = ''; }

  putOn(el, sq) {
    const c = this.el.getBoundingClientRect().width / 8, { x, y } = this.posOf(sq);
    el.style.transform = `translate(${x * c}px, ${y * c}px)`;
  }

  // Potemnělá deska během konkláve, rudá viněta a zešedlé figurky poraženého
  mood({ sede, viewing, loser }) {
    const b = this.el;
    b.classList.toggle('sede', sede);
    b.classList.toggle('viewing', viewing);
    let smoke = b.querySelector('.sede-smoke');
    if (sede && !smoke) {
      smoke = document.createElement('div');
      smoke.className = 'sede-smoke';
      smoke.innerHTML = '<b class="chimney"></b><i></i><i></i><i></i>';
      b.appendChild(smoke);
    } else if (!sede && smoke) smoke.remove();
    b.classList.toggle('damned', !!loser);
    b.classList.toggle('lose-w', loser === 'w');
    b.classList.toggle('lose-b', loser === 'b');
  }

  pieceAt(sq) {
    for (const el of this.els.values()) if (el._sq === sq) return el;
    return null;
  }

  // časovač animace, který lze zrušit (další tah, listování historií)
  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
    return t;
  }

  // kolik ms ještě běží animace a ohlášení posledního tahu
  busyMs() { return Math.max(0, this.busyUntil - performance.now()); }

  close() { this.flush(); }

  // ukončí rozehrané animace a ohlášení (vzhled figurek pak srovná sync)
  flush() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.busyUntil = 0;
    this.fx.clearProclaims();
    for (const el of this.els.values()) el.classList.remove('shed', 'slam', 'morph', 'chip-in', 'chip-out', 'heat-in', 'heat-out', 'jolt', 'glow', 'recoil');
  }

  showHints(list) {
    this.hintLayer.innerHTML = list.map((h) => {
      const { x, y } = this.posOf(h.sq);
      return `<div class="${h.cls}" style="left:${x * 12.5}%;top:${y * 12.5}%">${h.inner}</div>`;
    }).join('');
  }

  mark(map) {
    for (let sq = 0; sq < 64; sq++) {
      const el = this.sqEls[sq];
      for (const cls of ['last', 'sel', 'reach', 'reach2', 'choice', 'danger', 'pre', 'cond', 'captor']) el.classList.toggle(cls, !!(map[cls] && map[cls].has(sq)));
    }
  }
}

// Co skončilo, na nic už nereaguje: opožděné časovače a odpovědi zavolají prázdné funkce
const still = (x) => { for (let p = x; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(p))) if (k !== 'constructor' && typeof d.value === 'function') x[k] = () => {}; };

let View = BoardView; // v bazilice ji nahradí šachovnice v prostoru (js/lateran/board3d.js)

// ---------------- Hra ----------------
class Game {
  constructor({ mode, room = null, autoFlip = false, ai = null, replay = null }) {
    this.life = new AbortController(); // co partie poslouchá na okně a na dokumentu, skončí s ní (close)
    this.ends = []; // co má po sobě ještě uklidit
    this.mode = mode;
    this.replay = replay; // záznam partie z historie (jen prohlížení)
    this.viewPly = null;  // null = živá pozice, jinak počet půltahů zobrazené pozice
    this.gameId = null;
    this.ai = ai; // { color: barva stroje, level: 1..3 } v režimu proti stroji
    this.thinking = false;
    this.room = room;
    this.autoFlip = autoFlip;
    this.me = null;
    this.actions = [];
    this.state = E.initialState();
    this.hist = [];
    this.legal = [];
    this.ext = null;
    this.sel = -1;
    this.selMoves = [];
    this.reach = false;
    this.drag = null;
    this.overlayEl = null;
    this.finalShownFor = null;
    this.conclavePromptPly = -1;
    this.synced = mode === 'local';
    this.premove = null;
    this.turnAt = Date.now(); // od kdy běží právě hraný tah; turnN = kolik půltahů bylo před ním
    this.turnN = 0;
    this.conds = [];      // podmíněné předtahy: { from, to (tah soupeře), a, rf, rt (moje odpověď) }
    this.condPick = null; // rozdělaný podmíněný předtah: vybraný tah soupeře a pozice po něm
    this.selMode = 'play';
    this.foresees = true; // při výběru ukazovat svatozář (tah skončí rozhřešením)
    this.view = new View();
    this.helped = false;  // partie proti stroji s radou nebo vráceným tahem
    this.aiTurns = 0;     // pořadí přemýšlení stroje; po vráceném tahu už stará odpověď neplatí
    this.study = new Study(this, { $, toast });
    this.bindBoard();
    this.bindControls();
    this.bindKeys();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) document.title = 'Schizma'; }, { signal: this.life.signal });
  }

  // Konec partie na téhle stránce: nic z ní nesmí dál běžet, poslouchat ani se ozvat. Pro soupeře po síti je to totéž, jako když hráč stránku zavře.
  close() {
    this.gone = true;
    if (this.parting) this.parting();
    this.life.abort();
    clearInterval(this.ticking); clearInterval(this.autoTimer); clearTimeout(this.waitTimer); clearTimeout(this.seatTimer); (this.oppTimers || []).forEach(clearTimeout);
    this.aiTurns++; this.aiWait?.clear(); if (this.worker) this.worker.terminate();
    if (this.net) this.net.leave();
    this.study.close();
    this.view.close();
    this.ends.splice(0).forEach((f) => f());
    for (const x of [this.study, this.light, this.view.fx, this.view, this]) if (x) still(x);
    this.aiCall = () => new Promise(() => {}); // na odpověď stroje už nikdo nečeká
  }

  result() { return this.state.result || this.ext; }

  canAct() {
    if (this.replay || this.viewPly != null) return false;
    if (this.result() || !this.synced) return false;
    if (this.mode === 'local') return !this.ai || (this.state.turn !== this.ai.color && !this.thinking);
    return !!this.me && this.state.turn === this.me;
  }

  // Přepočítá stav a historii z this.actions (neplatný konec zahodí); tahy, které už spočítané jsou, nechá být
  rebuild() {
    const old = this.hist, L = this.actions;
    let k = 0;
    while (k < old.length && k < L.length && old[k].a === L[k]) k++;
    const hist = old.slice(0, k);
    let s = k ? hist[k - 1].after : E.initialState();
    for (; k < L.length; k++) {
      try {
        const r = E.applyAction(s, L[k]);
        hist.push({ a: L[k], color: s.turn, events: r.events, after: r.state });
        s = r.state;
      } catch (e) { break; }
    }
    this.actions = hist.map((h) => h.a);
    this.state = s;
    this.hist = hist;
  }

  act(a) {
    let r;
    try { r = E.applyAction(this.state, a); } catch (e) { sfx.error(); toast('Tento tah není podle pravidel povolen.'); return; }
    this.hist.push({ a, color: this.state.turn, events: r.events, after: r.state });
    this.actions.push(a);
    this.state = r.state;
    this.clearSel();
    this.refresh(r.events);
    this.persist();
    if (this.mode === 'online') { this.sendState(); if (this.random) this.waitMove(); }
    if (this.ai) this.aiTurn(r.events);
    if (this.mode === 'local' && this.autoFlip && !this.result()) {
      const ply = this.state.ply;
      setTimeout(() => { if (this.state.ply === ply) { this.view.setOrient(this.state.turn); this.refresh(); } }, Math.max(1100, this.view.busyMs() + 300));
    }
  }

  persist() {
    if (this.replay) return;
    if (!this.gameId) this.gameId = this.room || newRoomId();
    if (this.ai) store.set(KEY + 'ai', { a: this.actions, ext: this.ext, color: this.ai.color, level: this.ai.level, id: this.gameId, help: this.helped });
    else if (this.mode === 'local') store.set(KEY + 'local', { a: this.actions, ext: this.ext, flip: this.autoFlip, id: this.gameId });
    else {
      if (this.turnN !== this.actions.length) { this.turnN = this.actions.length; this.turnAt = Date.now(); this.warned = false; }
      store.set(KEY + 'game-' + this.room, { a: this.actions, ext: this.ext, at: this.turnAt });
    }
    this.archive();
    this.judge();
  }

  // Zásluhy: po každé změně se partie vyhodnotí znovu od prvního tahu (jen s náhodným hráčem a proti stroji kvůli Zápasu s andělem)
  judge() {
    if (!this.me || this.replay || (!this.random && !this.ai)) return;
    const res = this.result(), sign = `${this.me} ${this.actions.join(' ')} ${res ? res.reason : ''}`;
    if (sign === this.judged) return; // totéž už se vyhodnotilo
    this.judged = sign;
    const hist = this.hist.slice(), info = { level: this.ai ? this.ai.level : 0, random: !!this.random, help: this.helped };
    loadMerits().then((x) => {
      if (!x) { this.judged = ''; return; }
      const fresh = x.M.record(store, MERITS_KEY, `${this.gameId}-${this.me}`, x.M.judge(hist, this.me, res, info));
      if (!fresh.length) return;
      this.fresh = [...(this.fresh || []), ...fresh];
      // na konci partie je ukáže okno s výsledkem; samostatně se ohlásí, jen když ho hráč mezitím zavřel
      if (res && !this.finalClosed) this.finalMerits();
      else x.U.announce(fresh, { after: Math.max(900, this.view.busyMs() + 300), ...MERIT_SHOW });
    });
  }

  // Uloží partii do historie v tomto prohlížeči (nejvýš 60 posledních partií)
  archive() {
    const list = store.get(KEY + 'archive') || [];
    const i = list.findIndex((x) => x.id === this.gameId);
    const old = i >= 0 ? list[i] : null;
    if (this.actions.length < 2) {
      if (old && this.helped) store.set(KEY + 'archive', list.filter((x) => x !== old)); // vrácená až na začátek
      return;
    }
    const kind = this.ai ? 'ai' : this.mode;
    const desc = this.ai ? `Proti stroji (${LEVELS[this.ai.level].name}${this.helped ? ', s pomocí' : ''})` : this.random ? 'S náhodným hráčem' : this.mode === 'online' ? 'Online' : 'Na jednom zařízení';
    const entry = {
      id: this.gameId, kind, desc, me: this.me || null, t: old ? old.t : Date.now(), u: Date.now(),
      a: this.actions.slice(), ext: this.ext || null, res: this.result() ? { ...this.result() } : null,
    };
    if (this.helped) entry.help = true;
    if (i >= 0) list.splice(i, 1);
    list.unshift(entry);
    store.set(KEY + 'archive', list.slice(0, 60));
  }

  // ---------- procházení předchozích pozic (šipky) ----------
  shownState() {
    if (this.viewPly == null) return this.state;
    return this.viewPly === 0 ? E.initialState() : this.hist[this.viewPly - 1].after;
  }

  showPly(k, animate = false) {
    const n = this.hist.length;
    k = Math.max(0, Math.min(n, k));
    const prev = this.viewPly == null ? n : this.viewPly;
    if (k === n && !this.replay) {
      if (this.viewPly == null) return;
      this.viewPly = null;
    } else {
      this.viewPly = k;
    }
    this.clearSel();
    if (this.overlayEl && !this.overlayEl.classList.contains('final')) this.closeOverlay();
    const step = animate && k === prev + 1 && k > 0 ? this.hist[k - 1].events : null;
    this.view.flush();
    this.view.sync(this.shownState(), step);
    this.legal = this.canAct() ? E.legalMoves(this.state) : [];
    this.refreshPanels();
    if (this.viewPly == null) this.prompts(false);
  }

  navigate(cmd) {
    const n = this.hist.length;
    const cur = this.viewPly == null ? n : this.viewPly;
    if (cmd === 'prev') this.showPly(cur - 1);
    else if (cmd === 'next') this.showPly(cur + 1, true);
    else if (cmd === 'first') this.showPly(0);
    else if (cmd === 'last') this.showPly(n);
  }

  bindKeys() {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.altKey || e.ctrlKey || e.metaKey) return;
      const cmd = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last', Escape: 'last' }[e.key];
      if (!cmd || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      if (this.heatPick && e.key === 'Escape') { this.closeOverlay(); this.endHeat(); return; }
      if (this.autoTimer && cmd !== 'next') this.stopAuto();
      this.navigate(cmd);
    }, { signal: this.life.signal });
    $('nav-bar').querySelectorAll('[data-nav]').forEach((b) => {
      b.onclick = () => { if (this.autoTimer) this.stopAuto(); this.navigate(b.dataset.nav); };
    });
    $('btn-auto').onclick = () => (this.autoTimer ? this.stopAuto() : this.startAuto());
    if (window.ResizeObserver) new ResizeObserver(() => this.showMove()).observe($('moves')); // i po změně velikosti okna je vidět poslední tah
    $('moves-list').addEventListener('click', (e) => {
      const el = e.target.closest('[data-ply]');
      if (el) { if (this.autoTimer) this.stopAuto(); this.showPly(+el.dataset.ply); }
    });
  }

  startAuto() {
    if (this.viewPly == null || this.viewPly >= this.hist.length) this.showPly(0);
    let wait = 0;
    this.autoTimer = setInterval(() => {
      if ((wait -= 250) > 0) return;
      const cur = this.viewPly == null ? this.hist.length : this.viewPly;
      if (cur >= this.hist.length) { this.stopAuto(); return; }
      this.showPly(cur + 1, true);
      wait = Math.max(1500, this.view.busyMs() + 400);
    }, 250);
    this.renderNav();
  }

  stopAuto() {
    clearInterval(this.autoTimer);
    this.autoTimer = null;
    this.renderNav();
  }

  renderNav() {
    const n = this.hist.length;
    const k = this.viewPly == null ? n : this.viewPly;
    $('nav-pos').textContent = `${k} / ${n}`;
    $('btn-auto').hidden = !this.replay;
    $('btn-auto').textContent = this.autoTimer ? 'Pauza' : 'Přehrát';
    $('nav-bar').querySelector('[data-nav="prev"]').disabled = k === 0;
    $('nav-bar').querySelector('[data-nav="first"]').disabled = k === 0;
    $('nav-bar').querySelector('[data-nav="next"]').disabled = k === n;
    $('nav-bar').querySelector('[data-nav="last"]').disabled = k === n;
  }

  // ---------- vykreslení ----------
  refresh(events = null) {
    if (events && this.viewPly != null && !this.replay) this.viewPly = null; // nový tah → zpět na živou pozici
    this.legal = this.canAct() ? E.legalMoves(this.state) : [];
    if (this.sel >= 0) this.recomputeSel();
    this.view.sync(this.shownState(), this.viewPly == null ? events : null);
    this.refreshPanels();
    this.prompts(!!events);
    this.tryPremove();
  }

  // ---------- výběr figurky, tahy soupeře a předtahy ----------
  // Barva, za kterou smím zadat předtah (online a proti stroji), jinak null
  premoveColor() {
    if (this.result() || !this.synced || !this.me) return null;
    if (this.mode === 'online' || this.ai) return this.me;
    return null;
  }

  // Tahy figurky na poli sq, jako by byla na tahu její strana (pro náhled a předtahy)
  ghostMoves(sq) {
    const p = this.state.board[sq];
    if (!p || this.result()) return [];
    const st = { ...this.state, turn: p.c, conclave: null, result: null, ep: p.c === this.state.turn ? this.state.ep : -1 };
    return E.legalMoves(st).filter((m) => m.from === sq);
  }

  // Cíle předtahu: tahy, které figurka může udělat teď, a navíc všechna pole, kam by mohla dojít
  // nebo brát, až soupeř táhne (přes figurky, které se mohou pohnout, i na pole vlastních figurek,
  // které může soupeř sebrat – typicky braní zpět). Povolenost se ověří až při zahrání.
  premoveTargets(sq) {
    const p = this.state.board[sq];
    const out = this.ghostMoves(sq);
    const have = new Set(out.map((m) => m.to));
    const f0 = E.fileOf(sq), r0 = E.rankOf(sq);
    const add = (f, r) => {
      if (f < 0 || f > 7 || r < 0 || r > 7) return;
      const to = r * 8 + f;
      if (to === sq || have.has(to)) return;
      have.add(to);
      const last = p.t === 'P' && r === (p.c === 'w' ? 7 : 0);
      out.push({ from: sq, to, kind: null, promo: last ? 'Q' : undefined, pre: true });
    };
    const ray = (dirs) => { for (const [df, dr] of dirs) for (let k = 1; k < 8; k++) add(f0 + df * k, r0 + dr * k); };
    const O = [[1, 0], [-1, 0], [0, 1], [0, -1]], D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (p.t === 'P') {
      const d = p.c === 'w' ? 1 : -1;
      add(f0, r0 + d); add(f0, r0 + 2 * d); add(f0 - 1, r0 + d); add(f0 + 1, r0 + d);
    } else if (p.t === 'N' || p.t === 'C') {
      for (const [df, dr] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(f0 + df, r0 + dr);
    } else if (p.t === 'B') ray(D);
    else if (p.t === 'Q') ray([...O, ...D]);
    else if (p.t === 'K') for (const [df, dr] of [...O, ...D]) add(f0 + df, r0 + dr);
    else if (p.t === 'R') {
      const rad = E.rookHeat(p);
      for (let df = -rad; df <= rad; df++) for (let dr = -rad; dr <= rad; dr++) add(f0 + df, r0 + dr);
    }
    return out;
  }

  recomputeSel() {
    const p = this.state.board[this.sel];
    if (!p) { this.clearSel(); return; }
    if (this.canAct() && p.c === this.state.turn && !this.state.conclave) {
      this.selMode = 'play';
      this.selMoves = this.legal.filter((m) => m.from === this.sel);
    } else {
      const pc = this.premoveColor();
      const waiting = pc && !this.canAct() && !this.state.conclave && this.state.turn !== pc;
      if (waiting && this.condPick && p.c === pc) {
        // odpověď na předpokládaný tah soupeře: přesné tahy v pozici po něm
        this.selMode = 'condReply';
        this.selMoves = E.legalMoves(this.condPick.st).filter((m) => m.from === this.sel);
      } else if (waiting && p.c !== pc) {
        // figurka soupeře: zvolím tah, na který chci mít připravenou odpověď
        this.selMode = 'cond';
        this.selMoves = E.legalMoves(this.state).filter((m) => m.from === this.sel);
      } else {
        this.selMode = pc && p.c === pc && !this.canAct() ? 'pre' : 'view';
        this.selMoves = this.selMode === 'pre' ? this.premoveTargets(this.sel) : this.ghostMoves(this.sel);
      }
    }
  }

  setPremove(from, to) {
    const ms = this.selMoves.filter((m) => m.from === from && m.to === to);
    if (!ms.length) return;
    const m = ms.find((x) => x.promo === 'Q') || ms[0];
    this.premove = { from, to, a: E.sqName(from) + E.sqName(to) + (m.promo ? m.promo.toLowerCase() : '') };
    sfx.select();
    toast(`Předtah ${E.sqName(from)}–${E.sqName(to)}${m.promo ? ' (Spása v Inkvizitora)' : ''} – zahraje se, až budeš na tahu, pokud bude povolený.`, 3500);
    this.clearSel();
    this.renderMarks();
    this.renderHints();
    this.renderStory();
  }

  cancelPremove(msg) {
    if (!this.premove) return;
    this.premove = null;
    if (msg) toast(msg);
    this.renderMarks();
    this.renderStory();
  }

  // Podmíněný předtah, krok 1: tah soupeře, na který chci odpovědět
  pickCond(from, to) {
    const ms = this.selMoves.filter((m) => m.from === from && m.to === to);
    if (!ms.length) return;
    const m = ms.find((x) => x.promo === 'Q') || ms[0];
    let st;
    try { st = E.applyAction(this.state, E.moveToString(m)).state; } catch (e) { return; }
    if (st.result || st.turn !== this.me) { toast('Na tenhle tah soupeře se odpověď připravit nedá.'); return; }
    this.condPick = { from, to, st };
    sfx.select();
    toast(`Když soupeř zahraje ${E.sqName(from)}–${E.sqName(to)}… Teď vyber svou figurku a kam s ní odpovíš.`, 4000);
    this.clearSel();
    this.renderMarks(); this.renderHints(); this.renderStory();
  }

  // Podmíněný předtah, krok 2: moje odpověď (nahradí dřívější odpověď na stejný tah)
  setCond(from, to) {
    const ms = this.selMoves.filter((m) => m.from === from && m.to === to);
    const c = this.condPick;
    if (!ms.length || !c) return;
    const m = ms.find((x) => x.promo === 'Q') || ms[0];
    const a = E.sqName(from) + E.sqName(to) + (m.promo ? m.promo.toLowerCase() : '');
    this.conds = this.conds.filter((x) => !(x.from === c.from && x.to === c.to)).concat({ from: c.from, to: c.to, a, rf: from, rt: to });
    this.condPick = null;
    sfx.select();
    toast(`Připraveno: když soupeř zahraje ${E.sqName(c.from)}–${E.sqName(c.to)}, odpovíš ${E.sqName(from)}–${E.sqName(to)}.`, 3500);
    this.clearSel();
    this.renderMarks(); this.renderHints(); this.renderStory();
  }

  cancelConds(msg) {
    if (!this.conds.length && !this.condPick) return false;
    this.conds = []; this.condPick = null;
    if (msg) toast(msg);
    this.renderMarks(); this.renderStory();
    return true;
  }

  // přesný tah předtahu, nebo jeho varianta s volbou Hranice (rozpálí se ta s nižším Žárem)
  premoveAction(a) {
    const la = E.legalActions(this.state);
    if (la.includes(a)) return a;
    return la.find((x) => x.startsWith(a + '>')) || null;
  }

  tryPremove() {
    if (this.conds.length || this.condPick) {
      if (this.result()) { this.conds = []; this.condPick = null; }
      else if (this.canAct() && !this.state.conclave) {
        // soupeř táhl: zahraje se odpověď na jeho tah, ostatní podmíněné předtahy propadnou
        const last = this.actions[this.actions.length - 1] || '';
        const hit = this.conds.find((x) => last.slice(0, 4) === E.sqName(x.from) + E.sqName(x.to));
        this.conds = []; this.condPick = null;
        if (hit) { const [f, t] = [hit.rf, hit.rt]; this.premove = { from: f, to: t, a: hit.a, cond: true }; }
        this.renderMarks(); this.renderStory();
      }
    }
    const pm = this.premove;
    if (!pm || !this.canAct() || this.state.conclave) return;
    if (this.result()) { this.premove = null; return; }
    if (!this.premoveAction(pm.a)) {
      this.cancelPremove('Předtah už není povolený – zrušen.');
      return;
    }
    const ply = this.state.ply;
    setTimeout(() => {
      if (this.premove !== pm) return;
      this.premove = null;
      const a = this.state.ply === ply && this.canAct() ? this.premoveAction(pm.a) : null;
      if (a) this.act(a);
      else this.refreshPanels();
    }, 280);
  }

  refreshPanels() {
    music.setMood(this.state.crusade.w || this.state.crusade.b ? 'crusade' : 'normal');
    this.renderNav();
    this.renderBoardMood();
    this.renderMarks();
    this.renderHints();
    this.renderPlayers();
    this.renderMoves();
    this.renderStory();
    this.renderControls();
    this.study.render();
    this.view.showArrows(this.study.arrows());
    this.renderBanners();
    this.renderNet();
  }

  renderBoardMood() {
    const st = this.shownState();
    const live = this.viewPly == null || this.viewPly === this.hist.length;
    const res = live ? this.result() : null;
    this.view.mood({ sede: !res && !!st.conclave, viewing: this.viewPly != null && !this.replay, loser: res && res.winner ? other(res.winner) : null });
  }

  renderMarks() {
    const st = this.shownState();
    const last = new Set();
    const upto = this.viewPly == null ? this.hist.length : this.viewPly;
    for (let i = upto - 1; i >= 0; i--) {
      const a = this.hist[i].a;
      if (a[0] === '@') continue;
      last.add(E.sqIndex(a.slice(0, 2)));
      last.add(E.sqIndex(a.slice(2, 4)));
      break;
    }
    const map = { last, sel: new Set(this.sel >= 0 ? [this.sel] : []) };
    if (this.premove) map.pre = new Set([this.premove.from, this.premove.to]);
    if (this.conds.length || this.condPick) {
      map.cond = new Set();
      for (const x of this.conds) { map.cond.add(x.from); map.cond.add(x.to); (map.pre = map.pre || new Set()).add(x.rf); map.pre.add(x.rt); }
      if (this.condPick) { map.cond.add(this.condPick.from); map.cond.add(this.condPick.to); }
    }
    if (this.reach) {
      const c = this.mode !== 'local' && this.me ? this.me : st.turn;
      map.reach = new Set(E.rookReachSquares(st, c));
      map.reach2 = new Set(E.rookReachSquares(st, other(c)));
    }
    // Papež v Zajetí Křižáka (řetěz) a Papež v dosahu soupeřových Hranic (hrozí mu poprava)
    if (!st.result) {
      map.captive = new Set();
      map.captor = new Set();
      for (const c of ['w', 'b']) {
        for (const x of E.captives(st, c)) { map.captive.add(x.sq); x.by.forEach((j) => map.captor.add(j)); }
      }
      map.danger = new Set();
      for (const c of ['w', 'b']) {
        const ps = E.popeSquare(st, c);
        if (ps >= 0 && E.inRookReach(st, other(c), ps)) map.danger.add(ps);
      }
    }
    if (this.state.conclave && this.canAct()) map.choice = new Set(this.state.conclave.options);
    this.view.mark(map);
    for (const el of this.view.els.values()) el.classList.toggle('chained', !!(map.captive && map.captive.has(el._sq) && (el._t === 'K' || el._t === 'B')));
  }

  renderHints() {
    const list = [];
    if (this.sel >= 0) {
      const byTo = new Map();
      for (const m of this.selMoves) if (!byTo.has(m.to)) byTo.set(m.to, m);
      for (const [to, m] of byTo) {
        let absolve = false;
        if (this.foresees) try { absolve = E.applyAction(this.state, E.moveToString(m)).events.some((e) => e.type === 'absolve'); } catch (e) { /* nic */ }
        let cls = 'hint' + (this.selMode === 'play' ? '' : this.selMode === 'pre' || this.selMode === 'condReply' ? ' pre' : this.selMode === 'cond' ? ' cond' : ' ghost');
        let inner = '';
        if (m.kind) {
          cls += ' cap ' + (m.kind === 'penance' ? 'pen' : 'clean');
          inner += '<div class="ring"></div>';
          const ic = CAP_ICON[m.kind];
          if (ic) inner += `<div class="badge">${ic}</div>`;
        } else inner += '<div class="dotm"></div>';
        if (absolve) inner += `<div class="badge2">${ICON.halo}</div>`;
        else if (m.promo) inner += `<div class="badge2">${ICON.crown}</div>`;
        list.push({ sq: to, cls, inner });
      }
    }
    this.view.showHints(list);
  }

  captured(byColor) {
    const out = [];
    for (const h of this.hist.slice(0, this.viewPly == null ? this.hist.length : this.viewPly)) {
      for (const e of h.events) if (e.type === 'capture' && e.by.c === byColor) out.push(e.piece);
    }
    return out;
  }

  presence(c) {
    if (this.mode !== 'online') {
      if (!this.ai) return '';
      if (c !== this.ai.color) return 'ty';
      return `stroj · ${LEVELS[this.ai.level].name}${this.thinking ? ' · přemýšlí…' : ''}`;
    }
    if (c === this.me) return 'ty';
    if (!this.synced || this.seatTimer) return 'načítám…';
    if (!this.seats || !this.seats[c]) return this.me ? 'čeká se na soupeře…' : 'volné místo';
    if (this.opp && this.opp.seen) return 've hře';
    return this.missing() > 12000 ? 'není ve hře' : 'připojen';
  }

  // Jak dlouho (ms) o soupeři nevím. Na „hi“ odpoví „here“; když odejde, řekne to za něj server zprávou „gone“.
  waitMove() { this.waits = Date.now(); clearTimeout(this.waitTimer); this.waitTimer = setTimeout(() => this.refreshPanels(), 90100); } // od kdy čekám na soupeřův tah
  missing() { return this.me && !this.opp.seen && this.opp.lost ? Date.now() - this.opp.lost : 0; }
  lose() {
    this.opp = { seen: false, lost: Date.now() };
    (this.oppTimers || []).forEach(clearTimeout);
    this.oppTimers = [12100, 15100, 25100].map((ms) => setTimeout(() => this.refreshPanels(), ms));
  }

  renderPlayers() {
    const st = this.shownState();
    const res = st.result || (this.viewPly == null ? this.result() : null);
    const put = (el, c) => {
      const turn = !res && st.turn === c;
      el.className = 'player' + (turn ? ' turn' : '');
      const conclave = st.conclave && st.conclave.color === c;
      const mark = turn ? `<span class="turnmark">${conclave ? 'KONKLÁVE' : 'NA TAHU'}</span>` : '';
      const left = turn && this.random && this.synced && this.actions.length > 1 && this.viewPly == null ? Lim.IDLE - (Date.now() - this.turnAt) : Infinity;
      const pres = this.presence(c), meta = [pres === 'ty' ? '' : pres, left <= Lim.WARN ? `<span class="left${left <= Lim.LAST ? ' last' : ''}">na tah zbývá ${Lim.clock(left)}</span>` : ''].filter(Boolean).join(' · ');
      const caps = this.captured(c).map((p) => mini(p.t, p.c)).join('');
      const lvs = st.board.filter((p) => p && p.c === c && p.t === 'R').map((p) => E.rookHeat(p));
      const lv = Math.max(1, ...lvs);
      const heat = `<span class="heatbadge lv${lv}" title="Žár Hranic (každá Hranice zvlášť): ${lvs.join(' a ')}">${ICON.heat}Žár ${lvs.join('·')}</span>`;
      const cru = st.crusade[c] ? `<span class="crubadge" title="Křížová výprava vyhlášena">${ICON.cross}</span>` : '';
      el.innerHTML = `<span class="disc ${c}"></span><div><div class="who">${PLAYER[c]}${pres === 'ty' ? ' (ty)' : ''} ${heat}${cru}</div>`
        + `<div class="meta">${meta ? meta + ' ' : ''}${mark}</div></div><div class="caps">${caps}</div>`;
    };
    put($('pl-top'), other(this.view.orient));
    put($('pl-bottom'), this.view.orient);
  }

  moveHTML(h) {
    if (h.a[0] === '@') return `${ICON.crown} konkláve ${h.a.slice(1)}`;
    const mv = h.events.find((e) => e.type === 'move');
    const cap = h.events.find((e) => e.type === 'capture');
    let s = `${mini(mv.piece.t, mv.piece.c)}${E.sqName(mv.from)}${cap ? '×' : '–'}${E.sqName(mv.to)}`;
    if (cap) s += CAP_ICON[cap.kind] || '';
    const pr = h.events.find((e) => e.type === 'promote');
    if (pr) {
      const cr = h.events.find((e) => e.type === 'crusade' && e.ids.includes(pr.id));
      s += `${ICON.crown}${mini(cr ? 'C' : pr.t, mv.piece.c)}`;
    }
    if (h.events.some((e) => e.type === 'absolve')) s += ICON.halo;
    if (h.events.some((e) => e.type === 'popeFall')) s += ' †';
    if (h.events.some((e) => e.type === 'crusade')) s += ICON.cross;
    if (h.events.some((e) => e.type === 'heat')) s += ICON.heat;
    if (h.events.some((e) => e.type === 'monitum')) s += ICON.monitum;
    if (h.events.some((e) => e.type === 'captive')) s += ICON.chain;
    return s;
  }

  // Řádky, které už v zápisu stojí, se nekreslí znovu: v dlouhé partii by jinak každý tah trval stovky milisekund
  renderMoves() {
    const entries = [];
    this.hist.forEach((h, i) => {
      if (!h.html) h.html = this.moveHTML(h);
      const last = entries[entries.length - 1];
      if (last && last.color === h.color) { last.html += ', ' + h.html; last.ply = i + 1; } else entries.push({ color: h.color, html: h.html, ply: i + 1 });
    });
    const pairs = [];
    for (const e of entries) {
      const cur = pairs[pairs.length - 1];
      if (e.color === 'b' && cur && !cur.b) cur.b = e;
      else pairs.push(e.color === 'w' ? { w: e } : { w: null, b: e });
    }
    const cell = (e) => (e ? `<span class="mv" data-ply="${e.ply}">${e.html}</span>` : '<span class="mv">…</span>');
    const rows = pairs.map((r, i) => `<li data-n="${i + 1}">${cell(r.w)}${r.b ? cell(r.b) : '<span></span>'}</li>`);
    const list = $('moves-list'), old = this.moveRows || [];
    let k = 0;
    while (k < rows.length && rows[k] === old[k]) k++;
    if (!old.length) list.textContent = '';
    while (list.children.length > k) list.lastElementChild.remove();
    if (k < rows.length) list.insertAdjacentHTML('beforeend', rows.slice(k).join(''));
    this.moveRows = rows;
    const was = list.querySelector('.last'), now = list.querySelector(`[data-ply="${this.viewPly == null ? this.hist.length : this.viewPly}"]`);
    if (was !== now) { if (was) was.classList.remove('last'); if (now) now.classList.add('last'); }
    this.showMove();
  }

  // zápis je odrolovaný na poslední tah; kdo se dívá zpátky, vidí právě ukázaný tah
  showMove() {
    const box = $('moves');
    box.classList.toggle('tight', box.clientHeight < 56); // místo jen na zlomek řádku (vedle otevřeného rozboru)
    const cur = this.viewPly == null ? null : box.querySelector('.mv.last');
    if (cur) box.scrollTop += cur.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - cur.offsetHeight) / 2;
    else box.scrollTop = this.viewPly === 0 ? 0 : box.scrollHeight;
  }

  narrate(evs) { return narrate(evs); }

  resultText(r) {
    if (r.reason === 'draw') return 'Remíza dohodou.';
    const L = PLAYER[other(r.winner)], W = PLAYER[r.winner];
    return {
      anathema: `Exstirpatio! ${L} Papež padl a není žádný způsobilý Kardinál (bezúhonný a mimo Zajetí), kterého by šlo dosadit na papežský stolec. Vítězí ${W}.`,
      interdict: `Abjuratio! ${L} nemá žádný tah aktivní figurkou (Hranice se nepočítají) a prohrává abjurací. Vítězí ${W}.`,
      resign: `${L} se vzdal. Vítězí ${W}.`,
      away: `${L} opustil partii a do tří minut se nevrátil. Vítězí ${W}.`,
      idle: `${L} pět minut netáhl. Vítězí ${W}.`,
    }[r.reason] || `Vítězí ${W}.`;
  }

  renderStory() {
    const upto = this.viewPly == null ? this.hist.length : this.viewPly;
    const last = this.hist[upto - 1];
    const lines = last ? this.narrate(last.events) : ['Hra začíná. Ať je vaše svědomí čisté.'];
    const res = upto === this.hist.length ? this.result() : null;
    let status;
    if (this.viewPly != null && upto < this.hist.length) {
      status = `<b>${this.replay ? 'Záznam partie' : 'Prohlížíš starší pozici'}</b> – půltah ${upto} z ${this.hist.length}.`
        + (this.replay ? '' : ' Esc vrátí živou partii.');
    } else if (res) status = `<b>${this.resultText(res)}</b>`;
    else if (this.state.conclave) {
      const c = this.state.conclave.color;
      status = `<b>Konkláve!</b> ${PLAYER[c]}${c === this.me ? ' (ty)' : ''} volí nového Papeže z bezúhonných Kardinálů mimo Zajetí.`;
    } else {
      const t = this.state.turn;
      const machine = this.ai && t === this.ai.color;
      status = `Na tahu: <b>${PLAYER[t]}</b>${t === this.me ? ' (ty)' : ''}${machine ? (this.thinking ? ' – stroj přemýšlí…' : ' (stroj)') : ''}.`;
    }
    let hint = '';
    if (this.sel >= 0) {
      const p = this.state.board[this.sel];
      if (p) hint = this.pieceTip(p);
    }
    let extra = '';
    const condTxt = this.conds.map((x) => `${E.sqName(x.from)}–${E.sqName(x.to)} → <b>${E.sqName(x.rf)}–${E.sqName(x.rt)}</b>`).join(', ');
    if (this.condPick) extra = `<div class="tip pre">Když soupeř zahraje <b>${E.sqName(this.condPick.from)}–${E.sqName(this.condPick.to)}</b>, odpovíš… vyber svou figurku a cíl.</div>`;
    else if (this.premove || this.conds.length) extra = `<div class="tip pre">${this.premove ? `Předtah: <b>${E.sqName(this.premove.from)}–${E.sqName(this.premove.to)}</b>${condTxt ? '. ' : ''}` : ''}${condTxt ? 'Když soupeř zahraje ' + condTxt : ''} – vše zruší klepnutí na prázdné pole.</div>`;
    else if (this.sel >= 0 && this.selMode === 'cond') extra = '<div class="tip pre">Klepni, kam soupeř možná táhne, a pak vyber svou odpověď: zahraje se, jen když to opravdu udělá.</div>';
    else if (this.sel >= 0 && this.selMode === 'pre') extra = '<div class="tip pre">Není tvůj tah – klikni na cílové pole a zadáš <b>předtah</b>.</div>';
    const advice = this.study.words();
    if (advice) extra += `<div class="tip advice">${advice}</div>`;
    const fresh = this.storyLen !== upto;
    this.storyLen = upto;
    const cls = fresh ? 'ev new' : 'ev';
    const el = $('story');
    el.innerHTML = lines.map((l) => `<div class="${cls}">${l}</div>`).join('')
      + `<div class="ev">${status}</div>` + (hint ? `<div class="tip">${hint}</div>` : '') + extra;
    if (advice) el.scrollTop = el.scrollHeight; else if (fresh) el.scrollTop = 0; // rada je na konci, dlouhé vyprávění by ji schovalo
  }

  pieceTip(p) {
    let s = INFO[p.t] + (p.pen ? ' <b>' + PEN_INFO[p.t] + '</b>' : '');
    const sq = this.state.board.indexOf(p);
    if ((p.t === 'K' || p.t === 'B') && sq >= 0 && E.isCaptiveAt(this.state, sq)) {
      s += ` <b>Je v Zajetí Křižáka – nesmí se pohnout ani zpovídat${p.t === 'B' ? ' a nemůže do Konkláve' : ''}, dokud Křižák neodskočí nebo nepadne.</b>`;
    }
    if (p.t === 'R') {
      const lv = E.rookHeat(p);
      s += ` <b>Žár ${lv}. úrovně – dosah i skok ${lv} pole${lv < E.MAX_HEAT ? '' : ' (maximum)'}.</b>`;
    }
    return s;
  }

  renderControls() {
    const res = this.result();
    const online = this.mode === 'online';
    const seated = (!online || !!this.me) && !this.replay;
    $('btn-draw').hidden = $('btn-resign').hidden = !seated || !!res;
    $('btn-draw').disabled = online && (!this.synced || !!(this.offer && this.offer.c === this.me));
    $('btn-resign').disabled = online && !this.synced;
    const tip = this.study.current();
    $('btn-advise').hidden = !this.ai || !!res;
    $('btn-advise').disabled = this.study.asking || !this.canAct() || !!(tip && tip.full);
    $('btn-advise').textContent = tip && !tip.full ? 'Ukázat tah' : 'Rada';
    $('btn-undo').hidden = !this.ai || (!!res && !this.canUndo());
    $('btn-undo').disabled = !this.canUndo();
    $('btn-study').hidden = !this.canStudy();
    $('btn-study').disabled = this.study.part != null;
    $('btn-study').textContent = this.study.shown ? 'Skrýt rozbor' : 'Rozbor partie';
    $('btn-again').hidden = !res || !seated;
    $('btn-next').hidden = !res || !seated || !this.random;
    $('btn-reach').classList.toggle('on', this.reach);
    $('btn-turns').hidden = !lat || this.mode !== 'local' || !!this.ai || !!this.replay || !!res; $('btn-turns').classList.toggle('on', this.autoFlip);
    $('btn-new').hidden = false;
  }

  renderBanners() {
    const b = [];
    if (this.mode === 'online') {
      if (this.offer && !this.result() && this.offer.n === this.actions.length) {
        if (this.offer.c !== this.me && this.me) {
          b.push(`<div class="banner">Soupeř nabízí <b>remízu</b>.<div class="row"><button class="btn small primary" data-act="accept">Přijmout</button><button class="btn small" data-act="decline">Odmítnout</button></div></div>`);
        } else if (this.offer.c === this.me) {
          b.push('<div class="banner">Nabídka remízy odeslána, čeká se na odpověď soupeře.</div>');
        }
      }
      if (this.rematch && this.me) {
        b.push(`<div class="banner">Soupeř tě vyzývá k <b>odvetě</b> – budeš hrát za ${SIDE[this.rematch.c]}.<div class="row"><button class="btn small primary" data-act="rematch-yes">Přijmout odvetu</button></div></div>`);
      }
      if (this.random && this.me && this.synced && !this.result()) {
        const here = this.seats[other(this.me)], gap = this.missing();
        const idle = here && this.actions.length < 2 && this.state.turn !== this.me && Date.now() - this.waits > 90000;
        const going = this.actions.length > 1; // oba už táhli: kdo se nevrátí, prohrává
        const msg = !here && gap > 15000 ? 'Soupeř nedorazil.' : here && gap > 25000 ? (going ? `Soupeř odešel. Když se nevrátí do <b data-left>${Lim.clock(Lim.AWAY - gap)}</b>, partie je tvoje.` : 'Soupeř odešel. Můžeš na něj počkat, nebo hledat dalšího.') : idle ? 'Soupeř zatím netáhl.' : '';
        if (msg) b.push(`<div class="banner">${msg}<div class="row"><button class="btn small${going ? '' : ' primary'}" data-act="next">${going ? 'Nečekat a hledat dalšího' : 'Hledat dalšího soupeře'}</button></div></div>`);
      }
      if (this.oldVersion) b.push('<div class="banner warn">Do místnosti přišla zpráva ze starší verze hry (jiná pravidla). Obnovte prosím oba stránku (Ctrl+F5); starou rozehranou partii nelze dohrát – založte novou.</div>');
      if (this.seatClash) b.push('<div class="banner warn">Za tvou barvu je přihlášeno ještě jiné okno nebo zařízení. Hraj prosím jen z jednoho.</div>');
      if (this.synced && !this.me && !this.overlayEl && !this.seatTimer) {
        const takeover = ['w', 'b'].map((c) => `<button class="btn small" data-act="seat-${c}">Hrát za ${SIDE[c]}</button>`).join('');
        b.push(`<div class="banner">Sleduješ hru jako divák.<div class="row">${takeover}</div></div>`);
      }
    }
    const el = $('banners');
    el.innerHTML = b.join('');
    el.querySelectorAll('[data-act]').forEach((btn) => { btn.onclick = () => this.onBanner(btn.dataset.act); });
  }

  onBanner(act) {
    if (act === 'accept' && this.offer) this.net.send({ k: 'accept', id: this.cid, c: this.me, n: this.offer.n, ...this.statePayload() });
    if (act === 'decline' && this.offer) { this.net.send({ k: 'decline', id: this.cid, c: this.me, n: this.offer.n }); this.offer = null; this.refreshPanels(); }
    if (act === 'rematch-yes' && this.rematch) this.rematchNow();
    if (act === 'next') {
      if (!this.result()) store.set(KEY + 'rnd-' + this.room, 'opuštěná'); // úvod ji už nebude nabízet k pokračování
      location.hash = 'nahodny=1';
    }
    if (act === 'seat-w' || act === 'seat-b') {
      const c = act.slice(5);
      const taken = this.seats && this.seats[c];
      this.confirm('Převzít místo', taken
        ? `Za ${SIDE[c]} už někdo hraje. Převezmi místo jen tehdy, když jsi to ty na jiném zařízení.`
        : `Budeš hrát za ${SIDE[c]}.`, 'Převzít', () => this.claim(c));
    }
  }

  renderNet() {
    const panel = $('net-text').closest('.panel');
    if (this.mode !== 'online') { panel.hidden = true; return; }
    panel.hidden = false;
    const s = this.netStatus || 'connecting';
    const txt = {
      connecting: ['warn', 'Připojování k herní místnosti…'],
      online: ['ok', 'Připojeno k herní místnosti'],
      reconnecting: ['warn', 'Obnovuji spojení…'],
      offline: ['bad', 'Bez spojení se serverem – zkouším znovu…'],
      sendfail: ['bad', 'Tah se nepodařilo odeslat – zkouším znovu…'],
      limited: ['bad', 'Server dočasně omezil počet zpráv – čekám a zkusím to znovu.'],
    }[s] || ['warn', s];
    $('net-dot').className = 'dot ' + txt[0];
    $('net-text').textContent = txt[1] + (this.unsent ? ` (neodesláno: ${this.unsent})` : '');
    const inv = $('invite');
    const alone = this.synced && this.me && this.seats && !this.seats[other(this.me)];
    inv.hidden = !alone || this.random;
    if (!inv.hidden) $('invite-url').value = `${location.origin}${location.pathname}#hra=${this.room}&ceka=${this.me}`;
    const chat = $('chat'), hide = !!alone && !this.chat.length; // dokud soupeř nepřijde, není si s kým psát a pozvánka má víc místa
    if (chat.hidden !== hide) { chat.hidden = hide; $('chat-log').scrollTop = 1e6; } // skrytý prvek rolovat nejde, tak až teď
    if (alone && this.random && s === 'online') { $('net-dot').className = 'dot warn'; $('net-text').textContent = 'Čekám, až soupeř dorazí…'; }
  }

  // ---------- výzvy a překryvy ----------
  prompts(animated) {
    const res = this.result();
    const delay = animated ? Math.max(1500, this.view.busyMs() + 200) : 0;
    const key = this.actions.length + ':' + (res ? res.reason : '');
    if (res && this.finalShownFor !== key) {
      this.finalShownFor = key;
      if (animated && this.ai && this.ai.level === 4 && res.winner === this.me && !this.helped) gainThing('srdce', delay + 2600); // po Serafínovi zůstane jeho hořící srdce; za výhru s pomocí ne
      setTimeout(() => { if (this.result()) this.showFinal(this.result()); }, delay);
      return;
    }
    if (!res && this.state.conclave && this.canAct() && this.conclavePromptPly !== this.state.ply) {
      this.conclavePromptPly = this.state.ply;
      const n = this.state.conclave.options.length;
      setTimeout(() => {
        if (!this.state.conclave) return;
        this.openOverlay(`<div class="box"><h2>Papež padl!</h2><p>Konkláve: vyber jednoho ze svých ${n} bezúhonných Kardinálů – stane se novým Papežem.</p>`
          + '<div class="row"><button class="btn primary" data-close>Vybrat na šachovnici</button></div></div>', (ov) => {
          ov.querySelector('[data-close]').onclick = () => this.closeOverlay();
        });
      }, animated ? Math.max(1800, this.view.busyMs() + 150) : 0);
    }
  }

  openOverlay(html, bind, cls = '') {
    this.closeOverlay();
    const ov = document.createElement('div');
    ov.className = 'overlay ' + cls;
    ov.innerHTML = html;
    document.querySelector('.frame').appendChild(ov);
    this.overlayEl = ov;
    if (bind) bind(ov);
  }

  closeOverlay() {
    if (!this.overlayEl) return;
    if (this.overlayEl.classList.contains('final')) this.finalClosed = true;
    this.overlayEl.remove(); this.overlayEl = null;
  }

  confirm(title, text, ok, cb) {
    this.openOverlay(`<div class="box"><h2>${title}</h2><p>${text}</p><div class="row">`
      + `<button class="btn primary" data-ok>${ok}</button><button class="btn" data-x>Zpět</button></div></div>`, (ov) => {
      ov.querySelector('[data-ok]').onclick = () => { this.closeOverlay(); cb(); };
      ov.querySelector('[data-x]').onclick = () => this.closeOverlay();
    });
  }

  // dokončení Inkvizice vedle dvou Hranic: jako u Konkláve hráč klepne přímo na Hranici, kterou rozpálí
  askHeat(ms) {
    const m0 = ms[0], p = this.state.board[m0.from], el = p && this.view.els.get(p.id);
    this.clearSel();
    this.heatPick = { ms, el };
    if (el) this.view.putOn(el, m0.to); // Inkvizitor zatím stojí na cílovém poli, tah se dokončí až volbou
    this.view.mark({ choice: new Set(ms.map((m) => m.heatRook)), sel: new Set([m0.to]) });
    this.openOverlay('<div class="box"><h2>Dokončení Inkvizice</h2><p>Inkvizitor stojí u dvou Hranic. Klepni na tu, kterou rozpálíš.</p>'
      + '<div class="row"><button class="btn primary" data-close>Vybrat na šachovnici</button></div></div>', (ov) => {
      ov.querySelector('[data-close]').onclick = () => this.closeOverlay();
    });
  }

  // klepnutí mimo Hranice volbu zruší; vrací vybraný tah, nebo null
  endHeat(sq = -1) {
    const h = this.heatPick;
    if (!h) return null;
    this.heatPick = null;
    if (h.el) this.view.putBack(h.el);
    this.renderMarks();
    return h.ms.find((m) => m.heatRook === sq) || null;
  }

  askPromo(ms) {
    const c = this.state.turn;
    const crusade = this.state.crusade[c];
    const opts = E.PROMOS.map((t) => {
      const shown = t === 'N' && crusade ? 'C' : t;
      return `<button type="button" data-t="${t}">${mini(shown, c)}<small>${NAME[shown]}</small></button>`;
    }).join('');
    this.openOverlay(`<div class="box"><h2>Spása!</h2><p>Poutník došel na konec cesty a je vykoupen. V co se promění?</p>`
      + `<div class="promo-opts">${opts}</div><div class="row" style="margin-top:12px"><button class="btn small ghost" data-x>Zpět</button></div></div>`, (ov) => {
      ov.querySelectorAll('[data-t]').forEach((b) => {
        b.onclick = () => {
          this.closeOverlay();
          const m = ms.find((x) => x.promo === b.dataset.t);
          if (m) this.act(E.moveToString(m));
        };
      });
      ov.querySelector('[data-x]').onclick = () => this.closeOverlay();
    });
  }

  showFinal(r) {
    music.react([{ type: 'gameover' }]);
    if (r.reason === 'draw') sfx.draw();
    else if (!this.me || r.winner === this.me) sfx.win();
    else sfx.lose();
    const title = { anathema: 'Exstirpatio', interdict: 'Abjuratio', resign: 'Kapitulace', away: 'Kontumace', idle: 'Kontumace', draw: 'Remíza' }[r.reason] || 'Konec hry';
    let me = '';
    if (this.me && r.winner) me = r.winner === this.me ? '<p><b>Vítězíš! Tvé svědomí je čisté.</b></p>' : '<p><b>Prohráváš. Čas na pokání.</b></p>';
    const canRematch = this.mode === 'local' || !!this.me;
    this.openOverlay(`<div class="box"><h2>${title}</h2><p>${this.resultText(r)}</p>${me}<div class="row">`
      + (canRematch ? `<button class="btn primary" data-re>Odveta</button>` : '')
      + (this.random && this.me ? '<button class="btn" data-next>Další soupeř</button>' : '')
      + (this.canUndo() ? '<button class="btn" data-undo>Vrátit tah</button>' : '')
      + (this.canStudy() ? '<button class="btn" data-study>Rozbor partie</button>' : '')
      + '<button class="btn" data-x>Prohlédnout desku</button></div></div>', (ov) => {
      const on = (what, go) => { const b = ov.querySelector(`[data-${what}]`); if (b) b.onclick = go; };
      on('re', () => this.rematchNow());
      on('next', () => { location.hash = 'nahodny=1'; });
      on('undo', () => this.askHelp(() => this.undo()));
      on('study', () => { this.closeOverlay(); this.study.open(); });
      ov.querySelector('[data-x]').onclick = () => this.closeOverlay();
    }, 'final');
    this.finalMerits();
    this.finalRematch();
  }

  // Výzva k odvetě v okně s výsledkem: pruh vedle desky je pod ním schovaný
  finalRematch() {
    const ov = this.overlayEl, re = this.rematch && ov && ov.classList.contains('final') && ov.querySelector('[data-re]');
    if (!re) return;
    re.textContent = 'Přijmout odvetu';
    if (!ov.querySelector('.final-re')) re.closest('.row').insertAdjacentHTML('beforebegin', `<p class="final-re">Soupeř tě vyzývá k <b>odvetě</b>, budeš hrát za ${SIDE[this.rematch.c]}.</p>`);
  }

  // Zásluhy z této partie v okně s výsledkem; vyhodnocení může skončit dřív i později, než se okno otevře
  finalMerits() {
    const ov = this.overlayEl;
    if (!this.fresh || !ov || !ov.classList.contains('final')) return;
    merits.U.hush();
    let div = ov.querySelector('.final-merits');
    if (!div) {
      div = document.createElement('div');
      ov.querySelector('.row').before(div);
      div.onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) openBook('zasluhy', b.dataset.id); };
    }
    div.className = 'final-merits' + (this.fresh.length > 3 ? ' many' : '');
    div.innerHTML = '<b>Nové zásluhy</b>' + merits.U.names(this.fresh);
    setTimeout(() => { if (div.isConnected) sfx.seal(); }, 700); // až dozní fanfára
  }

  async rematchNow() {
    if (this.ai) {
      store.del(KEY + 'ai');
      location.hash = `stroj=${this.ai.color}&uroven=${this.ai.level}`;
      return;
    }
    if (this.mode === 'local') {
      store.del(KEY + 'local');
      location.reload();
      return;
    }
    const enter = (room, c) => {
      store.set(KEY + 'seat-' + room, c);
      if (this.random) store.set(KEY + 'rnd-' + room, true);
      location.hash = 'hra=' + room;
    };
    // Soupeř už odvetu navrhl → připojíme se k jeho místnosti, nezakládáme novou
    if (this.rematch) { enter(this.rematch.room, this.rematch.c); return; }
    const room = newRoomId(), c = other(this.me), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    this.closeOverlay();
    toast('Zakládám odvetu…');
    await Promise.race([this.net.send({ k: 'rematch', id: this.cid, c, room }), wait(8000)]);
    await wait(700); // klikli na odvetu oba naráz? Sejdou se v místnosti s menším číslem.
    if (this.gone) return; // hráč mezitím odešel do lodi
    enter(this.rematch && this.rematch.room < room ? this.rematch.room : room, c);
  }

  // ---------- pomoc proti stroji a rozbor ----------
  // Poslední vlastní akce hráče (tah nebo volba v konkláve), -1 = ještě netáhl
  myLast() { let k = this.hist.length - 1; while (k >= 0 && this.hist[k].color !== this.me) k--; return k; }

  canUndo() { const r = this.result(); return !!this.ai && this.myLast() >= 0 && (!r || (!!r.winner && r.winner !== this.me)); }

  // Rozbor jen u partie, která skončila (nebo ji už nikdo nedohraje): za běhu by prozradil, co hrát
  canStudy() {
    if (this.hist.length < 6) return false;
    const r = this.replay;
    if (this.result() || !r) return !!this.result();
    if (r.kind === 'online') return /náhodn/.test(r.desc) && Date.now() - r.u > 864e5; // partie s přítelem může pokračovat kdykoli
    const now = store.get(KEY + r.kind); // poslední rozehraná partie toho druhu
    return !now || now.id !== r.id;
  }

  // První pomoc v partii se potvrzuje jen tomu, kdo tím o něco přijde: o úroveň Zápasu s andělem, kterou ještě nemá
  async askHelp(go) {
    if (this.helped) { go(); return; }
    const yes = () => { this.helped = true; this.persist(); go(); };
    const x = await loadMerits(), have = x ? x.M.read(store, MERITS_KEY).andel : 0;
    if (have >= this.ai.level) yes();
    else this.confirm('Hrát s pomocí?', 'Rada i vrácený tah jsou pomoc. Když v téhle partii vyhraješ, do zásluhy Zápas s andělem se výhra nezapočítá.', 'Hrát s pomocí', yes);
  }

  // Vrátí poslední vlastní tah i s odpovědí stroje
  undo() {
    const k = this.myLast();
    if (!this.canUndo()) return;
    this.aiTurns++;
    this.thinking = false;
    this.actions = this.actions.slice(0, k);
    this.ext = null;
    this.rebuild();
    this.viewPly = null;
    this.premove = null; this.conds = []; this.condPick = null;
    this.clearSel();
    this.closeOverlay();
    this.finalShownFor = null; this.finalClosed = false; this.conclavePromptPly = -1;
    this.study.close();
    this.view.flush();
    this.persist();
    this.refresh();
  }

  // ---------- ovládání ----------
  bindControls() {
    $('btn-advise').onclick = () => this.askHelp(() => this.study.advise());
    $('btn-undo').onclick = () => this.askHelp(() => this.undo());
    $('btn-study').onclick = () => { this.closeOverlay(); this.study.toggle(); };
    $('btn-again').onclick = () => this.rematchNow();
    $('btn-next').onclick = () => { location.hash = 'nahodny=1'; };
    $('btn-flip').onclick = () => { this.view.setOrient(other(this.view.orient)); this.refresh(); };
    $('btn-turns').onclick = () => { this.autoFlip = !this.autoFlip; if (this.autoFlip && !this.result()) this.view.setOrient(this.state.turn); this.persist(); this.refresh(); };
    $('btn-reach').onclick = () => { this.reach = !this.reach; this.renderMarks(); this.renderControls(); };
    $('btn-new').onclick = () => {
      if (this.result() || this.actions.length === 0) { location.hash = ''; return; }
      this.confirm('Nová hra', 'Opustit tuto hru a vrátit se na úvod? Rozehranou online hru můžeš později znovu otevřít stejným odkazem.', 'Na úvod', () => { location.hash = ''; });
    };
    $('btn-draw').onclick = () => {
      if (this.ai) {
        this.confirm('Nabídnout remízu', 'Nabídnout stroji remízu?', 'Nabídnout', () => {
          this.aiCall({ type: 'draw' }).then((r) => {
            if (r.ok && r.accept && !this.result()) {
              this.ext = { winner: null, reason: 'draw' };
              this.persist();
              this.refresh();
              toast('Stroj remízu přijal.');
            } else toast('Stroj remízu odmítá – věří si.');
          });
        });
      } else if (this.mode === 'local') {
        this.confirm('Remíza', 'Uzavřít remízu dohodou?', 'Remíza', () => { this.ext = { winner: null, reason: 'draw' }; this.persist(); this.refresh(); });
      } else if (this.me) {
        this.confirm('Nabídnout remízu', 'Poslat soupeři nabídku remízy?', 'Nabídnout', () => {
          this.offer = { c: this.me, n: this.actions.length };
          this.net.send({ k: 'offer', id: this.cid, c: this.me, n: this.actions.length });
          this.refreshPanels();
        });
      }
    };
    $('btn-resign').onclick = () => {
      const loser = this.mode === 'local' && !this.ai ? this.state.turn : this.me;
      if (!loser) return;
      this.confirm('Vzdát se', this.mode === 'local' && !this.ai ? `Opravdu se ${PLAYER[loser]} vzdává?` : 'Opravdu se chceš vzdát?', 'Vzdát se', () => {
        this.ext = { winner: other(loser), reason: 'resign' };
        this.persist();
        if (this.mode === 'online') this.net.send({ k: 'resign', id: this.cid, c: loser, ...this.statePayload() }); // konec partie nese i tahy: kdo ji otevře později, nesmí dostat výsledek dřív než partii
        this.clearSel();
        this.refresh();
      });
    };
    $('btn-copy').onclick = async () => {
      const inp = $('invite-url');
      try { await navigator.clipboard.writeText(inp.value); toast('Odkaz zkopírován – pošli ho soupeři.'); } catch (e) { inp.select(); document.execCommand('copy'); toast('Odkaz zkopírován.'); }
    };
    if (navigator.share) {
      $('btn-share').hidden = false;
      $('btn-share').onclick = () => navigator.share({ title: 'Schizma', text: 'Zahraj si se mnou Schizma – šachovou variantu!', url: $('invite-url').value }).catch(() => {});
    }
  }

  bindBoard() {
    const b = this.view.el;
    b.addEventListener('pointerdown', (e) => this.onDown(e));
    b.addEventListener('pointermove', (e) => this.onMove(e));
    b.addEventListener('pointerup', (e) => this.onUp(e));
    b.addEventListener('pointercancel', () => this.cancelDrag());
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  clearSel() {
    if (this.heatPick) { const h = this.heatPick; this.heatPick = null; if (h.el) this.view.putBack(h.el); } // rozdělaná volba Hranice propadne
    this.sel = -1; this.selMoves = []; this.selMode = 'play';
  }

  select(sq) {
    if (this.sel !== sq) sfx.select();
    this.sel = sq;
    this.recomputeSel();
    this.renderMarks();
    this.renderHints();
    this.renderStory();
  }

  // Nemožné braní: true = vysvětleno jinde, výběr figurky zůstává (používá kampaň)
  refuse() { return false; }

  deselect() { this.clearSel(); this.renderMarks(); this.renderHints(); this.renderStory(); }

  onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.overlayEl) return;
    const sq = this.view.sqFromPoint(e.clientX, e.clientY);
    if (sq < 0) return;
    if (this.viewPly != null) {
      if (!this.replay) toast('Prohlížíš starší pozici – Esc nebo → tě vrátí do hry.');
      return;
    }
    if (this.heatPick) {
      const m = this.endHeat(sq);
      if (m) this.act(E.moveToString(m));
      else toast('Inkvizitor se vrátil. Vyber ho znovu, dojdi s ním a klepni na Hranici.');
      return;
    }
    if (this.state.conclave && this.canAct()) {
      if (this.state.conclave.options.includes(sq)) this.act('@' + E.sqName(sq));
      else toast('Vyber jednoho ze zvýrazněných bezúhonných Kardinálů (mimo Zajetí).');
      return;
    }
    if (this.sel >= 0 && this.selMoves.some((m) => m.to === sq)) {
      if (this.selMode === 'play') { this.tryMove(this.sel, sq); return; }
      if (this.selMode === 'pre') { this.setPremove(this.sel, sq); return; }
      if (this.selMode === 'cond') { this.pickCond(this.sel, sq); return; }
      if (this.selMode === 'condReply') { this.setCond(this.sel, sq); return; }
    }
    const p = this.state.board[sq];
    if (p && this.sel >= 0 && this.selMode === 'play' && this.refuse(this.sel, sq)) return;
    if (p) {
      const again = this.sel === sq;
      this.select(sq);
      const el = this.view.els.get(p.id);
      if (el && (this.selMode === 'play' || this.selMode === 'pre' || this.selMode === 'cond' || this.selMode === 'condReply')) {
        this.drag = { sq, el, x: e.clientX, y: e.clientY, moved: false, again, id: e.pointerId };
        try { this.view.el.setPointerCapture(e.pointerId); } catch (err) { /* nic */ }
      } else if (again) this.deselect();
      return;
    }
    if (this.sel >= 0 && this.selMode === 'play' && this.refuse(this.sel, sq)) return;
    const hadCond = this.cancelConds();
    if (this.premove) this.cancelPremove('Předtahy zrušeny.');
    else if (hadCond) toast('Podmíněné předtahy zrušeny.');
    else if (!this.canAct() && this.mode === 'online' && this.me && !this.result() && this.synced) toast('Teď je na tahu soupeř.');
    this.deselect();
  }

  onMove(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.moved = true;
    this.view.lift(d.el, e.clientX, e.clientY);
  }

  onUp(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    this.view.putBack(d.el);
    if (d.moved) {
      const sq = this.view.sqFromPoint(e.clientX, e.clientY);
      if (sq >= 0 && sq !== d.sq && this.selMoves.some((m) => m.to === sq)) {
        if (this.selMode === 'pre') this.setPremove(d.sq, sq);
        else if (this.selMode === 'cond') this.pickCond(d.sq, sq);
        else if (this.selMode === 'condReply') this.setCond(d.sq, sq);
        else if (this.selMode === 'play') { this.view.dropped = true; this.tryMove(d.sq, sq); this.view.dropped = false; }
      } else if (sq >= 0 && sq !== d.sq && this.selMode === 'play') this.refuse(d.sq, sq);
    } else if (d.again) this.deselect();
  }

  cancelDrag() {
    if (!this.drag) return;
    this.view.putBack(this.drag.el);
    this.drag = null;
  }

  tryMove(from, to) {
    const ms = this.selMoves.filter((m) => m.to === to && m.from === from);
    if (!ms.length) return;
    if (ms.length > 1 && ms[0].promo) { this.askPromo(ms); return; }
    if (ms.length > 1 && ms[0].heatRook != null) { this.askHeat(ms); return; }
    this.act(E.moveToString(ms[0]));
  }

  // ---------- hra proti stroji ----------
  startAI() {
    const saved = store.get(KEY + 'ai');
    if (saved && Array.isArray(saved.a) && saved.color === this.ai.color && saved.level === this.ai.level) {
      this.gameId = saved.id || null;
      this.actions = saved.a.filter((x) => typeof x === 'string' && ACTION_RE.test(x));
      this.ext = saved.ext || null;
      this.helped = !!saved.help;
      this.rebuild();
    }
    this.me = other(this.ai.color);
    $('game').classList.add('stroj');
    this.view.setOrient(this.me);
    this.initAI();
    this.refresh();
    this.aiTurn(null);
  }

  initAI() {
    this.aiReq = 0;
    this.aiWait = new Map();
    // ?model=<jméno> zkusí síť specialisty z models/<jméno>/ (jinak, i při chybě, hlavní model/)
    const alt = (new URLSearchParams(location.search).get('model') || '').replace(/[^a-z0-9_-]/gi, '');
    this.aiBases = (alt ? [new URL(`../models/${alt}/`, import.meta.url).href] : []).concat([new URL('../model/', import.meta.url).href]);
    this.workerOk = false; // ozval se už pracovník?
    try {
      this.worker = new Worker(new URL('./ai-worker.js?v=81', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e) => {
        this.workerOk = true;
        const cb = this.aiWait.get(e.data.id);
        if (cb) { this.aiWait.delete(e.data.id); cb(e.data); }
      };
      this.worker.onerror = () => { this.worker = null; };
    } catch (e) {
      this.worker = null;
    }
    this.aiCall({ type: 'load' }).then((r) => {
      if (r.ok && r.kind === 'material') toast('Síť stroje se nepodařilo stáhnout. Než se to povede, hraje stroj jen podle hodnoty figurek.', 5000);
    });
  }

  // Dotaz na stroj (ve Web Workeru, záložně v hlavním vlákně)
  aiCall(msg) {
    const id = ++this.aiReq;
    const payload = { ...msg, id, actions: this.actions.slice(), level: msg.level || this.ai.level, bases: this.aiBases, aiColor: this.ai.color };
    const w = this.worker;
    if (w) {
      const viaWorker = new Promise((res) => { this.aiWait.set(id, res); w.postMessage(payload); });
      // Hlavní vlákno zaskočí, jen když pracovník spadl nebo se do 20 s vůbec neozval. Jinak se čeká: slabý telefon přemýšlí déle a síť se může dlouho stahovat.
      const t0 = Date.now(), fallback = new Promise((res) => {
        const look = () => {
          if (this.worker !== w || (!this.workerOk && Date.now() - t0 > 20000)) res(null);
          else if (this.aiWait.has(id)) setTimeout(look, 500);
        };
        setTimeout(look, 500);
      });
      return Promise.race([viaWorker, fallback]).then((r) => {
        if (r) return r;
        this.worker = null;
        return this.aiCall(msg);
      });
    }
    return import('./ai.js?v=81').then(async (A) => {
      let model = this.aiModel; // nestažená síť se příště zkusí znovu
      for (let i = 0; i < this.aiBases.length && !model; i++) {
        try { model = this.aiModel = await A.loadModel(this.aiBases[i]); this.aiKind = i === 0 ? 'net' : 'net-fallback'; } catch (e) { /* další */ }
      }
      if (!model) { model = A.materialModel; this.aiKind = 'material'; }
      if (msg.type === 'load') return { ok: true, kind: this.aiKind };
      if (msg.type === 'move') return { ok: true, action: A.chooseAction(model, this.state, msg.level || this.ai.level) };
      if (msg.type === 'draw') return { ok: true, accept: A.acceptsDraw(model, this.state, this.ai.color) };
      return { ok: false };
    });
  }

  aiTurn(events) {
    if (!this.ai || this.result() || this.state.turn !== this.ai.color || this.thinking) return;
    this.thinking = true;
    this.refreshPanels();
    // stroj počká, až doběhnou ohlášení (Ignis, Konkláve, Deus vult…)
    const delay = events ? Math.max(800, this.view.busyMs() + 250) : 500;
    const len = this.actions.length, turn = ++this.aiTurns;
    const t0 = Date.now();
    this.aiCall({ type: 'move' }).then((r) => {
      setTimeout(() => {
        if (turn !== this.aiTurns) return; // tah, na který stroj odpovídal, je vrácený
        this.thinking = false;
        if (this.actions.length !== len || this.result()) { this.refreshPanels(); return; }
        if (r && r.ok && r.action) this.act(r.action);
        else { toast('Stroj nenašel tah.'); this.refreshPanels(); }
      }, Math.max(0, delay - (Date.now() - t0)));
    });
  }

  // ---------- místní hra ----------
  startLocal() {
    const saved = store.get(KEY + 'local');
    if (saved && Array.isArray(saved.a)) {
      this.gameId = saved.id || null;
      this.actions = saved.a.filter((x) => typeof x === 'string' && ACTION_RE.test(x));
      this.ext = saved.ext || null;
      this.rebuild();
    }
    if (this.autoFlip) this.view.setOrient(this.state.turn);
    this.refresh();
  }

  // ---------- záznam partie z historie ----------
  startReplay() {
    const r = this.replay;
    this.actions = r.a.filter((x) => typeof x === 'string' && ACTION_RE.test(x));
    this.ext = r.ext || null;
    this.rebuild();
    this.me = r.me || null;
    this.view.setOrient(r.me === 'b' ? 'b' : 'w');
    this.viewPly = 0;
    $('mode-replay').hidden = false;
    $('mode-replay').innerHTML = `<b>Záznam partie</b> · ${escapeHTML(r.desc)} · ${fmtDate(r.t)}`;
    this.view.sync(this.shownState());
    this.refreshPanels();
  }

  // ---------- online hra ----------
  startOnline() {
    this.cid = clientId();
    this.server = { actions: [], state: E.initialState() };
    this.seats = { w: null, b: null };
    this.opp = { seen: false, lost: 0 };
    this.random = params.has('nahodny') || !!store.get(KEY + 'rnd-' + this.room); // soupeř z hledání náhodného hráče
    this.offer = null;
    this.rematch = null;
    this.replied = new Set();
    this.chat = [];
    this.chatSeen = new Set();
    this.setupChat();

    const saved = store.get(KEY + 'game-' + this.room);
    if (saved && Array.isArray(saved.a)) {
      this.actions = saved.a.filter((x) => typeof x === 'string' && ACTION_RE.test(x));
      this.ext = saved.ext || null;
      this.rebuild();
      this.turnN = this.actions.length;
      if (saved.left && Date.now() - saved.left < Lim.BACK && saved.at <= saved.left) this.turnAt = saved.at; // jen obnovená stránka: čas na tah běží dál
    }
    const urlSeat = params.get('barva');
    const seat = store.get(KEY + 'seat-' + this.room);
    if (urlSeat === 'w' || urlSeat === 'b') { this.me = urlSeat; store.set(KEY + 'seat-' + this.room, urlSeat); }
    else if (seat === 'w' || seat === 'b') this.me = seat;
    if (params.has('nahodny')) {
      store.set(KEY + 'rnd-' + this.room, true);
      // adresa zůstane bez barvy: komu ji hráč pošle, ten se jen dívá (bez úložiště by se ale barva po obnovení ztratila)
      if (store.get(KEY + 'seat-' + this.room) === this.me) history.replaceState(null, '', '#hra=' + this.room);
    }
    const host = params.get('ceka');
    if (!this.me && (host === 'w' || host === 'b')) this.seats[host] = '?'; // pozvánka říká, kdo na mě čeká, i když to servery nevědí
    this.view.setOrient(this.me === 'b' ? 'b' : 'w');
    this.refresh();

    this.net = new Channel(this.room, {
      onMessage: (m, h) => this.onMsg(m, h),
      onStatus: (s, u) => {
        if (s === 'reconnecting' || s === 'offline') this.dropped = true;
        if (s === 'online' && this.netStatus !== 'online') this.upAt = Date.now();
        this.netStatus = s; this.unsent = u; this.renderNet();
      },
      id: this.cid,
    });
    this.net.connect();
    if (this.random && this.me) {
      this.ticked = this.woke = Date.now();
      this.ticking = setInterval(() => this.tick(), Math.min(1000, Lim.LAST / 10));
      this.parting = () => { const g = store.get(KEY + 'game-' + this.room); if (g) store.set(KEY + 'game-' + this.room, { ...g, left: Date.now() }); };
      addEventListener('pagehide', this.parting, { signal: this.life.signal });
    }
  }

  // Partie s náhodným hráčem: hlídá, jestli soupeř neodešel a jestli se táhne (pravidlo a časy jsou v limit.js)
  tick() {
    const now = Date.now();
    if (now - this.ticked > 15000) this.woke = now; // stránka spala, tahy z té doby teprve dorazí
    this.ticked = now;
    if (!this.me || !this.synced || this.result() || this.actions.length < 2) return;
    const mine = this.state.turn === this.me, turn = now - this.turnAt, away = this.missing();
    const awake = this.netStatus === 'online' ? now - Math.max(this.woke, this.upAt || now) : 0;
    const v = Lim.verdict({ mine, turn, away, awake });
    if (v) {
      const loser = v.loser === 'me' ? this.me : other(this.me);
      this.ext = { winner: other(loser), reason: v.why };
      this.net.send({ k: 'fault', id: this.cid, c: this.me, l: loser, why: v.why, n: this.actions.length, ...this.statePayload() });
      this.persist();
      this.clearSel();
      this.refresh();
      return;
    }
    const left = Lim.IDLE - turn, b = $('banners').querySelector('[data-left]');
    if (b) b.textContent = Lim.clock(Lim.AWAY - away);
    if (left <= Lim.WARN) this.renderPlayers();
    if (mine && left <= Lim.LAST && !this.warned) {
      this.warned = true;
      sfx.notify();
      toast('Na tah zbývá minuta, pak partii prohraješ.', 6000);
      if (document.hidden) document.title = '● Zbývá minuta – Schizma';
    }
  }

  setupChat() {
    $('chat').hidden = false;
    $('chat-form').hidden = this.random;
    $('chat').classList.toggle('polite', this.random);
    $('chat-quick').innerHTML = '';
    for (const q of this.random ? POLITE : QUICK) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small ghost';
      b.textContent = q;
      b.onclick = () => this.sendChat(q);
      $('chat-quick').appendChild(b);
    }
    this.renderChat();
    $('chat-form').onsubmit = (e) => {
      e.preventDefault();
      const inp = $('chat-input');
      if (this.sendChat(inp.value)) inp.value = '';
    };
  }

  sendChat(text) {
    const t = String(text || '').trim().slice(0, 300);
    if (!t || !this.net || (this.random && !POLITE.includes(t))) return false;
    const ts = Date.now();
    this.chatSeen.add(this.cid + ':' + ts);
    this.chat.push({ c: this.me, text: t, mine: true });
    this.renderChat();
    this.net.send({ k: 'chat', id: this.cid, c: this.me, t, ts });
    return true;
  }

  renderChat() {
    const log = $('chat-log');
    log.innerHTML = '';
    if (!this.chat.length) {
      const e = document.createElement('div');
      e.className = 'chat-empty';
      e.textContent = 'Zatím žádné zprávy.';
      log.appendChild(e);
    }
    for (const msg of this.chat) {
      const row = document.createElement('div');
      row.className = 'msg' + (msg.mine ? ' mine' : '');
      const who = document.createElement('span');
      who.className = 'who ' + (msg.c || 'x');
      who.textContent = (msg.c ? PLAYER[msg.c] : 'Divák') + (msg.mine ? ' (ty)' : '') + ': ';
      const txt = document.createElement('span');
      txt.textContent = msg.text;
      row.append(who, txt);
      log.appendChild(row);
    }
    log.scrollTop = log.scrollHeight;
  }

  // Celý seznam akcí (~5 znaků na tah): i partie o 600 půltazích má jen 3 kB
  statePayload() {
    // w = jak dlouho už trvá tenhle tah, e = výsledek, který není vidět na desce (vzdání, remíza, kontumace)
    return { o: 0, a: this.actions.join(' '), ...(this.random ? { w: Date.now() - this.turnAt } : {}), ...(this.ext ? { e: this.ext } : {}) };
  }

  sendState() {
    if (!this.me) return;
    this.net.send({ k: 's', id: this.cid, ...this.statePayload() });
  }

  hereAmI() {
    if (this.me && this.synced) this.net.send({ k: 'here', id: this.cid, c: this.me, ...this.statePayload() });
  }

  announce() {
    this.lose();
    this.net.send({ k: 'hi', id: this.cid, c: this.me, ...this.statePayload() });
  }

  claim(c) {
    this.me = c;
    store.set(KEY + 'seat-' + this.room, c);
    this.seats[c] = this.cid;
    this.closeOverlay();
    this.view.setOrient(c);
    this.announce();
    this.refresh();
  }

  serverResult() { return this.server.state.result || this.ext; }

  // Přijme seznam akcí ze serveru (od offsetu o). První verze na serveru vyhrává.
  mergeServer(o, str) {
    const S = this.server.actions;
    if (typeof str !== 'string' || str.length > 8000) return;
    const a = str ? str.split(' ') : [];
    if (!Number.isInteger(o) || o < 0 || o > S.length) return;
    for (let i = o; i < Math.min(S.length, o + a.length); i++) if (a[i - o] !== S[i]) return;
    if (o + a.length <= S.length || this.ext) return;
    let st = this.server.state;
    for (let i = S.length - o; i < a.length; i++) {
      if (!ACTION_RE.test(a[i])) break;
      try { st = E.applyAction(st, a[i]).state; S.push(a[i]); } catch (e) { break; }
    }
    this.server.state = st;
    if (this.offer && this.offer.n !== S.length) this.offer = null;
  }

  // Výsledek z cizí zprávy o stavu partie: kdo byl zrovna pryč, dozví se ho i tehdy, když ho servery neuložily
  takeEnd(m) {
    const { winner: w, reason: r } = m.e, S = this.server.actions, n = m.a ? m.a.split(' ').length : 0;
    if (this.serverResult() || S.slice(0, n).join(' ') !== m.a) return;
    const ok = r === 'draw' ? w === null && S.length === n
      : (w === 'w' || w === 'b') && (r === 'resign' || ((r === 'away' || r === 'idle') && Lim.holds(n, colorsOf(S), other(w))));
    if (ok) { this.ext = { winner: w, reason: r }; this.offer = null; }
  }

  onMsg(m, fromHistory) {
    if (m.k === '_synced') { this.onSynced(m); return; }
    if (m.k === '_alive') { this.hereAmI(); return; }
    if (m.k === '_version') { if (!this.oldVersion) { this.oldVersion = true; if (!fromHistory) this.renderBanners(); } return; }
    const mine = m.id === this.cid;
    const c = m.c === 'w' || m.c === 'b' ? m.c : null;
    if (typeof m.a === 'string') {
      this.mergeServer(Number.isInteger(m.o) ? m.o : 0, m.a);
      if (m.e && typeof m.e === 'object' && !m.o) this.takeEnd(m);
    }
    const fromOpp = !mine && !fromHistory && !!this.me && !!m.id && m.id === this.seats[other(this.me)];
    if (fromOpp && m.k !== 'gone') this.opp.seen = true;
    if (fromOpp && this.random && m.w > 0 && this.state.turn === this.me && m.a === this.actions.join(' ')) this.turnAt = Math.min(this.turnAt, Date.now() - Math.min(m.w, Lim.IDLE - Lim.LAST / 2)); // kdo se vrátil, dozví se, kolik času už uplynulo; aspoň půl minuty mu zbude
    switch (m.k) {
      case 'gone': // ohlašuje server za toho, komu spadlo spojení; když slyším sebe, jsem dávno připojený znovu
        if (mine) this.hereAmI(); else if (fromOpp) this.lose();
        break;
      case 'hi':
        if (c) this.seats[c] = m.id || '?';
        if (!mine && !fromHistory) {
          if (c && c !== this.me) this.opp.seen = true;
          if (c && this.me && c === this.me) this.seatClash = true;
          if (this.me && this.synced && !this.replied.has(m.mid || m.id)) { // odpovíme na každý příchod, i po obnovení stránky
            this.replied.add(m.mid || m.id);
            this.hereAmI();
          }
        }
        break;
      case 'here':
        if (c && (!this.seats[c] || this.seats[c] === '?')) this.seats[c] = m.id || '?';
        if (!mine && !fromHistory && c && c !== this.me) this.opp.seen = true;
        break;
      case 'offer':
        if (c && m.n === this.server.actions.length && !this.serverResult()) this.offer = { c, n: m.n };
        break;
      case 'decline':
        if (this.offer && c && c !== this.offer.c) {
          if (!fromHistory && this.offer.c === this.me) toast('Soupeř nabídku remízy odmítl.');
          this.offer = null;
        }
        break;
      case 'accept':
        if (this.offer && c && c !== this.offer.c && m.n === this.offer.n && m.n === this.server.actions.length && !this.serverResult()) {
          this.ext = { winner: null, reason: 'draw' };
          this.offer = null;
        }
        break;
      case 'resign':
        if (c && !this.serverResult()) this.ext = { winner: other(c), reason: 'resign' };
        break;
      case 'fault': // někdo odešel nebo netáhl; ten, komu došel čas, to o sobě hlásí i sám
        if (c && (m.l === 'w' || m.l === 'b') && (m.why === 'away' || m.why === 'idle') && !this.serverResult()
          && Lim.holds(m.n, colorsOf(this.server.actions), m.l)) this.ext = { winner: other(m.l), reason: m.why };
        break;
      case 'chat': {
        const text = typeof m.t === 'string' ? m.t.trim().slice(0, 300) : '';
        const uid = m.id + ':' + m.ts;
        if (!text || this.chatSeen.has(uid) || (this.random && !POLITE.includes(text))) break;
        this.chatSeen.add(uid);
        this.chat.push({ c, text, mine });
        if (this.chat.length > 200) this.chat.shift();
        this.renderChat();
        if (!fromHistory && !mine) {
          sfx.chat();
          if (document.activeElement !== $('chat-input')) toast(`${c ? PLAYER[c] : 'Divák'}: ${text}`, 4500);
        }
        break;
      }
      case 'rematch':
        if (!mine && c && typeof m.room === 'string' && ROOM_RE.test(m.room)) {
          this.rematch = { room: m.room, c: other(c) };
          this.finalRematch();
          if (!fromHistory) { sfx.notify(); if (document.hidden) document.title = '● Odveta – Schizma'; }
        }
        break;
      default: break;
    }
    if (!fromHistory) { this.reconcile(true); this.seatNews(false); }
  }

  onSynced({ all, joined }) {
    const first = !this.synced;
    this.synced = true;
    this.reconcile(false);
    if (first) {
      if (this.random) this.waitMove();
      if (this.me) this.announce();
      else {
        this.net.send({ k: 'hi', id: this.cid }); // kdo je ve hře, odpoví, za koho hraje a jak partie stojí
        if (all || this.freeSeats().length < 2) this.askSeat(); else this.seatTimer = setTimeout(() => this.askSeat(), 5000); // zbývající server může vědět víc
      }
    } else if (!this.me) this.seatNews(true);
    else if (this.dropped) this.announce(); // po výpadku se ohlásit znovu a zjistit, jestli je tu soupeř
    else if (joined || this.actions.length > this.server.actions.length) this.hereAmI(); // i nově připojený server má mít uložené, kdo jsem a jak partie stojí
    this.dropped = false;
  }

  freeSeats() { return ['w', 'b'].filter((c) => !this.seats[c]); }

  // Kdo ještě nemá barvu, vybírá jen z volných míst: dialog počká, až je jasné, kdo už sedí, a když se to změní, opraví se
  seatNews(sure) {
    if (this.me || !this.synced) return;
    const free = this.freeSeats().join(''), open = this.overlayEl && this.overlayEl.classList.contains('seat');
    if (this.seatTimer ? sure || free !== 'wb' : open && free !== this.seatAsk) this.askSeat();
  }

  askSeat() {
    clearTimeout(this.seatTimer);
    this.seatTimer = null;
    if (this.me) return;
    const free = this.freeSeats();
    this.seatAsk = free.join('');
    if (this.overlayEl && this.overlayEl.classList.contains('seat')) this.closeOverlay();
    if (!free.length) { this.refreshPanels(); return; }
    const btns = free.map((c, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-c="${c}">Hrát za ${SIDE[c]}</button>`).join('');
    const text = free.length === 1
      ? `Soupeř už sedí za ${SIDE[other(free[0])]} a čeká na tebe.`
      : 'Vyber si barvu.';
    this.openOverlay(`<div class="box"><h2>Vstup do hry</h2><p>${text}</p><div class="row">${btns}<button class="btn ghost" data-x>Jen se dívat</button></div></div>`, (ov) => {
      ov.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => this.claim(b.dataset.c); });
      ov.querySelector('[data-x]').onclick = () => { this.closeOverlay(); this.refreshPanels(); };
    }, 'seat');
    this.renderBanners();
  }

  reconcile(animate) {
    const S = this.server.actions;
    const L = this.actions;
    const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => b[i] === x);
    if (isPrefix(S, L) && !(this.ext && L.length > S.length)) {
      // lokální stav je stejný nebo napřed – desku neměníme, jen panely
      this.persist();
      this.legal = this.canAct() ? E.legalMoves(this.state) : [];
      if (this.sel >= 0) this.recomputeSel();
      this.refreshPanels();
      this.prompts(false);
      return;
    }
    const grow = isPrefix(L, S) ? S.length - L.length : -1;
    this.actions = S.slice();
    this.rebuild();
    this.clearSel();
    if (this.overlayEl && !this.overlayEl.matches('.final, .seat')) this.closeOverlay();
    const evs = animate && grow >= 1 ? this.hist[this.hist.length - 1].events : null;
    this.persist();
    this.refresh(evs);
    if (grow >= 1 && document.hidden && this.canAct()) { document.title = '● Tvůj tah – Schizma'; sfx.notify(); }
  }
}

// ---------------- Start ----------------
const SOUND_ON = '<svg viewBox="0 0 24 24"><g><rect x="11" y="1.6" width="2" height="2.6" rx=".8" fill="currentColor"/><path d="M12 3.6c-3.5 0-5.4 2.7-5.4 6.4v4L4.4 17.4h15.2L17.4 14v-4c0-3.7-1.9-6.4-5.4-6.4z" fill="currentColor"/><circle cx="12" cy="19.6" r="1.9" fill="currentColor"/></g><path d="M2.6 8.5c-.8 1.9-.8 4 0 5.9M21.4 8.5c.8 1.9.8 4 0 5.9" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24"><g opacity=".45"><rect x="11" y="1.6" width="2" height="2.6" rx=".8" fill="currentColor"/><path d="M12 3.6c-3.5 0-5.4 2.7-5.4 6.4v4L4.4 17.4h15.2L17.4 14v-4c0-3.7-1.9-6.4-5.4-6.4z" fill="currentColor"/><circle cx="12" cy="19.6" r="1.9" fill="currentColor"/></g><path d="M4 4l16 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

const MUSIC_ON = '<svg viewBox="2 1.5 20 20"><g transform="rotate(-38 12 12)"><path d="M12 9.2c3.4 0 5.8 2.9 5.8 6.4S15.2 22 12 22s-5.8-2.9-5.8-6.4S8.6 9.2 12 9.2z" fill="currentColor"/><circle cx="12" cy="15" r="1.7" fill="#1b1013"/><path d="M11.55 9.5v10.2M12.45 9.5v10.2" stroke="#1b1013" stroke-width=".35"/><rect x="11" y="3.4" width="2" height="6.4" fill="currentColor"/><path d="M11 3.6L8.2 1.6l.9-1.1L13 3.2z" fill="currentColor"/><path d="M10.4 19.6h3.2" stroke="#1b1013" stroke-width=".9"/></g></svg>';
const MUSIC_OFF = '<svg viewBox="2 1.5 20 20"><g transform="rotate(-38 12 12)" opacity=".45"><path d="M12 9.2c3.4 0 5.8 2.9 5.8 6.4S15.2 22 12 22s-5.8-2.9-5.8-6.4S8.6 9.2 12 9.2z" fill="currentColor"/><circle cx="12" cy="15" r="1.7" fill="#1b1013"/><path d="M11.55 9.5v10.2M12.45 9.5v10.2" stroke="#1b1013" stroke-width=".35"/><rect x="11" y="3.4" width="2" height="6.4" fill="currentColor"/><path d="M11 3.6L8.2 1.6l.9-1.1L13 3.2z" fill="currentColor"/><path d="M10.4 19.6h3.2" stroke="#1b1013" stroke-width=".9"/></g><path d="M4 4l16 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

function setupSound() {
  const btn = $('btn-sound');
  const paint = () => {
    btn.innerHTML = isMuted() ? SOUND_OFF : SOUND_ON;
    btn.title = isMuted() ? 'Zapnout zvuk' : 'Vypnout zvuk';
    btn.setAttribute('aria-label', btn.title);
  };
  paint();
  btn.onclick = () => { setMuted(!isMuted()); paint(); if (!isMuted()) sfx.select(); };
  const mbtn = $('btn-music');
  const paintMusic = () => {
    mbtn.innerHTML = music.isOn() ? MUSIC_ON : MUSIC_OFF;
    mbtn.title = music.isOn() ? 'Vypnout hudbu' : 'Zapnout hudbu';
    mbtn.setAttribute('aria-label', mbtn.title);
  };
  paintMusic();
  mbtn.onclick = () => { unlock(true); music.setOn(!music.isOn()); paintMusic(); };
  // Tlačítka ťuknou: myší hned při stisku, prstem při klepnutí, klávesou při použití. Zvon, listy Kroniky a dveře mají vlastní zvuk.
  let mouse = false;
  const press = (e) => {
    const b = e.isTrusted && e.target.closest && e.target.closest('button, [role="button"], a[href]');
    if (!b || b.disabled || b.matches('#btn-sound, .door, .bk-arrow, .bk-tab')) return;
    unlock();
    sfx.press(b.matches('.tome, .card, .primary') ? 0.8 : b.closest('.seg') ? 1.25 : 1);
  };
  document.addEventListener('pointerdown', (e) => { mouse = e.pointerType === 'mouse'; if (mouse && e.button === 0) press(e); }, true);
  document.addEventListener('click', (e) => { if (!(e.detail && mouse)) press(e); }, true);
  const wake = () => { unlock(music.isOn()); music.autostart(); };
  document.addEventListener('pointerdown', wake, { passive: true });
  document.addEventListener('keydown', wake);
  document.addEventListener('touchend', wake, { passive: true });
  // hudba: nahrávky se stahují hned a zvuk se zkusí spustit už při načtení stránky (prohlížeč ho
  // případně pustí až po prvním kliknutí či klávese – do té doby je hudba připravená a čeká)
  const begin = () => { music.prefetch(); if (music.isOn()) { unlock(true); music.autostart(); } else if (!isMuted()) prepare(); };
  // několik MB nahrávek nesmí brzdit první vykreslení: začnou se stahovat, až je stránka načtená
  if (document.readyState === 'complete') setTimeout(begin, 200); else addEventListener('load', () => setTimeout(begin, 200), { once: true });
}

// Nový vzhled: lateránská bazilika v prostoru. Bez WebGL 2, s ?puvodni nebo při chybě zůstane stránka v původní podobě.
let lat = null;
async function basilica() {
  const root = document.documentElement;
  if (!root.classList.contains('lat')) return;
  try {
    const L = await import('./lateran/main.js?v=81');
    lat = await L.start({ BoardView, FX });
    View = lat.View;
  } catch (e) {
    console.warn('Bez baziliky:', e);
    lat = null;
    root.classList.remove('lat');
    $('obraz-styl')?.remove();
  }
}

let shelf = false; // Kronika se chystá jednou; z odkazu na výuku až cestou do lodi
const books = () => { if (!shelf) { shelf = true; setupHistory(); } };
const reload = () => { if (lat) lat.keep(); location.reload(); };
const shut = () => document.querySelectorAll('dialog[open]').forEach((d) => { d.classList.remove('closing'); d.close(); });
// Z partie zpátky na úvod: stránka se nenačítá znovu, po partii se jen uklidí (a v bazilice se odletí od stolu). Vrátí false, když to nejde.
const BLANK = ['game', 'btn-new'].map((id) => $(id).cloneNode(true)); // jak vypadala stránka, než na ni partie sáhla
function toLobby() {
  const g = window.__game;
  if (!g || !g.close || g.gone) return false;
  const turn = () => {
    g.close(); window.__game = null; entered = false; params = new URLSearchParams();
    shut();
    document.querySelectorAll('.toast, .k-dark').forEach((e) => e.remove());
    for (const b of BLANK) $(b.id).replaceWith(b.cloneNode(true));
    document.body.classList.remove('v-kampani'); document.title = 'Schizma'; music.setMood('normal');
    if (lat) { lat.lobby = null; lat.leave(); } else scrollTo(0, 0);
    books();
    return showLobby();
  };
  const go = async () => { try { await turn(); } catch (e) { console.warn('Návrat na úvod:', e); reload(); } };
  if (document.startViewTransition && !calmMotion() && !document.hidden) { const v = document.startViewTransition(go); for (const p of [v.ready, v.finished, v.updateCallbackDone]) p.catch(() => {}); } else go(); // rozestavěná partie se prolne do výchozího postavení
  return true;
}

async function main() {
  try { sessionStorage.removeItem('sz-znovu'); } catch (e) { /* bez úložiště nevadí */ } // počítadlo pokusů o načtení z index.html
  await basilica();
  window.__music = music;
  setupRules();
  setupFlags();
  setupSound();
  // Z úvodu do partie a zpátky se jen přejde; z partie do jiné partie se stránka načte znovu a v bazilice mezitím drží poslední obraz
  addEventListener('pagehide', () => { if (lat && !document.hidden) lat.keep(); }); // ať se stránka načítá znovu z jakéhokoli důvodu, poslední obraz ji zakryje
  addEventListener('hashchange', () => {
    if (entered && !location.hash && toLobby()) return;
    if (entered || (lat ? !lat.lobby : $('lobby').hidden)) { reload(); return; }
    params = new URLSearchParams(location.hash.slice(1));
    shut(); hush();
    if (lat) lat.lobby.leave(); else scrollTo(0, 0);
    $('lobby').hidden = true;
    route();
  });
  $('home-link').onclick = (e) => { e.preventDefault(); if (location.hash) location.hash = ''; else reload(); };
  if (!params.has('kampan')) { books(); setTimeout(loadMerits, 2500); } // moduly zásluh budou připravené dřív, než je hra potřebuje
  loadQuest();
  route();
}

let entered = false; // stránka už rozehrála partii nebo kampaň
function route() {
  const room = params.get('hra');
  entered = ['hra', 'stroj', 'zaznam', 'mistni', 'kampan'].some((k) => params.has(k));
  if (lat && entered) lat.enter(params.has('kampan'));
  if (room && ROOM_RE.test(room)) {
    $('game').hidden = false;
    const g = new Game({ mode: 'online', room });
    window.__game = g;
    g.startOnline();
  } else if (params.has('stroj')) {
    $('game').hidden = false;
    const human = params.get('stroj') === 'b' ? 'b' : 'w';
    const lv = parseInt(params.get('uroven'), 10);
    const g = new Game({ mode: 'local', ai: { color: other(human), level: [1, 2, 3, 4].includes(lv) ? lv : 2 } });
    window.__game = g;
    g.startAI();
  } else if (params.has('zaznam')) {
    const rec = (store.get(KEY + 'archive') || []).find((x) => x.id === params.get('zaznam'));
    if (!rec) { location.hash = ''; return; }
    $('game').hidden = false;
    const g = new Game({ mode: 'local', replay: rec });
    window.__game = g;
    g.startReplay();
  } else if (params.has('mistni')) {
    $('game').hidden = false;
    const saved = store.get(KEY + 'local');
    const g = new Game({ mode: 'local', autoFlip: params.get('otacet') === '1' || !!(saved && saved.flip) });
    window.__game = g;
    g.startLocal();
    if (lat) return; // v bazilice jsou dveře ve zdi lodi
    document.body.classList.add('s-dvermi');
    g.ends.push(() => { document.body.classList.remove('s-dvermi'); document.querySelectorAll('.doors').forEach((e) => e.remove()); });
    loadQuest().then((quest) => quest && import('./door.js?v=81').then((m) => m.setupDoors({ quest: { ...quest, onChange: (f) => { const end = quest.onChange(f); g.ends.push(end); return end; } }, calmMotion, secret: awardMerit, here: () => !g.gone }))).catch(() => {}); // dveře místo oken vedle desky
  } else if (params.has('kampan')) {
    // slabé připojení může soubor upustit: zkusí se to ještě dvakrát, jinak by obrazovka zůstala bez vysvětlení prázdná
    const load = (n) => import('./tutorial.js?v=81' + (n ? '&pokus=' + n : '')).catch((e) => { if (n > 1) throw e; return new Promise((r) => setTimeout(r, 700 * (n + 1))).then(() => load(n + 1)); });
    load(0).then((m) => m.startCampaign({ Game, $, store, KEY, sfx, ICON, calmMotion, at: params.get('kampan'), whole: (after) => gainThing('uhlik', after) }), () => toast('Kampaň se nepodařilo načíst. Zkontroluj připojení a načti stránku znovu.', 20000));
  } else {
    showLobby();
  }
}

main();
