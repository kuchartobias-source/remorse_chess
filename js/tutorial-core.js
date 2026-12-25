// Schizma – jádro výuky (čistá logika bez DOM): pozice úloh, chování soupeře, řešič a „proč to nejde“.
//
// Úloha (level):
//   w, b      figurky: 'Nc3 Bf4* Rb2:2'  (* = Pokání, u Inkvizitora žeton; :2 = Žár Hranice)
//   foe       (už nic neznamená) černý vždy táhne jako ve skutečné partii, řešič volí nejlepší obranu
//   moves     kolik tahů hráč má (svíčky)
//   won(s, ev)   splněno? (stav po tahu a události právě provedené akce); lost(s, ev) = nenávratně ztraceno
//   conclave  pole Kardinálů, mezi kterými hráč na začátku volí nového Papeže; ep = pole, na kterém jde hned svést
//   intro     tah černého, kterým úloha začíná (hráč ho uvidí; např. dvojkrok před Svedením)
//   when      'move' (cíl se posuzuje hned po tahu hráče) | 'reply' (až po odpovědi soupeře – obranné úlohy)
//   crusade, abjuratio   zapnou Křížovou výpravu / Abjuratio (jinak vypnuto, protože strany nejsou úplné)
//   last(s, m)  volitelný rychlý filtr: může tah m splnit cíl? (zrychluje řešič v posledním tahu)
//   atLeast(s)  volitelný odhad zdola: kolik tahů je na cíl nejméně potřeba (zrychluje řešič)
import * as E from './engine.js?v=66';

let seq = 1000; // id figurek jsou pro každé sestavení nová, deska si je nesplete s minulou úlohou

const TOKEN = /^([PNCBRQK])([a-h][1-8])(\*?)(?::([12]))?$/; // * kaje se, :2 Žár

// Pozice, ve které je hráč poprvé na tahu (po případném úvodním tahu černého)
export function build(lv) {
  const s = before(lv);
  return lv.intro ? E.applyAction(s, lv.intro).state : s;
}

// Pozice před úvodním tahem černého (bez něj totéž co build)
export function before(lv) {
  const s = E.initialState();
  s.board = Array(64).fill(null);
  for (const [txt, c] of [[lv.w, 'w'], [lv.b, 'b']]) {
    for (const tok of (txt || '').split(/\s+/).filter(Boolean)) {
      const m = tok.match(TOKEN);
      if (!m) throw new Error('Neplatná figurka ' + tok);
      const sq = E.sqIndex(m[2]);
      if (s.board[sq]) throw new Error('Dvě figurky na poli ' + m[2]);
      const p = { id: ++seq, t: m[1], c, pen: !!m[3] };
      if (p.t === 'R') p.heat = +(m[4] || 1);
      s.board[sq] = p;
    }
  }
  s.turn = lv.intro ? E.other(lv.side || 'w') : lv.side || 'w';
  s.crusade = { w: /w/.test(lv.crusaded || ''), b: /b/.test(lv.crusaded || '') };
  s.opts = { noCrusade: !lv.crusade, noAbjuratio: !lv.abjuratio };
  if (lv.ep) s.ep = E.sqIndex(lv.ep);
  if (lv.conclave) s.conclave = { color: lv.side || 'w', options: lv.conclave.map(E.sqIndex) };
  return s;
}

export const side = (lv) => lv.side || 'w';
// Kdo je na řadě (v Konkláve volí poražená strana)
export const actor = (s) => (s.conclave ? s.conclave.color : s.turn);

// Soupeř stojí: jen se předá tah (a propadne právo na Svedení)
export function pass(s) {
  const n = E.cloneState(s);
  n.turn = E.other(s.turn);
  n.ep = -1;
  return n;
}

// Stav jako klíč (bez id figurek)
export function keyOf(s) {
  let k = '';
  let gap = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p) { gap++; continue; }
    if (gap) { k += gap + '.'; gap = 0; }
    k += (p.c === 'w' ? p.t : p.t.toLowerCase()) + (p.pen ? '*' : '') + (p.t === 'R' && p.heat > 1 ? '"' : '');
  }
  return `${k}|${s.turn}${s.ep}${s.crusade.w ? 'W' : ''}${s.crusade.b ? 'B' : ''}${s.conclave ? '@' + s.conclave.options.join(',') : ''}`;
}

// ---------- akce ----------
// Akce = { a: zápis, m: tah | null (volba Papeže / stání) }
function movesOf(s) {
  if (s.conclave) return s.conclave.options.map((sq) => ({ a: '@' + E.sqName(sq), m: null }));
  return E.legalMoves(s).map((m) => ({ a: E.moveToString(m), m }));
}
export const PASS = { a: '-', m: null };

export function play(s, act) {
  if (act.a === '-') return { state: pass(s), events: [] };
  if (act.m) return E.applyLegal(s, act.m);
  return E.applyAction(s, act.a);
}

// Co může udělat soupeř. Vždy aspoň jedna položka (PASS = stojí).
export function foeActions(lv, s) {
  if (s.conclave) return movesOf(s);
  const all = movesOf(s); // jako ve skutečné partii: táhnout smí kterákoliv černá figurka, řešič volí nejlepší obranu
  return all.length ? all : [PASS]; // stát smí jen ten, kdo nemá jediný tah
}

const LIMIT_NODES = 4e5; // strop jednoho dotazu; nejtěžší úloha potřebuje řádově tisíce

// ---------- řešič ----------
const OVERFLOW = 'Řešič: příliš mnoho pozic';
export class Solver {
  constructor(lv) {
    this.lv = lv;
    this.me = side(lv);
    this.memo = new Map();
    this.nodes = 0;
  }

  // Jeden dotaz zvenku: počítadlo začíná od nuly a přetečení hru nezastaví (vrátí se `fallback`)
  ask(f, fallback) {
    this.nodes = 0;
    try { return f(this); } catch (e) { if (e.message !== OVERFLOW) throw e; this.over = true; return fallback; }
  }

  // Splněno je i tehdy, když hráč rovnou vyhraje partii (Exstirpatio nebo Abjuratio): přímou výhru úloha nikdy neodmítne
  won(s, ev) { return !!this.lv.won(s, ev) || (!!s.result && s.result.winner === this.me); }
  lost(s, ev) { return !!(this.lv.lost && this.lv.lost(s, ev)); }

  // Dokáže hráč (je na řadě) splnit cíl nejvýš `left` tahy proti jakékoli odpovědi soupeře?
  can(s, left) {
    if (left <= 0 && !s.conclave) return false;
    if (this.lv.atLeast && this.lv.atLeast(s) > left && !this.shortcut(s, left)) return false;
    const k = left + '/' + keyOf(s);
    const hit = this.memo.get(k);
    if (hit !== undefined) return hit;
    let ok = false;
    for (const x of movesOf(s)) {
      if (this.leadsToWin(s, x, left)) { ok = true; break; }
    }
    this.memo.set(k, ok);
    return ok;
  }

  // Vede akce x (hráče) k vynucenému splnění cíle v rámci `left` tahů?
  leadsToWin(s, x, left) {
    const cost = x.m ? 1 : 0;
    if (cost > left) return false;
    if (left === 1 && x.m && !this.decides(s, x.m)) return false;
    if (++this.nodes > LIMIT_NODES) throw new Error(OVERFLOW);
    const r = play(s, x);
    if (this.lost(r.state, r.events)) return false;
    if (this.lv.when !== 'reply' && this.won(r.state, r.events)) return true;
    if (r.state.result) return false;
    return this.survives(r.state, left - cost);
  }

  // Dala by se partie vyhrát dřív, než hráč splní úkol? Jen nutné podmínky: kdyby si řešič nebyl jistý, odpoví ano a hledá dál.
  shortcut(s, left) {
    const me = this.me, foe = E.other(me), k = E.popeSquare(s, foe), abj = !(s.opts && s.opts.noAbjuratio), m = left - 1; // m = tahy před rozhodujícím
    if (k < 0) return abj;
    if (left === 1) return E.inRookReach(s, me, k) || this.squeezable(s);
    let mine = 9; // za kolik tahů může nejdřív stoupnout Žár: braní a návrat Inkvizitora (s žetonem jen návrat), Poutník by musel nejdřív dorůst
    for (const p of s.board) if (p && p.c === me) mine = Math.min(mine, p.t === 'Q' ? (p.pen ? 1 : 2) : p.t === 'P' ? 3 : 9);
    for (let i = 0; i < 64; i++) { // Upálení: dojde Hranice k Papeži včas, i kdyby jí šel naproti?
      const p = s.board[i];
      if (!p || p.c !== me) continue;
      if (p.t === 'C' || (p.t === 'N' && !(s.opts && s.opts.noCrusade))) { if (abj) return true; } // Křižák umí Papeže znehybnit
      if (p.t === 'P' && abj && s.crusade[me] && this.growsIn(s, i, k, left)) return true; // i ten, který teprve doroste
      if (p.t !== 'R') continue;
      const h = E.rookHeat(p), d = E.cheb(i, k);
      if (d <= h + m * (h + 1) || (h < E.MAX_HEAT && m >= mine && d <= E.MAX_HEAT * (1 + m - mine) + m)) return true;
    }
    if (!abj) return false;
    if (left > 2) return true;
    // Abjuratio dvěma tahy bez Křižáka: Papeže je třeba obestavět. Každý tah zaplní jedno pole a to, ze kterého odešel, je volné.
    let safe = 0;
    for (const t of moves(s, foe)) {
      if (t.from !== k || t.kind) continue;
      let free = 0;
      for (let j = 0; j < 64; j++) if (j !== k && !s.board[j] && j !== t.to && E.cheb(j, t.to) === 1) free++;
      if (free > 1 && ++safe > 1) return false; // dvě úniková pole jedním tahem nezavře
    }
    return true;
  }

  // Mohl by Poutník z pole i dorůst do `left` tahů v Křižáka, který drží Papeže (na poli k, nebo o krok vedle)?
  growsIn(s, i, k, left) {
    const up = this.me === 'w' ? 8 : -8, far = this.me === 'w' ? 7 - (i >> 3) : i >> 3; // kolik řad zbývá
    if (far > 2 * left) return false;
    if (left > 2) return true;
    const foes = s.board.some((p) => p && p.c !== this.me && 'NCBQ'.includes(p.t)); // ti by mohli vstoupit do cesty a nechat se vzít
    for (const df of [-1, 0, 1]) {
      const f = (i & 7) + df, v = f >= 0 && f < 8 ? s.board[i + up + df] : null;
      if (f < 0 || f > 7 || (df && !foes && !(v && v.c !== this.me))) continue;
      const q = i - (i & 7) + f + up * far; // tady by dorostl
      for (let y = 0; y < 64; y++) if (E.cheb(y, k) <= 1 && knight(q, y)) return true;
    }
    return false;
  }

  // Poslední svíčka: může ještě tenhle tah splnit úkol, zabít Papeže, nebo vzít soupeři všechny tahy? (levné síto před zahráním tahu)
  decides(s, m) {
    const { last, atLeast } = this.lv, v = s.board[m.to];
    return (!(last && !last(s, m)) && !(atLeast && atLeast(s) > 1)) || (!!v && v.t === 'K') || this.squeezable(s);
  }

  // Může jediný tah vzít soupeři všechny tahy (Abjuratio)? Levná nutná podmínka: Papeže a Kardinály umí znehybnit Křižák,
  // každého jiného je potřeba zabít nebo mu zastavit jediné pole, kam smí.
  squeezable(s) {
    if (s.opts && s.opts.noAbjuratio) return false;
    if (this.sqFor === s) return this.sqVal;
    const grown = s.crusade[this.me] ? moves(s, this.me).filter((m) => m.promo).map((m) => m.to) : [], pope = E.popeSquare(s, E.other(this.me)); // Poutník může v Křižáka dorůst
    const have = s.board.some((p) => p && p.c === this.me && p.t === 'C'), holdsPope = have || grown.some((q) => knight(q, pope)), holds = have || grown.length > 0, to = new Map();
    for (const m of moves(s, E.other(this.me))) if (s.board[m.from].t !== 'R') to.set(m.from, [...(to.get(m.from) || []), m.to]);
    let men = 0, ok = true;
    for (const [from, list] of to) {
      const t = s.board[from].t;
      if (t === 'K' ? !holdsPope && list.length > 1 : t !== 'B' || !holds) { if (t === 'K') ok = false; else men++; }
    }
    this.sqFor = s;
    return (this.sqVal = ok && men < 4); // zabít, zastavit a odejít z pole, kam mířili nejvýš dva Poutníci
  }

  // Po tahu hráče: cíl zůstává splnitelný po KAŽDÉ odpovědi soupeře
  survives(s, left) {
    if (actor(s) === this.me) return this.can(s, left);
    for (const o of foeActions(this.lv, s)) if (!this.goodAfter(s, o, left)) return false;
    return true;
  }

  goodAfter(s, o, left) {
    const r = play(s, o);
    if (this.lost(r.state, r.events)) return false;
    if (this.won(r.state, r.events)) return true;
    if (r.state.result) return false;
    if (actor(r.state) !== this.me) return this.survives(r.state, left); // volba Papeže, pak ještě tah
    return this.can(r.state, left);
  }

  // Nejmenší počet tahů k cíli (hráč na řadě), nebo Infinity do `max`
  dist(s, max) {
    for (let n = s.conclave ? 0 : 1; n <= max; n++) if (this.can(s, n)) return n;
    return Infinity;
  }

  // Vítězné akce hráče v rámci `left` tahů
  winners(s, left) { return movesOf(s).filter((x) => this.leadsToWin(s, x, left)); }

  // Odpověď soupeře jako ve skutečné partii. Nejdřív vyvrátí chybu, jinak se brání co nejdéle. Stejně dlouhých obran bývá
  // víc: vybere tu nejtěžší pro hráče (zbude mu nejméně vítězných tahů), potom braní, novou hrozbu a cestu blíž k boji.
  reply(s, left) {
    const opts = foeActions(this.lv, s);
    if (opts.length === 1) return opts[0];
    const rows = opts.map((o) => {
      const r = play(s, o);
      let v;
      if (this.lost(r.state, r.events) || (r.state.result && !this.won(r.state, r.events))) v = 1000;
      else if (this.won(r.state, r.events)) v = -1;
      else if (actor(r.state) !== this.me) v = this.survives(r.state, left) ? 50 : 900;
      else { const d = this.dist(r.state, left); v = d === Infinity ? 900 : d * 10; }
      return { o, r, v };
    });
    const top = Math.max(...rows.map((x) => x.v)), tie = rows.filter((x) => x.v === top);
    if (tie.length === 1) return tie[0].o;
    const before = threats(s, s.turn);
    for (const x of tie) {
      const mine = actor(x.r.state) === this.me && !x.r.state.result;
      x.key = [
        mine && !moves(x.r.state, s.turn).length ? 1 : 0, // příště by neměl čím táhnout
        mine && top > 0 && top < 900 ? this.winners(x.r.state, left).length : 0,
        mine && top >= 900 && this.fallsNext(x.r.state) ? 1 : 0, // i na prohrané úloze se černý Papež brání, do ohně sám nevleze
        x.o.m && x.o.m.kind ? 0 : 1,
        mine ? -Math.max(0, threats(x.r.state, s.turn) - before) : 0,
        x.o.m && s.board[x.o.m.from].t === 'R' ? 1 : 0,
        x.o.m ? nearest(x.r.state, x.o.m.to, s.turn) : 9,
      ];
    }
    return tie.reduce((a, b) => (less(b.key, a.key) ? b : a)).o;
  }

  // Mohl by teď hráč jediným tahem zabít soupeřova Papeže, nebo rovnou vyhrát?
  fallsNext(s) {
    return movesOf(s).some((x) => { const r = play(s, x); return r.events.some((e) => e.type === 'popeFall' && e.color !== this.me) || (!!r.state.result && r.state.result.winner === this.me); });
  }
}

const knight = (a, b) => { const x = Math.abs((a & 7) - (b & 7)), y = Math.abs((a >> 3) - (b >> 3)); return b >= 0 && x * y === 2; };
const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
const moves = (s, c) => E.legalMoves({ ...s, turn: c, conclave: null, result: null }); // tahy strany c, kdyby byla na řadě
// Kolik soupeřových figurek by strana c mohla vzít, kdyby byla na tahu
const threats = (s, c) => new Set(moves(s, c).filter((m) => m.kind).map((m) => m.to)).size;
// Vzdálenost pole od nejbližší soupeřovy figurky (Hranice se nepočítá)
function nearest(s, sq, c) {
  let d = 9;
  s.board.forEach((p, i) => { if (p && p.c !== c && p.t !== 'R') d = Math.min(d, Math.max(Math.abs((i & 7) - (sq & 7)), Math.abs((i >> 3) - (sq >> 3)))); });
  return d;
}

export const playerActions = movesOf;

// ---------- „Proč to nejde“ ----------
// Hráč chce figurkou z pole `from` vzít soupeře na poli `to`, ale tah není legální. Vlastnosti pozice se po jedné
// vracejí do „nevinného“ stavu a zkouší se, kdy by braní šlo: co je k tomu nutné, to je důvod.
//   penitent = útočník se kaje, token = Inkvizitor vede zajatce, captive = útočník je v Zajetí,
//   rook = Hranici nelze vzít, pawn = Poutník na Papeže / bezúhonného Kardinála nesmí,
//   fire = cíl padne jen ohněm, popefire = Papež sám smí jen upalovat,
//   blocked = v cestě někdo stojí, straight = Poutník nebere rovně; null = tam figurka vůbec nedosáhne
function between(state, from, to) {
  const dx = (to & 7) - (from & 7), dy = (to >> 3) - (from >> 3), n = Math.max(Math.abs(dx), Math.abs(dy));
  if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return null;
  let men = 0;
  for (let i = 1; i < n; i++) if (state.board[from + i * (Math.sign(dy) * 8 + Math.sign(dx))]) men++;
  return { diag: !!(dx && dy), men };
}
export function whyNot(state, from, to) {
  const p = state.board[from], v = state.board[to];
  if (!p || !v || p.c === v.c) return null;
  if (p.t === 'P' && (from & 7) === (to & 7)) {
    const d = ((to >> 3) - (from >> 3)) * (p.c === 'w' ? 1 : -1);
    if (d === 1 || d === 2) return ['straight'];
  }
  if (p.t === 'B' || p.t === 'Q') {
    const b = between(state, from, to);
    if (b && b.men && (b.diag || p.t === 'Q')) return ['blocked'];
  }
  const legal = (s) => E.legalMoves({ ...s, turn: p.c, conclave: null, result: null }).some((m) => m.from === from && m.to === to);
  if (legal(state)) return null;
  const flips = {
    penitent: (s) => { if (s.board[from].t !== 'Q') s.board[from].pen = false; },
    token: (s) => { if (s.board[from].t === 'Q') s.board[from].pen = false; },
    captive: (s) => { for (const j of E.captorsOf(s, from)) if (j !== to) s.board[j] = null; },
    victim: (s) => { if (s.board[to].t === 'R' || s.board[to].t === 'K' || (s.board[to].t === 'B' && !s.board[to].pen)) { s.board[to].t = 'P'; s.board[to].pen = false; } },
    reach: (s) => { if (s.board[from].t === 'K') s.board[from].t = 'X'; },
  };
  const names = Object.keys(flips);
  const withFlips = (set) => {
    const s = E.cloneState(state);
    for (const n of set) flips[n](s);
    if (s.board[from].t === 'X') { // Papež mimo dosah: geometrie krále, jako by oheň hořel
      s.board[from].t = 'K';
      const d = Math.max(Math.abs((from & 7) - (to & 7)), Math.abs((from >> 3) - (to >> 3)));
      return d === 1 && !E.isCaptiveAt(s, from) && s.board[to].t !== 'R';
    }
    return legal(s);
  };
  if (!withFlips(names)) return null;
  const need = names.filter((n) => !withFlips(names.filter((x) => x !== n)));
  const out = [];
  for (const n of need) {
    if (n !== 'victim') { out.push(n === 'reach' ? 'popefire' : n); continue; }
    if (v.t === 'R') out.push('rook');
    else out.push(p.t === 'P' ? 'pawn' : 'fire');
  }
  return out.length ? out : null;
}

// ---------- „Proč už to nevyjde“ ----------
// Slepá ulička: vlastnosti pozice se po jedné mění a zkouší se, co by cíl ještě zachránilo. Vysvětlení je tak vždy pravdivé.
//   { why: 'many' }                    soupeřů k zabití je víc než svíček
//   { why: 'nobody' }                  všichni, kdo by mohli zabíjet, se kají a není, kdo by je vyzpovídal
//   { why: 'penitent' | 'token', sq }  stačilo by, aby se tahle jediná figurka nekála / neměla žeton
//   { why: 'time', n }                 cesta existuje, ale je o n tahů delší, než kolik zbývá svíček
//   { why: 'target', sq }              bez téhle jediné soupeřovy figurky by se zbytek stihl
//   null                               nepomohla by žádná z těchto změn
export function diagnose(L) {
  const { state: s, left, solver: S } = L;
  if (s.result || s.conclave || actor(s) !== S.me) return null;
  if (S.lv.atLeast && S.lv.atLeast(s) > left) return { why: 'many' };
  const mine = s.board.filter((p) => p && p.c === S.me && p.t !== 'R');
  if (mine.length && mine.every((p) => p.pen && (p.t === 'N' || p.t === 'B')) && !mine.some((p) => p.t === 'B' && mine.some((q) => q.t === 'N'))) return { why: 'nobody' };
  if (left > 0) {
    for (let i = 0; i < 64; i++) {
      const p = s.board[i];
      if (!p || p.c !== S.me || !p.pen) continue;
      const t = E.cloneState(s);
      t.board[i].pen = false;
      if (S.ask(() => S.can(t, left), false)) return { why: p.t === 'Q' ? 'token' : 'penitent', sq: i };
    }
  }
  const longer = (n) => S.ask(() => S.can(s, left + n), false);
  if (longer(1)) return { why: 'time', n: 1 };
  if (left > 0 && S.lv.atLeast && S.lv.atLeast(s) > 1) {
    for (let i = 0; i < 64; i++) {
      const p = s.board[i];
      if (!p || p.c === S.me || p.t === 'R' || p.t === 'K') continue; // Papež cílem není; bez něj by černému jen došly tahy
      const t = E.cloneState(s);
      t.board[i] = null;
      if (S.ask(() => S.can(t, left), false)) return { why: 'target', sq: i };
    }
  }
  return longer(2) ? { why: 'time', n: 2 } : null;
}

// ---------- průběh jedné úlohy (stejný pro obrazovku i pro testy) ----------
export class Lesson {
  constructor(lv) {
    this.lv = lv;
    this.solver = new Solver(lv);
    this.resets = 0;
    this.start();
  }

  start() {
    const pre = before(this.lv);
    this.intro = null; // úvodní tah černého: hráč ho uvidí, ale vrátit ho nejde
    if (this.lv.intro) {
      const r = E.applyAction(pre, this.lv.intro);
      this.intro = { pre, a: this.lv.intro, events: r.events };
      this.state = r.state;
    } else this.state = pre;
    this.left = this.lv.moves;
    this.status = 'play';  // play | won | dead
    this.cause = null;     // proč je konec: time (došly tahy) | stuck (cíl už nejde splnit) | lost | result
    this.past = [];
    this.log = [];         // { who: 'me' | 'foe', a, events }
  }

  get waitsForFoe() { return this.status === 'play' && actor(this.state) !== this.solver.me; }
  actions() { return this.status === 'play' && !this.waitsForFoe ? playerActions(this.state) : []; }
  get canUndo() { return this.past.length > 0 && this.status !== 'won'; }

  // Tah hráče; vrací události, nebo null, když tah není možný
  me(a) {
    const x = this.actions().find((y) => y.a === a);
    if (!x) return null;
    this.past.push({ state: this.state, left: this.left, log: this.log.length });
    const r = play(this.state, x);
    if (x.m) this.left -= 1;
    this.take(r, 'me', a);
    return r.events;
  }

  // Odpověď soupeře (nebo jen předání tahu); volat, dokud platí waitsForFoe
  foe() {
    const S = this.solver, o = S.ask(() => S.reply(this.state, this.left), null) || foeActions(this.lv, this.state)[0];
    const r = play(this.state, o);
    this.take(r, 'foe', o.a);
    return { a: o.a, events: r.events };
  }

  take(r, who, a) {
    const { solver: S, lv } = this;
    this.state = r.state;
    this.log.push({ who, a, events: r.events });
    if (S.lost(r.state, r.events)) this.end('dead', 'lost');
    else if ((who === 'foe' || lv.when !== 'reply') && S.won(r.state, r.events)) this.end('won');
    else if (r.state.result) this.end('dead', 'result');
    else if (!this.waitsForFoe && !S.ask(() => S.can(r.state, this.left), this.left > 0)) this.end('dead', this.left <= 0 ? 'time' : 'stuck');
  }

  end(status, cause = null) { this.status = status; this.cause = cause; }

  undo() {
    const p = this.past.pop();
    if (!p) return false;
    this.state = p.state;
    this.left = p.left;
    this.log.length = p.log;
    this.status = 'play';
    this.cause = null;
    return true;
  }

  reset() { this.resets++; this.start(); }

  // Nejlepší akce z této pozice: { from, to, a } (u volby Papeže jen to)
  best() {
    if (this.status !== 'play' || this.waitsForFoe) return null;
    const S = this.solver, n = S.ask(() => S.dist(this.state, this.left), Infinity);
    if (n === Infinity) return null;
    const x = S.ask(() => S.winners(this.state, Math.max(n, 0)), [])[0];
    if (!x) return null;
    return x.m ? { a: x.a, from: x.m.from, to: x.m.to } : { a: x.a, from: -1, to: E.sqIndex(x.a.slice(1)) };
  }
}
