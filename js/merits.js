// Schizma – Zásluhy (achievementy): seznam, vyhodnocení partie a uložení v tomto prohlížeči. Bez DOM.
// Partie se vždy vyhodnotí celá od prvního tahu a výsledek se uloží pod jejím číslem, takže obnovená stránka,
// znovu otevřená hra ani opravený průběh online partie nic nezapočítají dvakrát.
import * as E from './engine.js?v=67';

// 1 Kardinála, 2–4 Kardinály, 5 a víc Kardinálů
const plural = (n, one, few, many) => (n === 1 ? one : n < 5 ? few : many);
const ANGELS = ['Anděla', 'Archanděla', 'Cherubína', 'Serafína'];
const FULL = 20;    // vzdaná nebo smluvená partie se počítá až od tolika vlastních tahů
const FLAGEL = 4;   // Flagelanti: figurek v Pokání najednou
const VANITY = 8;   // Hranice marnosti: upálených v jedné partii
export const SPASA = ['Q', 'B', 'N', 'C'];

// steps + names = zásluha s úrovněmi (count říká, co se sčítá), ostatní se získávají jednou.
// secret = dokud ji hráč nemá, neprozradí se ani název.
export const CHAPTERS = [
  { title: 'Milost a hřích', list: [
    { id: 'hrich', name: 'Tajný hřích', text: 'Proveď Svedení (en passant).' },
    { id: 'odpust', count: 'odpust', steps: [1, 5, 20, 50], names: ['Zpověď hodnostáře', 'Odpustky', 'Plnomocné odpustky', 'Milostivé léto'],
      text: (n) => `Papežem rozhřeš ${n} ${plural(n, 'Kardinála', 'Kardinály', 'Kardinálů')}.` },
    { id: 'zpoved', name: 'Hromadná zpověď', text: 'Jediným tahem rozhřeš dvě své figurky.' },
    { id: 'stit', name: 'S čistým štítem', text: 'Dohraj partii, ve které žádná tvá figurka nepropadne Pokání.' },
    { id: 'flagel', name: 'Flagelanti', text: 'Měj najednou čtyři figurky v Pokání.' },
    { id: 'santiago', name: 'Santiago nečeká', text: 'Za celou partii nepohni žádným Poutníkem jen o jedno pole. Brát smějí.' },
    { id: 'subito', name: 'Santo subito', text: 'Doveď Poutníka ke Spáse nejpozději svým desátým tahem.' },
    { id: 'svati', name: 'Všichni svatí', kinds: SPASA, text: 'Dosáhni Spásy na každou možnou figurku: Inkvizitora, Kardinála, Misionáře i Křižáka.' },
  ] },
  { title: 'Oheň a soud', list: [
    { id: 'inkvizice', count: 'inkvizice', steps: [1, 10, 30, 100], names: ['První proces', 'Svaté oficium', 'Kladivo na kacíře', 'Torquemada'],
      text: (n) => `Dokonči ${n} ${plural(n, 'Inkvizici', 'Inkvizice', 'Inkvizic')}.` },
    { id: 'ohne', name: 'Mezi dvěma ohni', text: 'Rozpal obě své Hranice na druhou úroveň Žáru.' },
    { id: 'necekala', name: 'Tohle Inkvizice nečekala', text: 'Zabij Inkvizitora uprostřed Inkvizice.' },
    { id: 'psi', name: 'Psi Páně', text: 'Inkvizitorem zabij soupeřova Inkvizitora.' },
    { id: 'david', name: 'David a Goliáš', text: 'Poutníkem zabij Inkvizitora.' },
    { id: 'rim', name: 'Řím promluvil', text: 'Papežem zabij Inkvizitora.' },
    { id: 'upaleni', count: 'upaleni', steps: [10, 50, 200, 500], names: ['Jiskra', 'Autodafé', 'Ohnivá řeka', 'Peklo na zemi'],
      text: (n) => `Upal na hranici ${n} soupeřových figurek.` },
    { id: 'marnost', name: 'Hranice marnosti', text: 'Upal v jedné partii osm figurek.' },
    { id: 'templar', name: 'Prokletí templářů', text: 'Upal na hranici soupeřova Křižáka.' },
  ] },
  { title: 'Kříž a okovy', list: [
    { id: 'vyprava', count: 'vyprava', steps: [1, 10, 25, 50], names: ['Vzít kříž', 'Rytíř Templu', 'Velmistr řádu', 'Král jeruzalémský'],
      text: (n) => `Vyhlas ${n} ${plural(n, 'Křížovou výpravu', 'Křížové výpravy', 'Křížových výprav')}.` },
    { id: 'mece', name: 'Dva meče', text: 'Vyhlas Křížovou výpravu, dokud žije tvůj Inkvizitor. Inkvizitor ze Spásy se nepočítá.' },
    { id: 'ctvrta', name: 'Čtvrtá výprava', text: 'Při vyhlášení Křížové výpravy měj na dosah Křižáků soupeřova Papeže nebo Kardinála.' },
    { id: 'hned', name: 'Bůh to chce hned!', text: 'Vyhlas Křížovou výpravu ještě před svým třetím tahem a partii vyhraj.' },
    { id: 'avignon', name: 'Avignonské zajetí', text: 'Drž v Zajetí najednou soupeřova Papeže i všechny jeho Kardinály.' },
    { id: 'bojovnici', name: 'Ktož jsú boží bojovníci', text: 'Vyhraj partii, ve které Křížovou výpravu vyhlásí jen soupeř.' },
  ] },
  { title: 'Spor o stolec', list: [
    { id: 'vyhra', count: 'vyhra', steps: [1, 5, 15, 30, 60, 100], names: ['Akolyta', 'Jáhen', 'Kněz', 'Biskup', 'Kardinál', 'Papež'],
      text: (n) => `Vyhraj ${n} ${plural(n, 'partii', 'partie', 'partií')}.` },
    { id: 'marne', name: 'Marné konkláve', text: 'Vyhraj, když soupeř má stále oba Kardinály.' },
    { id: 'habemus', name: 'Habemus papam', text: 'Vyhraj partii, ve které ti padne Papež.' },
    { id: 'kostnice', name: 'Kostnický koncil', text: 'Sesaď v jedné partii tři soupeřovy Papeže.' },
    { id: 'toci', name: 'A přece se točí', text: 'Vyhraj partii na Abjuratio.' },
    { id: 'vira', name: 'Jedna pravá víra', text: 'Vlastním Papežem upal soupeřova Papeže.' },
    { id: 'hrstka', name: 'Hrstka věrných', text: 'Vyhraj, když ti kromě Papeže a Hranic zbývají nejvýš dvě figurky.' },
    { id: 'cesty', name: 'Všechny cesty vedou do Říma', text: 'Dojdi Papežem na pole, kde partii začínal Papež soupeře.' },
    { id: 'stoleta', name: 'Stoletá válka', text: 'Dohraj partii, ve které zahraješ aspoň sto tahů.' },
  ] },
  { title: 'Andělé a poutníci', list: [
    { id: 'andel', count: 'andel', steps: [1, 2, 3, 4], names: ['Zápas s andělem', 'Archandělův meč', 'Cherub u brány ráje', 'Šest křídel'],
      text: (n) => `Poraz ${ANGELS[n - 1]} bez rady a vracení tahů.` },
    { id: 'emauzy', name: 'Cesta do Emauz', text: 'Dohraj partii s náhodným hráčem.' },
    { id: 'smir', name: 'Kutnohorský smír', text: 'Uzavři remízu, nejdřív po dvaceti svých tazích.' },
    { id: 'sedmy', name: 'Sedmého dne', count: 'kampan', text: 'Dokonči všech sedm dní výuky.' },
    { id: 'teneb', name: 'Temné hodinky', secret: true, text: 'Zhasni na úvodu všechny svíce ve správném pořadí.' },
    { id: 'klatba', name: 'Zvon, kniha a svíce', secret: true, text: 'Vyslov nad sebou klatbu ve správném pořadí.' },
  ] },
];
export const MERITS = CHAPTERS.flatMap((c) => c.list);
export const byId = (id) => MERITS.find((m) => m.id === id);
export const steps = (m) => (m.steps ? m.steps.length : 1);
export const titleOf = (m, stage) => (m.names ? m.names[Math.max(0, stage - 1)] : m.name);
export const textOf = (m, stage) => (typeof m.text === 'function' ? m.text(m.steps[Math.min(m.steps.length, Math.max(1, stage)) - 1]) : m.text);

const START = E.initialState();
const ids = (t, c) => START.board.filter((p) => p && p.t === t && p.c === c).map((p) => p.id);
const throne = (c) => START.board.findIndex((p) => p && p.t === 'K' && p.c === c);

// Co partie přinesla hráči `me`. hist = [{ a, color, events, after }] od prvního tahu, result = výsledek nebo null,
// info = { level: síla stroje, random: soupeř z náhodného hledání, help: hráč si nechal poradit nebo vracel tahy }
// Zásluhy přináší jen partie s náhodným hráčem; jedinou výjimkou je Zápas s andělem, který se svádí se strojem.
export function judge(hist, me, result, info = {}) {
  const foe = E.other(me), got = new Set(), kinds = new Set();
  const n = { odpust: 0, inkvizice: 0, upaleni: 0, vyprava: 0, vyhra: 0, andel: 0 };
  let moves = 0, slow = false, stain = false, early = false, fell = 0, toppled = 0, burned = 0;
  for (const h of hist) {
    const mine = h.color === me, s = h.after;
    if (mine && h.a[0] !== '@') moves++;
    let shriven = 0;
    for (const e of h.events) {
      if (e.type === 'move') {
        if (mine && e.piece.t === 'P' && Math.abs(e.to - e.from) === 8) slow = true;
      } else if (e.type === 'capture') {
        if (e.by.c !== me) continue;
        const v = e.piece, fire = e.kind === 'burn' || e.kind === 'execute';
        if (fire) burned++;
        if (e.kind === 'ep') got.add('hrich');
        if (fire && v.t === 'C') got.add('templar');
        if (v.t === 'K' && e.by.t === 'K') got.add('vira');
        if (v.t === 'Q') {
          if (v.pen) got.add('necekala');
          if (e.by.t === 'Q') got.add('psi');
          if (e.by.t === 'P') got.add('david');
          if (e.by.t === 'K') got.add('rim');
        }
      } else if (e.type === 'penance') {
        if (mine) stain = true; // i když ji zpovědník rozhřeší ještě v témže tahu
      } else if (e.type === 'absolve') {
        if (!mine) continue;
        shriven++;
        if (e.byT === 'K' && e.t === 'B') n.odpust++;
      } else if (e.type === 'promote') {
        if (!mine) continue;
        kinds.add(e.t);
        if (moves <= 10) got.add('subito');
      } else if (e.type === 'crusade') {
        if (e.color !== me) continue;
        n.vyprava++;
        const q = ids('Q', me);
        if (s.board.some((p) => p && p.t === 'Q' && q.includes(p.id))) got.add('mece');
        if (E.captives(s, foe).length) got.add('ctvrta');
        if (moves <= 2) early = true;
      } else if (e.type === 'inqDone') {
        if (e.color === me) n.inkvizice++;
      } else if (e.type === 'popeFall') {
        if (e.color === me) fell++; else toppled++;
      }
    }
    if (shriven > 1) got.add('zpoved');
    // pozice po tahu
    let sorry = 0, cool = 0, clergy = 0, cards = 0, pope = false;
    s.board.forEach((p, i) => {
      if (!p) return;
      if (p.c === me) {
        if (E.isPenitent(p)) sorry++;
        if (p.t === 'R' && E.rookHeat(p) < E.MAX_HEAT) cool++;
        if (p.t === 'K' && i === throne(foe)) got.add('cesty');
      } else if (p.t === 'K' || p.t === 'B') {
        clergy++;
        if (p.t === 'K') pope = true; else cards++;
      }
    });
    if (sorry) stain = true;
    if (sorry >= FLAGEL) got.add('flagel');
    if (!cool) got.add('ohne');
    if (pope && cards && E.captives(s, foe).length === clergy) got.add('avignon');
  }
  n.upaleni = burned;
  if (burned >= VANITY) got.add('marnost');
  if (toppled >= 3) got.add('kostnice');

  if (result) {
    const end = result.reason === 'anathema' || result.reason === 'interdict'; // rozhodlo se na šachovnici
    const won = result.winner === me && (end || moves >= FULL); // vzdání a kontumace až od FULL tahů
    const whole = won || (moves >= FULL && (end || result.reason === 'draw')); // kdo se vzdal, odešel nebo netáhl, partii nedohrál
    const last = hist.length ? hist[hist.length - 1].after : START;
    if (whole) {
      if (!slow) got.add('santiago');
      if (!stain) got.add('stit');
      if (moves >= 100) got.add('stoleta');
      if (info.random) got.add('emauzy');
      if (result.reason === 'draw') got.add('smir');
    }
    if (won) {
      n.vyhra = 1;
      n.andel = info.help ? 0 : info.level || 0;
      if (early) got.add('hned');
      if (fell) got.add('habemus');
      if (result.reason === 'interdict') got.add('toci');
      if (last.crusade[foe] && !last.crusade[me]) got.add('bojovnici');
      const cards = ids('B', foe);
      if (last.board.filter((p) => p && p.t === 'B' && cards.includes(p.id)).length === cards.length) got.add('marne');
      if (last.board.filter((p) => p && p.c === me && p.t !== 'K' && p.t !== 'R').length <= 2) got.add('hrstka');
    }
  }
  if (!info.random) return { got: new Set(), kinds: new Set(), n: { odpust: 0, inkvizice: 0, upaleni: 0, vyprava: 0, vyhra: 0, andel: n.andel }, counts: false };
  return { got, kinds, n, counts: true };
}

// ---------- uložení ----------
// { got: { id: [čas každé úrovně] }, base: součty starých partií, games: { číslo partie: { n, u } }, kinds, andel, kampan }
const SUMS = ['odpust', 'inkvizice', 'upaleni', 'vyprava', 'vyhra'];
const KEEP = 200; // tolik posledních partií se pamatuje zvlášť, starší se jen přičtou

export function read(store, key) {
  const d = store.get(key) || {};
  const o = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const games = {};
  for (const [id, g] of Object.entries(o(d.games))) if (g && Array.isArray(g.n)) games[id] = { n: SUMS.map((k, i) => +g.n[i] || 0), u: +g.u || 0 };
  return { v: 1, got: o(d.got), base: o(d.base), games, kinds: typeof d.kinds === 'string' ? d.kinds : '', andel: +d.andel || 0, kampan: +d.kampan || 0, past: !!d.past };
}

export function total(d, what) {
  if (what === 'andel' || what === 'kampan') return d[what];
  const i = SUMS.indexOf(what);
  let sum = +d.base[what] || 0;
  for (const g of Object.values(d.games)) sum += g.n[i];
  return sum;
}
export const stageOf = (d, m) => (Array.isArray(d.got[m.id]) ? d.got[m.id].length : 0);

// Doplní nově získané úrovně a vrátí je: [{ m, stage }]
function settle(d, got, when) {
  const fresh = [];
  for (const m of MERITS) {
    const have = stageOf(d, m);
    let now = have;
    if (m.steps) now = m.steps.filter((x) => total(d, m.count) >= x).length;
    else if (got.has(m.id) || (m.kinds && m.kinds.every((k) => d.kinds.includes(k)))) now = 1;
    if (now <= have) continue; // jednou získané zůstává, i když se průběh partie opraví
    d.got[m.id] = [...(d.got[m.id] || []), ...Array(now - have).fill(when)];
    fresh.push({ m, stage: now });
  }
  return fresh;
}

export function record(store, key, gameId, j, when = Date.now()) {
  const d = read(store, key);
  // counts = false: partie se nesčítá a dřívější zápis o ní (z doby, kdy se počítaly všechny) zůstává
  if (j.counts !== false && (SUMS.some((k) => j.n[k]) || d.games[gameId])) d.games[gameId] = { n: SUMS.map((k) => j.n[k]), u: when };
  d.andel = Math.max(d.andel, j.n.andel);
  for (const k of j.kinds) if (!d.kinds.includes(k)) d.kinds += k;
  const all = Object.keys(d.games);
  if (all.length > KEEP) {
    all.sort((a, b) => d.games[a].u - d.games[b].u);
    for (const id of all.slice(0, all.length - KEEP)) {
      SUMS.forEach((k, i) => { d.base[k] = (+d.base[k] || 0) + d.games[id].n[i]; });
      delete d.games[id];
    }
  }
  const fresh = settle(d, j.got, when);
  store.set(key, d);
  return fresh;
}

// Zásluha, která nevzešla z partie (svíce, výuka)
export function award(store, key, id, when = Date.now()) {
  const d = read(store, key), fresh = settle(d, new Set([id]), when);
  if (fresh.length) store.set(key, d);
  return fresh;
}

// Partie, které byly v Kronice dřív než zásluhy, se jednou dopočítají (od nejstarší).
// Vrací, kolik zásluh hráč teď má, nebo 0, když staré partie žádnou nepřidaly.
export async function past(store, key, archive, levelOf, extra = []) {
  const held = () => { const d = read(store, key); return MERITS.reduce((n, m) => n + stageOf(d, m), 0); };
  if (read(store, key).past) return 0;
  const before = held();
  for (const x of [...archive].reverse()) {
    if (!x || (x.me !== 'w' && x.me !== 'b') || (x.kind !== 'online' && x.kind !== 'ai') || !Array.isArray(x.a)) continue;
    const hist = [];
    let s = START, whole = true;
    for (const a of x.a) {
      try { const r = E.applyAction(s, a); hist.push({ a, color: s.turn, events: r.events, after: r.state }); s = r.state; } catch (e) { whole = false; break; }
    }
    const info = { level: x.kind === 'ai' ? levelOf(String(x.desc)) : 0, random: /náhodn/.test(x.desc), help: !!x.help };
    record(store, key, `${x.id}-${x.me}`, judge(hist, x.me, (whole && x.res) || null, info), x.u || x.t || Date.now());
    await new Promise((r) => setTimeout(r, 0)); // stránka mezitím reaguje
  }
  for (const id of extra) award(store, key, id);
  const d = read(store, key);
  d.past = true;
  store.set(key, d);
  return held() > before ? MERITS.filter((m) => stageOf(d, m)).length : 0;
}
