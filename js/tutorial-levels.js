// Schizma – kampaň „Sedm dní“: úlohy výuky.
//
// Každá úloha: pozice (w, b), soupeř (foe), počet tahů (moves), cíl (won), texty a smlouva pro ověřovač:
//   rule   co úloha učí            trap   přirozené chybné první tahy (musí prohrát)
//   need   druhy událostí, které se objeví v každém řešení       line   vzorové řešení (jen tahy hráče)
// Texty: say = slova Boha (at = pole, na která světlo ukáže), task = úkol, hint = slovní postrčení, done = co si odnést,
//   dead = vlastní důvod slepé uličky (text, nebo funkce stavu; null → obecný důvod spočítaný z pozice),
//   stuck = totéž, ale jen pro případ, kdy ani výpočet z pozice nic konkrétního nenajde,
//   noHalo = svatozář (zpověď po tahu) se při výběru neukáže, protože by úlohu prozradila.
import * as E from './engine.js?v=64';
import { whyNot, diagnose, Solver } from './tutorial-core.js?v=64';

// ---------- cíle ----------
const at = (s, sq) => s.board[E.sqIndex(sq)];
const has = (s, sq, c, t) => { const p = at(s, sq); return !!p && p.c === c && (!t || p.t === t); };
const some = (s, f) => s.board.some((p, i) => p && f(p, i));
const noBlack = (s) => !some(s, (p) => p.c === 'b');
// Všichni černí kromě Papeže (ten v úloze jen žije a táhne jako ve skutečné partii)
const noFlock = (s) => !some(s, (p) => p.c === 'b' && p.t !== 'K');
const flock = (s) => s.board.reduce((n, p) => n + (p && p.c === 'b' && p.t !== 'K' ? 1 : 0), 0);
const blacks = (s) => s.board.reduce((n, p) => n + (p && p.c === 'b' ? 1 : 0), 0); // každý tah zabije nejvýš jednoho
const allClean = (s) => !some(s, (p) => p.c === 'w' && p.pen);
const exstirpatio = (s) => !!s.result && s.result.reason === 'anathema' && s.result.winner === 'w';
const abjuratio = (s) => !!s.result && s.result.reason === 'interdict' && s.result.winner === 'w';
const onPope = (s, m) => { const v = s.board[m.to]; return !!v && v.t === 'K'; };
const heat2 = (s) => some(s, (p) => p.c === 'w' && p.t === 'R' && p.heat > 1);
const alive = (s, t) => some(s, (p) => p.c === 'w' && p.t === t);
const falls = (ev, f) => ev.some((e) => e.type === 'capture' && e.piece.c === 'b' && f(e)); // hráč právě zabil toho, o koho jde
const whiteFell = (s, ev) => ev.some((e) => e.type === 'capture' && e.piece.c === 'w');
const safeTurn = (s, ev) => s.turn === 'w' && !whiteFell(s, ev);
const cleanTurn = (s, ev) => allClean(s) && safeTurn(s, ev); // čistí a nikdo nepadl ani po odpovědi černého
const allEvents = (L) => L.log.flatMap((x) => x.events);
const near = (s, t, f) => some(s, (p, i) => p.c === 'w' && p.t === t && some(s, (q, j) => q.c === 'w' && f(i, j, q)));
const touches = (i, j) => i !== j && E.cheb(i, j) === 1;
const atCorner = (i, j) => Math.abs((i & 7) - (j & 7)) === 1 && Math.abs((i >> 3) - (j >> 3)) === 1;

// ---------- společné důvody slepé uličky ----------
// Černý Papež žije: proč to nestačí (pořadí: nahradil by ho nástupce → stojí v ohni, ale nikdo nedosáhne → je mimo oheň)
const popeFalls = (s, ev) => ev.some((e) => e.type === 'popeFall' && e.color === 'b');
function popeDead(s, L) {
  const k = E.popeSquare(s, 'b'), heirs = E.cleanCardinals(s, 'b');
  if (k < 0 || L.left <= 0) return null;
  const relaxed = new Solver({ ...L.lv, won: popeFalls, lost: null });
  if (heirs.length && !s.result && relaxed.ask(() => relaxed.can(s, L.left), false)) {
    return { t: `Papeže upálit stihneš, ale hned ho nahradí Kardinál na ${E.sqName(heirs[0])}, protože se nekaje${L.lv.day > 5 ? ' a nikdo ho nedrží' : ''}.`, at: [E.sqName(heirs[0])] };
  }
  const on = { at: [E.sqName(k)] };
  if (E.inRookReach(s, 'w', k)) return { t: 'Černý Papež stojí v ohni, ale nikdo z tvých, kdo ho smí sebrat, k němu včas nedojde.', ...on };
  if (L.left === 1) return { t: 'Černý Papež je mimo dosah tvé Hranice a zbývá jediná svíčka.', ...on };
  return { t: 'Zahnat černého Papeže do ohně a ještě ho tam sebrat, to už se zbylými svíčkami nestihneš.', ...on };
}
// Padlého Papeže nahradil Kardinál
const crowned = (L) => allEvents(L).some((e) => e.type === 'conclave' && e.color === 'b');
// Kdo teď stojí na poli sq, toho mezitím vyzpovídal jeho Papež
const shriven = (L, sq) => allEvents(L).some((e) => e.type === 'absolve' && e.byT === 'K' && e.id === (at(L.state, sq) || {}).id);
const heirDead = (s, L) => {
  const x = crowned(L) ? { t: 'Kardinál se nekál, a tak hned usedl na stolec.', at: [E.sqName(E.popeSquare(s, 'b'))] } : popeDead(s, L);
  if (x && shriven(L, x.at[0])) {
    x.t = crowned(L) ? 'Kardinál sice zhřešil, ale jeho Papež ho hned vyzpovídal. Čistý usedl na stolec.'
      : x.t.replace(/, protože se nekaje.*$/, '. Zhřešil, ale jeho Papež ho hned vyzpovídal.');
  }
  return x;
};
// Kající se figurka padla dřív, než došla ke zpovědi
function unshriven(L) {
  const c = allEvents(L).find((e) => e.type === 'capture' && e.piece.c === 'w' && e.piece.pen);
  return c ? { t: `${E.NAMES[c.piece.t]} na ${E.sqName(c.sq)} padl dřív, než se vyzpovídal.`, at: [E.sqName(c.sq)] } : null;
}
// Chvíle pro Svedení minula (svádí se jen hned po dvojkroku)
const missed = (L) => (allEvents(L).some((e) => e.type === 'capture' && e.kind === 'ep' && e.by.c === 'w') ? null : 'Svést jde jen hned po dvojkroku. Ta chvíle minula.');
// Kdo padl v obranné úloze
function fellDead(s, L) {
  const c = allEvents(L).filter((e) => e.type === 'capture' && e.piece.c === 'w').pop();
  if (!c) return null;
  const on = { at: [E.sqName(c.sq)] };
  if (c.piece.t === 'K') return { t: 'Papež stál v dosahu černé Hranice a černá figurka ho tam sebrala. Shořel.', ...on };
  if (c.piece.t === 'B' && c.piece.pen) return { t: 'Tenhle Kardinál se kál. Koho nechrání nevina, toho zabije kdokoliv.', ...on };
  if (c.piece.t === 'B') return { t: 'Kardinál stál v dosahu černé Hranice a tam ho nevina nechrání.', ...on };
  return { t: `${E.NAMES[c.piece.t]} na ${E.sqName(c.sq)} padl.`, ...on };
}

export const DAYS = [
  { n: 1, name: 'Krev', eve: 'den první', motto: 'Kdo prolije krev, ponese ji s sebou.' },
  { n: 2, name: 'Oheň', eve: 'den druhý', motto: 'Co oheň pozře, to nikoho netíží.' },
  { n: 3, name: 'Stolec', eve: 'den třetí', motto: 'Papeže neporaníš mečem.' },
  { n: 4, name: 'Pouť', eve: 'den čtvrtý', motto: 'Poslední budou prvními.' },
  { n: 5, name: 'Inkvizice', eve: 'den pátý', motto: 'Zajatec živí oheň.' },
  { n: 6, name: 'Kříž', eve: 'den šestý', motto: 'Deus vult.' },
  { n: 7, name: 'Odpočinek', eve: 'den sedmý', motto: 'Světlo odpočívá. Teď vidíš bez něj.' },
];

export const LEVELS = [
  // ==================== DEN PRVNÍ – KREV ====================
  {
    id: 'krev', day: 1, title: 'První krev', rule: 'braní mimo dosah Hranice = Pokání',
    w: 'Nc3', b: 'Pd5', foe: 'still', moves: 3, won: noBlack, atLeast: blacks, need: ['penance'], line: ['c3d5'],
    say: [
      { t: 'Budiž světlo.' },
      { t: 'Vítej, duše. Tohle je Misionář. Klepni na něj a tečky ukážou, kam smí skočit.', at: ['c3'] },
    ],
    task: 'Zabij Misionářem černého Poutníka.',
    hint: 'Klepni na Misionáře. Kruh kolem Poutníka znamená, že na něj dosáhne. Pak klepni na Poutníka.',
    stuck: (s) => (alive(s, 'N') ? 'Poutník uhnul a Misionář už ho včas nedohoní.' : 'Misionář padl a jiného nemáš.'),
    done: 'Misionář prolil krev a nese fialový žeton: Pokání. Chodit smí, zabíjet ne, dokud ho někdo nevyzpovídá.',
  },
  {
    id: 'hrich', day: 1, title: 'Každému jeho hřích', rule: 'kdo se kaje, nesmí brát – každý unese jednu krev',
    w: 'Nb1 Ne4 Ne5', b: 'Pc6 Pc3 Pc5', foe: 'still', moves: 3, won: noBlack, atLeast: blacks, need: ['penance'],
    trap: ['e4c5', 'e4c3', 'e5c6'], line: ['b1c3', 'e5c4', 'e4c5'],
    say: [
      { t: 'Kdo zabije, propadne Pokání a sám už zabíjet nesmí. Ostatních se to netýká.' },
      { t: 'Každý tvůj tah zhasne jednu svíčku. Až dohoří, začneš úlohu znovu.' },
      { t: 'Klepni i na černé: uvidíš, kam mohou.', at: ['c3'] },
    ],
    task: 'Zabij všechny tři Poutníky.',
    hint: 'Klepni na každého Misionáře a podívej se, na koho dosáhne. Poutníka, který došel nejdál, zastav jako prvního.',
    done: 'Každý unese jednu krev. Než zabiješ, rozmysli si, kdo zabije koho.',
  },
  {
    id: 'zpoved', day: 1, title: 'Zpověď', rule: 'Kardinál zpovídá jen vodorovně a svisle', noHalo: true,
    w: 'Nf3* Bc4 Bf6', b: 'Ph6', foe: 'still', moves: 1, when: 'reply', won: cleanTurn, lost: whiteFell, need: ['absolve'],
    trap: ['f3e5', 'f3g5'], line: ['f3d4'],
    say: [{ t: 'Pokání se figurka zbaví zpovědí. Kardinál vyzpovídá toho, kdo stojí hned vedle něj: vodorovně nebo svisle, nikdy šikmo.', at: ['c4', 'f6'] }],
    task: 'Doveď Misionáře jediným tahem ke zpovědi.',
    hint: 'Kardinálové jsou dva. U jednoho z nich Misionář dopadne vždycky jen šikmo.',
    dead: (s, L) => unshriven(L) || (near(s, 'N', (i, j, q) => q.t === 'B' && atCorner(i, j))
      ? 'Misionář stojí u Kardinála šikmo. Tak ho nevyzpovídá.'
      : 'Vedle Misionáře teď žádný Kardinál nestojí.'),
    done: 'Žeton je pryč. Zpověď proběhne sama na konci tvého tahu.',
  },
  {
    id: 'dve-duse', day: 1, title: 'Dvě duše', rule: 'zpovědník může přijít sám a vyzpovídá všechny vedle sebe', noHalo: true,
    w: 'Nf5* Ng4* Bb8', b: 'Ph4', foe: 'still', moves: 1, when: 'reply', won: cleanTurn, lost: whiteFell, need: ['absolve'],
    trap: ['b8e5', 'b8g3'], line: ['b8f4'],
    say: [{ t: 'Hříšník nemusí chodit za zpovědníkem. Kardinál může přijít sám a vyzpovídá každého, vedle koho zastaví.', at: ['b8'] }],
    task: 'Zbav oba Misionáře Pokání jediným tahem.',
    hint: 'Hledej pole, které sousedí s oběma Misionáři stranou, ne rohem.',
    dead: (s, L) => unshriven(L) || (s.board.filter((p) => p && p.c === 'w' && p.pen).length === 1
      ? 'Jeden je čistý, ale druhý se kaje dál.'
      : 'Ani jeden z nich teď nemá Kardinála hned vedle sebe.'),
    done: 'Jeden zpovědník zvládne i několik duší najednou.',
  },
  {
    id: 'stin', day: 1, title: 'Ve stínu Kardinála', rule: 'braní vedle zpovědníka se odpouští v témže tahu', noHalo: true,
    // bílý Poutník na b4 drží černého na b5: jinak by napadený Poutník prostě utekl a úloha by neměla řešení
    w: 'Nc6 Ba8 Pb4', b: 'Pa7 Pd4 Pb5', foe: 'still', moves: 2, won: (s, ev) => falls(ev, (e) => e.sq === E.sqIndex('b5')), need: ['absolve'],
    trap: ['c6d4'], line: ['c6a7', 'a7b5'],
    say: [{ t: 'Zpověď přichází na konci každého tvého tahu. I toho, ve kterém zabiješ.' }],
    task: 'Zabij černého Poutníka na b5.',
    hint: 'K b5 vedou dvě cesty a na obou někdo stojí. U jedné z nich čeká Kardinál.',
    dead: (s) => (has(s, 'd4', 'w') ? 'Na d4 nikdo nezpovídá. Misionář se kaje a na b5 už zabít nesmí.' : null),
    done: 'Kdo zabije vedle svého Kardinála, je hned zase čistý.',
  },
  {
    id: 'papez-slysi', day: 1, title: 'Papež slyší všechny', rule: 'Kardinála zpovídá jen Papež; Papež slyší i šikmo', noHalo: true,
    w: 'Be6* Be5 Kf3', b: 'Pg6', foe: 'still', moves: 1, when: 'reply', won: cleanTurn, lost: whiteFell, need: ['absolve'],
    trap: ['e6f5', 'e6d5'], line: ['e6g4'],
    say: [{ t: 'Kardinál hřeší také, ale jiný Kardinál ho nevyzpovídá. To smí jen Papež a ten slyší na všechny strany, i šikmo.', at: ['e6', 'f3'] }],
    task: 'Zbav Kardinála na e6 Pokání jediným tahem.',
    hint: 'Hledej pole, které se dotýká Papeže. Stačí rohem.',
    dead: (s, L) => {
      if (unshriven(L)) return unshriven(L);
      if (has(s, 'e6', 'w', 'B')) return has(s, 'f3', 'w', 'K') ? 'Kardinál na e6 se kaje dál. K Papeži musí dojít on.' : 'Papež k němu jedním krokem nedojde.';
      return near(s, 'B', (i, j, q) => q.t === 'B' && touches(i, j)) ? 'Kardinál Kardinála nezpovídá. Musí až k Papeži.' : 'Vedle kajícího se Kardinála nestojí Papež.';
    },
    done: 'Papež vyzpovídá každého, Kardinál jen Poutníka a Misionáře. A Papež slyší i šikmo: stačí se ho dotknout rohem.',
  },
  {
    id: 'ctyri', day: 1, title: 'Tři krve', rule: 'plánování řady braní podle zpovědníků',
    w: 'Nf1 Bc8 Ka5', b: 'Pa6 Pd5 Pd2', foe: 'still', moves: 3, won: noBlack, atLeast: blacks, need: ['absolve'],
    trap: ['c8a6'], line: ['f1d2', 'c8a6', 'a6d3'],
    say: [{ t: 'Teď všechno dohromady. Papež krev neprolévá, jen naslouchá. Kde tě po tahu čeká zpověď, tam ti od teď ukážu zlatou svatozář.' }],
    task: 'Zabij všechny tři Poutníky.',
    hint: 'Nejdřív zastav Poutníka, který došel nejdál. Kardinál ať pak zabije tam, kde ho hned vyzpovídá Papež.',
    done: 'Poslední krev už odpuštění nepotřebuje. Dobrý plán počítá i s tahy soupeře.',
  },
  {
    id: 'obet', day: 1, title: 'Dva lovci', rule: 'kající se soupeř nikoho neohrozí; utéct se dá jen tam, kam nikdo nedosáhne',
    w: 'Ne2 Ng8', b: 'Nh5*', foe: 'guard', moves: 3, won: noBlack, atLeast: blacks, need: ['penance'],
    line: ['g8f6', 'e2d4', 'd4f5'],
    say: [{ t: 'Černý Misionář prolil krev a kaje se. Utíkat smí, ale zabít nikoho nemůže. Klepni na něj a uvidíš, kam může skočit.', at: ['h5'] }],
    task: 'Zabij černého Misionáře.',
    hint: 'Jeho fialový žeton je tvoje výhoda: klidně mu skoč pod nos. Potom mu druhým Misionářem zavři útočiště.',
    dead: (s) => (alive(s, 'N') ? null : 'Nezbyl nikdo, kdo by ho zabil.'),
    stuck: 'Černý Misionář má pořád kam skočit. Nejdřív mu zavři cesty, potom teprve udeř.',
    done: 'Kající se soupeř nikoho neohrozí. Utéct se dá jen tam, kam nikdo nedosáhne, a dva lovci zavřou víc cest než jeden.',
  },
  // ==================== DEN DRUHÝ – OHEŇ ====================
  {
    id: 'ohen', day: 2, title: 'Živý oheň', rule: 'upálení v dosahu Hranice je bez Pokání; Hranice skáče',
    w: 'Ra3 Ne2 Pc2', b: 'Pc4', foe: 'still', moves: 2, won: (s) => noBlack(s) && allClean(s), atLeast: blacks, lost: (s) => !allClean(s), need: [],
    line: ['a3b3', 'e2c3'],
    say: [
      { t: 'Tohle je Hranice. Sama nezabíjí a nikdo ji nestrhne. Pálí na polích kolem sebe, i šikmo: to je její dosah. Kamkoliv v něm s ní smíš i táhnout.', at: ['a3'] },
      { t: 'Když zabiješ v dosahu své Hranice, oběť shoří a nikdo se nekaje. Smrt bez Pokání poznáš podle ohnivého kruhu.' },
    ],
    task: 'Zabij Poutníka, aniž by kdo propadl Pokání.',
    hint: 'Nejdřív přines oheň k Poutníkovi. Teprve pak ať udeří Misionář.',
    dead: (s) => (allClean(s) ? null : 'Poutník zemřel mimo dosah Hranice. Je to obyčejná krev a Misionář se kaje.'),
    done: 'Kdo zabíjí v dosahu své Hranice, zůstává čistý a může hned znovu. Dřívější Pokání ale oheň nesejme.',
  },
  {
    id: 'ruce', day: 2, title: 'Prosté ruce', rule: 'Poutník neupaluje; Misionář v ohni zůstává čistý a smí brát znovu',
    w: 'Ra3 Nd4 Pa2', b: 'Pa7 Pb3', foe: 'still', moves: 3, won: (s) => noBlack(s) && allClean(s), atLeast: blacks, lost: (s) => !allClean(s), need: ['burn'],
    trap: ['a2b3'], line: ['d4b3', 'a3a4', 'b3a5'],
    say: [{ t: 'Upalovat smí každý kromě Poutníka. Když zabije Poutník, je to vždycky krev a Pokání, i v dosahu Hranice.', at: ['a2'] }],
    task: 'Zabij oba černé Poutníky, aniž by kdo propadl Pokání.',
    hint: 'Tvůj Poutník má ruce svázané. Kolik práce zvládne Misionář sám?',
    dead: (s) => (allClean(s) ? null : (some(s, (p) => p.c === 'w' && p.t === 'P' && p.pen)
      ? 'Zabil Poutník, a Poutník neupaluje. Propadá Pokání.' : 'Tahle smrt byla mimo oheň, takže přišlo Pokání.')),
    done: 'Poutníkovi oheň nepomůže. Ostatní v něm zabíjejí bez Pokání, dokud jsou sami čistí.',
  },
  {
    id: 'zed', day: 2, title: 'Zeď', rule: 'Hranice je nezničitelná překážka',
    w: 'Re4 Nd4 Nb2', b: 'Bg7', foe: 'guard', moves: 1, when: 'reply', need: [], won: safeTurn, lost: whiteFell,
    trap: ['d4f3', 'd4f5', 'd4c6'], line: ['e4e5'],
    say: [{ t: 'Černý Kardinál chodí šikmo, jak daleko chce, ale nikoho nepřeskočí. Míří na tvého Misionáře a za ním stojí druhý.', at: ['g7', 'd4', 'b2'] }],
    task: 'Táhni tak, aby po tahu černých žili oba Misionáři.',
    hint: 'Když uteče první, padne druhý. Postav Kardinálovi do cesty něco, co nikdo nestrhne.',
    dead: 'Kardinál si došel pro Misionáře.',
    done: 'Hranici nikdo nestrhne a přes ni projde jen ten, kdo skáče. Platí to pro černé i pro tvé vlastní.',
  },
  {
    id: 'zen', day: 2, title: 'Ohnivá žeň', rule: 'oheň jde posouvat uprostřed žně; kdo se kaje, nesmí ani upalovat',
    w: 'Rg2 Ne5 Nf1', b: 'Pg3 Pg6 Pe6', foe: 'still', moves: 4, won: noBlack, atLeast: blacks, need: ['burn', 'penance'],
    trap: ['e5g6'], line: ['f1g3', 'g2f3', 'e5g4', 'g4e5'],
    say: [{ t: 'Dva Misionáři, tři Poutníci, čtyři svíčky. A pamatuj: kdo se kaje, nesmí ani upalovat.' }],
    task: 'Zabij všechny tři Poutníky.',
    hint: 'Krev mimo oheň si nech na konec. Hranice nemusí stát: posuň oheň tam, kam Poutníci jdou.',
    done: 'Hranice jde s tebou. Dobrý žnec přenáší oheň tam, kde bude zabíjet příště.',
  },
  // ==================== DEN TŘETÍ – STOLEC ====================
  {
    id: 'nedotknutelny', day: 3, title: 'Nedotknutelný', rule: 'čistý Kardinál padne jen ohněm, kající se každému; Poutník na čistého nesmí',
    w: 'Rg8 Nd6 Pg6', b: 'Bh8 Pg7 Bc4*', foe: 'still', moves: 2, won: (s, ev) => falls(ev, (e) => e.piece.t === 'B' && !e.piece.pen), atLeast: () => 1, need: ['burn'],
    trap: ['d6c4'], line: ['d6f7', 'f7h8'],
    say: [{ t: 'Kardinál bez viny je nedotknutelný: zabije ho jen oheň. Poutník proto na něj nesmí nikdy. Kající se Kardinál ale padne každému.', at: ['h8', 'c4'] }],
    task: 'Zabij čistého Kardinála.',
    hint: 'Kající se Kardinál je snadná kořist, ale úkol je jinde. Jak dostaneš toho čistého do ohně?',
    stuck: (s) => (has(s, 'c4', 'w') ? 'Padl ten kající se, úkolem byl čistý na h8. A Misionář se teď kaje, takže upalovat nesmí.' : null),
    done: 'Čistého Kardinála zabije jen oheň. Jakmile prolije krev, nevina ho přestane chránit.',
  },
  {
    id: 'zivy-stit', day: 3, title: 'Živý štít', rule: 'Papež v ohni nemusí utíkat; čistý Kardinál mimo oheň je neprůstřelný štít',
    w: 'Ke7 Bf5', b: 'Qe3 Rf6 Bd3', foe: 'guard', moves: 1, when: 'reply', need: [], won: safeTurn, lost: whiteFell,
    trap: ['f5e6', 'e7d8', 'e7d7'], line: ['f5e4'],
    say: [
      { t: 'Tvůj Papež stojí v dosahu černé Hranice. Sám oheň ho nezabije. Upálen bude, až ho tam sebere černá figurka, která není Poutník.', at: ['e7', 'f6'] },
      { t: 'A právě teď ho může sebrat Inkvizitor z e3. Ten chodí rovně i šikmo, jak daleko chce.', at: ['e3'] },
    ],
    task: 'Táhni tak, aby černí nemohli nikoho zabít.',
    hint: 'Čistého Kardinála zabije jen oheň. Postav ho do cesty tam, kam černá Hranice nedosáhne.',
    dead: fellDead,
    done: 'Papež před ohněm utíkat nemusí, stačí, že ho tam nikdo nesebere. A čistý Kardinál mimo oheň je štít, který nikdo neprorazí.',
  },
  {
    id: 'vlastni-ruka', day: 3, title: 'Vlastní rukou', rule: 'Papež sám jen upaluje, bez Pokání, o jedno pole',
    w: 'Ke2 Rf1', b: 'Be1 Pf2 Pe6', foe: 'still', moves: 4, won: noBlack, atLeast: blacks, need: ['execute'],
    trap: ['e2f2'], line: ['e2e1', 'e1f2', 'f1e2', 'f2e3'],
    say: [{ t: 'Papež si ruce krví nešpiní. Smí jen upalovat, a to na poli hned vedle sebe. Pokání za to není.', at: ['e2'] }],
    task: 'Zabij všechny tři. Máš jen Papeže a oheň.',
    hint: 'Kardinál by z ohně hned utekl, tak začni jím. Poutník z e6 je daleko: oheň k němu musíš teprve přinést.',
    stuck: (s) => (some(s, (p) => p.c === 'b' && p.t === 'B') && !has(s, 'e1', 'b') ? 'Kardinál z ohně utekl. Toho bylo potřeba upálit jako prvního.' : null),
    done: 'Papež upaluje znovu a znovu a čistý zůstane vždycky. Jen oheň musí jít s ním.',
  },
  {
    id: 'ignis', day: 3, title: 'Ignis!', rule: 'Papež padne jen ohněm; Hranice je i překážka; uzavřít útěk',
    w: 'Rg6 Ne7 Bd4', b: 'Kh8 Pa6', foe: 'defend', moves: 2, abjuratio: true, won: exstirpatio, last: onPope, need: ['monitum'],
    trap: ['g6g7'], line: ['g6h7', 'e7g8'],
    say: [
      { t: 'Černý Papež. I on padne jedině ohněm: musí stát v dosahu tvé Hranice, když na něj udeříš.', at: ['h8'] },
      { t: 'Papež před ohněm uteče, pokud má kam. Mysli i na pole, na která může uhnout.' },
    ],
    task: 'Upal černého Papeže.',
    hint: 'Papež může stát, nebo uhnout o pole. Oheň musí hořet všude, kam dojde, a někdo tam musí dosáhnout.',
    dead: popeDead,
    done: '„Ignis!“ zazní, když oheň dojde k Papeži. Vejde-li do něj Papež sám, nezazní nic. Konec přijde, až na něj v ohni někdo udeří.',
  },
  {
    id: 'pokuseni', day: 3, title: 'Nejdřív nástupce', rule: 'Exstirpatio: Papež padne a žádný čistý Kardinál ho nenahradí',
    w: 'Rh7 Ne7 Nf7', b: 'Kh8 Bg8 Pg7 Pe5', foe: 'guard', moves: 2, won: exstirpatio, last: onPope, need: ['burn'],
    trap: ['f7h8', 'f7e5'], line: ['e7g8', 'f7h8'],
    say: [{ t: 'Padlého Papeže hned nahradí Kardinál, ale jen takový, který se nekaje. Když žádný není, vyhráváš.', at: ['h8', 'g8'] }],
    task: 'Zabij černého Papeže tak, aby ho neměl kdo nahradit.',
    hint: 'Padne-li první Papež, Kardinál ho hned nahradí. Koho tedy upálit dřív?',
    dead: heirDead,
    done: 'Čistý Kardinál je Papežův nástupce. Když Papež padne a nástupce není, hra končí. Říká se tomu Exstirpatio, vyhubení.',
  },
  {
    id: 'konklave', day: 3, title: 'Konkláve', rule: 'po pádu Papeže volí poražený; nový Papež zpovídá z místa, kde stál',
    w: 'Bg3* Bh3 Be5 Rg8', b: 'Kh8 Pg7 Ph7', foe: 'still', conclave: ['h3', 'e5'], moves: 2, won: exstirpatio, last: onPope, need: ['conclave', 'absolve', 'burn'],
    trap: ['@e5'], line: ['@h3', 'e5g7', 'g7h8'],
    say: [{ t: 'Tvůj Papež shořel, ale máš dva čisté Kardinály. Klepni na jednoho z nich a stane se Papežem tam, kde právě stojí. Svíčku tě to nestojí.', at: ['h3', 'e5'] }],
    task: 'Zvol nového Papeže a pak upal černého.',
    hint: 'Jeden z Kardinálů míří na černého Papeže, jen mu v cestě stojí Poutník. Toho si nech na útok a zvol druhého.',
    dead: popeDead,
    done: 'Když padne Papež, volíš ty. Nevybírej toho, kdo se zdá nejlepší, ale toho, kdo nejlépe stojí.',
  },
  // ==================== DEN ČTVRTÝ – POUŤ ====================
  {
    id: 'spasa', day: 4, title: 'Spása', rule: 'dvojkrok kdykoliv; proměna i v Kardinála; proměna maže hříchy',
    w: 'Pd6 Ne8* Pg6', b: 'Pg7 Kd8', foe: 'still', moves: 3, won: noFlock, atLeast: flock, need: ['promote', 'absolve'],
    trap: ['e8f6'], line: ['d6d7', 'd7d8b', 'e8g7'],
    say: [
      { t: 'Poutník jde vpřed o jedno pole, nebo kdykoliv rovnou o dvě. Zabíjí šikmo vpřed. Na poslední řadě ho čeká Spása: změní se v Inkvizitora, Kardinála nebo Misionáře a je čistý.', at: ['d6'] },
      { t: 'Na d8 stojí černý Papež. Jiný tah než Papežem ale černý nemá.', at: ['d8', 'g7'] },
    ],
    task: 'Zabij Poutníka na g7.',
    hint: 'Misionář na g7 dosáhne, jen se kaje. Koho potřebuje vedle sebe? Dojdi k Papeži a počkej, až ti uvolní pole.',
    done: 'Nejmocnější volba nemusí být ta nejlepší. Vybírej toho, koho zrovna potřebuješ.',
  },
  {
    id: 'svedeni', day: 4, title: 'Svedení', rule: 'Svedení hned po dvojkroku, bez Pokání, smí i kající se Poutník',
    w: 'Pe5* Pc5', b: 'Pd7 Pb7', intro: 'd7d5', foe: 'still', moves: 2, won: noBlack, atLeast: blacks, need: ['ep', 'penance'],
    trap: ['c5d6'], line: ['e5d6', 'c5b6'],
    say: [
      { t: 'Černý Poutník skočí z d7 rovnou na d5 a přeskočí pole d6, na které dosáhneš. Hned potom, a jen tehdy, ho můžeš svést z cesty.', at: ['d5'] },
      { t: 'Svádět umí jen Poutník: postaví se na přeskočené pole a černý zmizí. Není to krev, a tak to smí i kající se.' },
    ],
    task: 'Zbav se obou černých Poutníků.',
    hint: 'Na d6 dosáhnou oba tví Poutníci. Kterého z nich budeš potřebovat čistého, až černý na b7 vyrazí?',
    dead: (s, L) => {
      if (missed(L)) return missed(L);
      return has(s, 'c5', 'w') ? null : 'Svádět měl ten kající se. Čistý Poutník z c5 by teď zabil Poutníka, který sestoupil na b6.';
    },
    done: 'Svedení trvá jediný okamžik, hned po dvojkroku. Krev při něm neteče, a tak ho smí i kající se Poutník.',
  },
  {
    id: 'svudci', day: 4, title: 'Svůdci', rule: 'kolem soupeřových Poutníků po jednom poli; i kající se Poutník svádí',
    w: 'Pe4*', b: 'Pd6* Pf7*', foe: 'guard', moves: 3, won: (s, ev) => ev.some((e) => e.type === 'promote' && s.board[e.sq].c === 'w'), need: ['promote'],
    trap: ['e4e6'], line: ['e4e5', 'e5e6', 'e6e8q'],
    say: [{ t: 'Kají se tu všichni tři, a tak nikdo nezabije. Když ale dvojkrokem přeskočíš pole, na které černí dosáhnou, svedou tě z cesty.', at: ['d6', 'f7'] }],
    task: 'Doveď Poutníka na poslední řadu.',
    hint: 'Kolem svůdců jdi po jednom poli. Rozběhni se, až budou za tebou.',
    dead: (s) => (alive(s, 'P') ? null : 'Dvojkrok minul pole, na které svůdce dosáhl. Poutník je pryč.'),
    done: 'Dvojkrok je rychlý, ale kolem soupeřova Poutníka nebezpečný. Po jednom poli tě nikdo nesvede.',
  },
  {
    id: 'zazrak', day: 4, title: 'Zázrak na cestě', rule: 'Svedení + Spása v Kardinála + zpověď při braní; i kající se Kardinál zpovídá',
    w: 'Pf4* Pd4 Pg4', b: 'Pe6 Pd5 Ka1', intro: 'e6e4', foe: 'still', moves: 4, won: (s) => noFlock(s) && !some(s, (p) => p.c === 'w' && p.t === 'P' && p.pen), atLeast: flock, need: ['ep', 'promote', 'absolve', 'penance'],
    trap: ['g4g6'], line: ['f4e5', 'g4g6', 'g6g8b', 'g8d5'],
    say: [{ t: 'Černý Poutník na e4 právě přeskočil pole e5. A ještě jedno: Kardinál zpovídá, i když se sám kaje.', at: ['e4'] }],
    task: 'Zbav se obou černých Poutníků a svému kajícímu se Poutníkovi zajisti zpověď.',
    hint: 'Svedení nepočká. Potom se ptej, kdo vyzpovídá hříšníka na e5 a odkud ten někdo přijde.',
    dead: (s, L) => {
      if (missed(L)) return missed(L);
      if (some(s, (p) => p.c === 'w' && p.t === 'Q' && p.pen)) return 'Inkvizitor Poutníka zajal a s červeným žetonem už nikoho nevezme. Proč, to uvidíš pátý den.';
      const e = has(s, 'e5', 'w', 'P') && at(s, 'e5').pen, up = some(s, (p) => p.c === 'w' && 'QN'.includes(p.t));
      return e && up && !alive(s, 'B') ? { t: 'Poutníka na e5 teď nemá kdo vyzpovídat. Umí to jen Kardinál a Papež.', at: ['e5'] } : null;
    },
    stuck: (s) => (has(s, 'e5', 'w', 'P') && !at(s, 'e5').pen ? 'Svádět měl ten kající se. Poutník z d4 stál tomu na d5 v cestě a teď ho pustil.' : null),
    done: 'Svedení, dvojkrok, Spása i zpověď v jediném tažení. Prostý Poutník umí víc, než se zdá.',
  },
  // ==================== DEN PÁTÝ – INKVIZICE ====================
  {
    id: 'zajatec', day: 5, title: 'Zajatec', rule: 'Inkvizitor mimo oheň zajímá; zajatec u Hranice zvedne Žár; v ohni nic nezíská',
    w: 'Qg4 Rd5', b: 'Pe4 Pf5', foe: 'still', moves: 2, won: heat2, need: ['inquisition', 'inqDone', 'heat'],
    trap: ['g4e4'], line: ['g4f5', 'f5e5'],
    say: [
      { t: 'Inkvizitor se nikdy nekaje. V ohni upaluje jako ostatní. Mimo oheň ale oběť zajme a dostane červený žeton.', at: ['g4'] },
      { t: 'S žetonem nesmí nikoho vzít. Až bude po tvém tahu stát hned vedle tvé Hranice, zajatec shoří a oheň zesílí: Žár 2 pálí i skáče o dvě pole.', at: ['d5'] },
    ],
    task: 'Rozpal svou Hranici na Žár 2.',
    hint: 'Jeden Poutník stojí v dosahu Hranice, druhý ne. Zajmout jde jen toho druhého.',
    dead: (s, L) => (allEvents(L).some((e) => e.type === 'capture' && e.kind === 'burn') ? 'Poutník na e4 stál v ohni a prostě shořel. Zajatec z něj není.' : null),
    done: 'K Hranici může dojít Inkvizitor, nebo Hranice skočí k němu. Žár 2 je nejvyšší a nikdy neklesne.',
  },
  {
    id: 'korist', day: 5, title: 'Nebezpečná kořist', rule: 'Inkvizitor se žetonem je bezbranný: zajímat tam, odkud dojde k Hranici',
    w: 'Qd5 Rc8', b: 'Nf5 Pd3 Pd6', foe: 'guard', moves: 2, won: heat2, lost: (s) => !alive(s, 'Q'), need: ['inquisition', 'heat'],
    trap: ['d5d3', 'd5d6'], line: ['d5f5', 'f5d7'],
    say: [{ t: 'Inkvizitor se žetonem se neubrání. Kdo ho zabije, zmaří Inkvizici, a ani se za to nekaje.', at: ['d5'] }],
    task: 'Rozpal svou Hranici na Žár 2.',
    hint: 'Tři kořisti. Jednu někdo hlídá, od druhé je k Hranici daleko.',
    dead: (s, L) => {
      const c = allEvents(L).find((e) => e.type === 'capture' && e.piece.t === 'Q' && e.piece.c === 'w');
      return c ? { t: `${E.NAMES[c.by.t]} si pro Inkvizitora došel.${c.piece.pen ? ' Inkvizice je zmařená a Žár nevzroste.' : ''}`, at: [E.sqName(c.sq)] } : null;
    },
    done: 'Zajímej tam, odkud dojdeš k Hranici dřív, než někdo dojde k tobě.',
  },
  {
    id: 'velky-ohen', day: 5, title: 'Velký oheň', rule: 'Žár 2 = dosah 5 × 5 přes překážky; nejdřív rozpálit, pak žnout',
    w: 'Qa3 Rc4', b: 'Ph3 Pd7 Pd6', foe: 'still', moves: 4, won: noBlack, atLeast: blacks, need: ['heat', 'burn'],
    trap: ['a3d6'], line: ['a3h3', 'h3d3', 'd3d4', 'd4d6'],
    say: [{ t: 'Tvoje Hranice má zatím Žár 1. Se Žárem 2 by pálila o dvě pole na každou stranu, i šikmo a přes figurky.', at: ['c4'] }],
    task: 'Zbav se všech tří Poutníků.',
    hint: 'Nejdřív nakrm oheň, a to Poutníkem, který by ti jinak utekl. Na zbylé dva pak velký oheň dosáhne.',
    done: 'Jedna Inkvizice na začátku se vyplatí. Ve velkém ohni Inkvizitor jen upaluje, bez žetonu a bez zastávky.',
  },
  {
    id: 'prepadeni', day: 5, title: 'Přepadení', rule: 'zabít Inkvizitora se žetonem je bez Pokání, i pro Poutníka',
    w: 'Pf3 Ne8 Ph6', b: 'Qe4* Pf7 Pf6', foe: 'still', moves: 3, won: noBlack, atLeast: blacks, need: ['ambush', 'penance'],
    trap: ['e8f6'], line: ['f3e4', 'e4f5', 'e8f6'],
    say: [{ t: 'Černý Inkvizitor vede zajatce, proto má červený žeton. Kdo ho teď zabije, přepadne ho a nekaje se, ani prostý Poutník.', at: ['e4'] }],
    task: 'Zabij Inkvizitora i oba Poutníky.',
    hint: 'Inkvizitor ti uteče, jakmile mu dáš čas. Kdo ho přepadne hned?',
    done: 'Inkvizitor se žetonem je kořist pro každého. Až povedeš zajatce ty, nenech svého Inkvizitora soupeři na dosah.',
  },
  {
    id: 'ktera', day: 5, title: 'Která Hranice?', rule: 'u dvou Hranic si hráč vybere, kterou rozpálí',
    w: 'Qf4* Rf8 Re6 Ng6', b: 'Kh8 Pa5', foe: 'defend', moves: 2, abjuratio: true, won: exstirpatio, last: onPope, need: ['inqDone', 'heat', 'monitum', 'burn'],
    trap: ['f4f7>e6'], line: ['f4f7>f8', 'f7g8'],
    say: [{ t: 'Když Inkvizitor se zajatcem skončí vedle dvou Hranic, klepneš na tu, která se rozpálí.', at: ['f4', 'f8', 'e6'] }],
    task: 'Upal černého Papeže.',
    hint: 'Která Hranice by se Žárem 2 dosáhla až do rohu?',
    dead: popeDead,
    done: 'Jeden zajatec rozpálí jen jednu Hranici. Vyber tu, ze které oheň dosáhne na Papeže i tam, kam by utekl.',
  },
  // ==================== DEN ŠESTÝ – KŘÍŽ ====================
  {
    id: 'deus-vult', day: 6, title: 'Deus vult', rule: 'ztráta posledního Inkvizitora či Kardinála mění Misionáře v Křižáky bez Pokání',
    w: 'Qd8 Be6 Nh6* Nc7* Kg1', b: 'Pg4 Pf6 Ka8', foe: 'guard', moves: 3, crusade: true, crusaded: 'b', abjuratio: true, won: noFlock, atLeast: flock, need: ['crusade'],
    trap: ['d8f6'], line: ['e6g4', 'd8f8', 'h6g4'],
    say: [
      { t: 'Kdo přijde o posledního Inkvizitora nebo o posledního Kardinála, vyhlásí Křížovou výpravu. Platí to pro obě strany.', at: ['d8', 'e6'] },
      { t: 'Jeho Misionáři se navždy změní v Křižáky. Staré hříchy jsou jim odpuštěny a nové už nepřijdou.', at: ['h6', 'c7'] },
    ],
    task: 'Zabij oba Poutníky.',
    hint: 'Misionáři se kají a na zpověď není čas. Co kdyby z nich byli Křižáci? Nabídni černému Kardinála a Inkvizitorem mu pohroz jinde, ať si ho vzít musí.',
    done: 'Ztráta posledního Kardinála není jen ztráta. Někdy je to povel k útoku. Proč je černý Papež spoutaný, to uvidíš hned příště.',
  },
  {
    id: 'zajeti', day: 6, title: 'Zajetí', rule: 'Křižák drží Papeže a Kardinály na dosah skoku; držitel musí přežít',
    w: 'Cc3 Rc5 Kg1', b: 'Kd6 Cd4 Pg5', foe: 'defend', moves: 2, crusaded: 'wb', abjuratio: true, won: exstirpatio, last: onPope, need: ['captive', 'burn'],
    trap: ['c3b5'], line: ['c3e4', 'e4d6'],
    say: [{ t: 'Křižák skáče jako Misionář a drží v Zajetí každého Papeže a Kardinála, na kterého dosáhne. Zajatý zůstane na svém poli, ale nesmí se ani hnout.', at: ['c3'] }],
    task: 'Upal černého Papeže.',
    hint: 'Papež už v ohni stojí, jen by ti utekl. Odkud ho Křižák udrží a sám přežije?',
    dead: (s, L) => (alive(s, 'C') ? popeDead(s, L) : 'Černý Křižák toho tvého zabil a Papež je volný.'),
    done: 'Zajatý Papež je nehybný terč. Zajetí ale trvá, jen dokud Křižák stojí na svém místě a žije.',
  },
  {
    id: 'osvobozeni', day: 6, title: 'Osvobození', rule: 'zajatý zpovědník mlčí; pád Křižáka ho uvolní ještě v témže tahu',
    w: 'Bc7 Cf6 Pc6* Pe4 Kg1', b: 'Cd5 Pe5 Kc5', foe: 'still', moves: 3, crusaded: 'wb', abjuratio: true, won: noFlock, atLeast: flock, need: ['freed', 'absolve'],
    trap: ['e4d5'], line: ['f6d5', 'd5e7', 'c7e5'],
    say: [{ t: 'Držet se dá i tvůj Kardinál. Zajatý nechodí, nezpovídá a nestane se Papežem. Proto se Poutník hned vedle něj pořád kaje.', at: ['c7', 'd5', 'c6'] }],
    task: 'Zabij černého Křižáka i Poutníka.',
    hint: 'Kardinál na c7 by Poutníka dosáhl, jenže je v zajetí. Kdo ho drží a kdo ho osvobodí? A vstoupí-li ti do cesty černý Papež, počkej, až uhne.',
    stuck: (s) => (has(s, 'e4', 'w', 'P') ? null : 'Poutník na e4 stál tomu černému v cestě. Jakmile uhnul, černý mu utekl.'),
    done: 'Zajetí skončí, jakmile Křižák padne nebo odskočí. Osvobozený Kardinál pak zase chodí, bere i zpovídá.',
  },
  {
    id: 'vidlicka', day: 6, title: 'Vidlička', rule: 'zajatý Kardinál není nástupce; kdo drží, nesmí odskočit',
    w: 'Cc5 Rc4 Be5 Kg1', b: 'Kd4 Ba5 Pg6', foe: 'defend', moves: 2, crusaded: 'wb', abjuratio: true, won: exstirpatio, last: onPope, need: ['captive', 'burn'],
    trap: ['e5d4'], line: ['c5b3', 'e5d4'],
    say: [{ t: 'Jeden Křižák může držet Papeže i Kardinála najednou.', at: ['d4', 'a5'] }],
    task: 'Upal černého Papeže tak, aby ho neměl kdo nahradit.',
    hint: 'Zajatý Kardinál na stolec nesmí. Kdo ale drží, ten nemůže zároveň udeřit.',
    dead: (s, L) => (crowned(L) ? { t: 'Kardinál byl volný, a tak hned usedl na stolec.', at: [E.sqName(E.popeSquare(s, 'b'))] } : popeDead(s, L)),
    done: 'Kdo drží nástupce, ten ať stojí. Udeřit musí někdo jiný.',
  },
  {
    id: 'draha-korist', day: 6, trapCrusade: true, title: 'Drahá kořist', rule: 'smrt posledního Inkvizitora vyzbrojí soupeřovy Misionáře',
    w: 'Re3 Cf3 Kg1', b: 'Kd3 Qe5 Nc6* Bg6*', foe: 'defend', moves: 2, crusade: true, crusaded: 'w', abjuratio: true, won: exstirpatio, last: onPope, need: ['captive', 'burn'],
    trap: ['f3e5'], line: ['f3e1', 'e1d3'],
    say: [{ t: 'Na Inkvizitora dosáhneš hned a Papež stojí v ohni. Rozmysli si, co chceš víc.', at: ['e5', 'd3'] }],
    task: 'Upal černého Papeže.',
    hint: 'Když zabiješ posledního Inkvizitora, budou z černých Misionářů Křižáci. Nešlo by Papeže chytit i odjinud?',
    dead: (s, L) => (s.crusade.b && !alive(s, 'C') ? 'Smrtí Inkvizitora se z kajícího se Misionáře stal Křižák. A ten zabil toho tvého.' : popeDead(s, L)),
    done: 'Křížová výprava platí pro obě strany. Než sáhneš po posledním Inkvizitorovi nebo Kardinálovi, spočítej soupeřovy Misionáře.',
  },
  {
    id: 'abjuratio', day: 6, title: 'Abjuratio', rule: 'kdo nemá tah jinou figurkou než Hranicí, prohrává',
    w: 'Cc5 Rf2 Kg1', b: 'Kc1 Pe4 Rc4', foe: 'defend', moves: 2, crusaded: 'wb', abjuratio: true, won: abjuratio, need: ['captive'],
    trap: ['c5e4'], line: ['c5b3', 'f2e2'],
    say: [{ t: 'Vyhrát jde i bez krve: kdo je na tahu a může pohnout jen Hranicí, prohrál.', at: ['c1', 'e4', 'c4'] }],
    task: 'Vezmi černým všechny tahy.',
    hint: 'Papeže přikuje Křižák. A co postavit do cesty Poutníkovi, aby to nešlo strhnout?',
    dead: (s, L) => (L.left > 0 ? 'Černí mají pořád čím táhnout a jediný tah to nezmění.' : 'Svíčky dohořely a černí mají pořád čím táhnout.'),
    done: 'Tomu konci se říká Abjuratio. Hrozí i tobě, a tak si vždycky nech aspoň jednu figurku, která se může pohnout.',
  },
  // ==================== DEN SEDMÝ – ODPOČINEK ====================
  {
    id: 'dvoji-stit', day: 7, title: 'Dvojí štít', rule: 'zkouška: štít mimo oheň, čistý, proti dvěma čarám',
    w: 'Kg4 Be5 Bf2*', b: 'Qb4 Rf3 Bc5 Kg8', foe: 'guard', moves: 1, crusaded: 'w', abjuratio: true, when: 'reply', need: [], won: safeTurn, lost: whiteFell,
    trap: ['e5f4', 'f2d4', 'g4h4'], line: ['e5d4'],
    say: [{ t: 'Šest dní ti svítím na cestu. Sedmý den odpočívám. Všechno, co potřebuješ, už víš.' }],
    task: 'Táhni tak, aby černí nemohli nikoho zabít.',
    hint: 'Černí míří na dva tvé najednou. Jejich dráhy se někde protínají.',
    dead: fellDead,
    done: 'Jedno pole, dva zachránění. Kdo vidí dráhy, nemusí utíkat.',
  },
  {
    id: 'hon', day: 7, title: 'Hon na Papeže', rule: 'zkouška: Inkvizice a Žár proti nejlepší obraně',
    w: 'Qf2 Rb5 Bd7 Kg1', b: 'Ka8 Pf7 Pa7', foe: 'defend', moves: 3, crusaded: 'b', abjuratio: true, won: exstirpatio, last: onPope, need: ['inquisition', 'heat', 'burn'],
    trap: ['f2f7', 'b5b6'], line: ['f2a7', 'b5a6', 'd7c8'],
    say: [{ t: 'Papež se schoval do rohu, kam oheň nedosáhne. A po každém tvém tahu smí uhnout.', at: ['a8'] }],
    task: 'Upal černého Papeže.',
    hint: 'Žár 1 na něj nestačí. Papeže se přitom bát nemusíš: bez své Hranice nikoho nezabije.',
    dead: popeDead,
    done: 'I Papež smí jen upalovat. Mimo dosah své Hranice je bezbranný, a tak mohl Inkvizitor stát hned vedle něj.',
  },
  {
    id: 'ocista', day: 7, title: 'Oheň a zpověď', rule: 'zkouška: upálení, Pokání a zpověď u Papeže',
    w: 'Kg2 Re5 Bc8 Pa5 Ph2', b: 'Pa6 Pe6 Ph3 Kg7', foe: 'still', moves: 4, crusaded: 'wb', abjuratio: true, won: noFlock, atLeast: flock, need: ['burn', 'penance', 'absolve'],
    trap: ['c8a6'], line: ['c8e6', 'e6h3', 'h3c8', 'c8a6'],
    say: [{ t: 'Tři černí Poutníci a na všechny jediný Kardinál. Kdo zabíjí, ať ví, kde mu odpustí.', at: ['c8'] }],
    task: 'Zabij všechny tři Poutníky.',
    hint: 'Jeden Poutník shoří bez viny, vedle druhého stojí tvůj Papež. Kterého si necháš na konec, až na Pokání nebude záležet?',
    done: 'Oheň hříchu předejde, Papež ho odpustí. Kdo má obojí po ruce, zabíjí bez konce.',
  },
  {
    id: 'zen-inkvizitora', day: 7, title: 'Žeň Inkvizitora', rule: 'zkouška: Inkvizice, Žár 2 a upalování na dálku',
    w: 'Qe7 Rd8 Pa5* Pb6 Pd6 Kg1', b: 'Pb7 Pd7 Pg7 Kh7', foe: 'still', moves: 4, crusaded: 'wb', abjuratio: true, won: noFlock, atLeast: flock, need: ['inquisition', 'heat', 'burn'],
    trap: ['e7d7'], line: ['e7g7', 'g7e7', 'e7d7', 'd7b7'],
    say: [{ t: 'Inkvizitor, Hranice a tři bílí Poutníci. Dva z černých Poutníků nemají kudy ven, ten na g7 ano. Na všechny tři máš čtyři svíčky.', at: ['e7', 'd8', 'g7'] }],
    task: 'Zbav se všech tří Poutníků.',
    hint: 'Začni tím Poutníkem, kterého Inkvizitor zajme hned. Velký oheň pak dosáhne i na ostatní.',
    done: 'Zajatec, který shoří, rozdmýchá oheň. A velkému ohni nestojí v cestě nikdo a nic.',
  },
  {
    id: 'lecka', day: 7, title: 'Léčka', rule: 'zkouška: předem postavený Misionář + ztráta Inkvizitora = Křižák, který drží nástupce; poprava na hranici',
    w: 'Kf7 Bg6 Qh6* Nc8 Rd6 Rf6 Pf5 Pg5', b: 'Kh8 Bg8 Pg7 Ph7', foe: 'guard', moves: 3, crusade: true, crusaded: 'b', abjuratio: true, won: exstirpatio, last: onPope, need: ['crusade', 'captive', 'execute'],
    trap: ['g6h7', 'c8b6'], line: ['c8e7', 'g5h6', 'f7g7'],
    say: [{ t: 'Nástupce stojí hned vedle Papeže a oba jsou zazdění ve vlastním rohu. K hříchu ho nesvedeš, musíš ho zneškodnit jinak.', at: ['g8'] }],
    task: 'Zabij černého Papeže tak, aby ho neměl kdo nahradit.',
    hint: 'Černý má jediný tah a ten ti vezme Inkvizitora. Kde má tvůj Misionář stát ve chvíli, kdy vypukne Křížová výprava?',
    dead: heirDead,
    done: 'Nejdřív postavit Misionáře, potom ztratit Inkvizitora, nakonec udeřit. Dobře připravená ztráta je nejlepší útok.',
  },
  {
    id: 'posledni-soud', day: 7, title: 'Poslední soud', rule: 'zkouška: Inkvizice, oběť, Křížová výprava, Zajetí, poprava, Exstirpatio',
    w: 'Kf7 Bg6 Qd2 Ne7 Rf6 Pf5', b: 'Kh8 Bg8 Pg7 Ph7 Ch6', foe: 'guard', moves: 3, crusade: true, crusaded: 'b', abjuratio: true, won: exstirpatio, last: onPope, need: ['inquisition', 'crusade', 'captive', 'execute'],
    trap: ['g6h7', 'g6h5'], line: ['d2h6', 'g6h5', 'f7g7'],
    say: [{ t: 'Poslední úloha. Je v ní skoro všechno, co jsme spolu prošli.' }],
    task: 'Zabij černého Papeže tak, aby ho neměl kdo nahradit.',
    hint: 'Inkvizitor tu má dvojí poslání. Jedno splní živý, druhé mrtvý.',
    dead: heirDead,
    done: 'Krev, oheň, zajatec, oběť, kříž i stolec. Víc se od nikoho nežádá. Teď tě čeká celá hra: Hranice v rozích, Papež uprostřed, začínají bílí. Rošáda tu není, zbytek najdeš nahoře v Pravidlech.',
  },
];

// ---------- společné texty ----------
// Jak která figurka chodí (ukáže se po jejím výběru)
export const MOVES = {
  P: 'Poutník jde vpřed o jedno nebo dvě pole a zabíjí šikmo vpřed.',
  N: 'Misionář skáče do L: dvě pole rovně a jedno stranou. Přeskočí kohokoliv.',
  C: 'Křižák skáče jako Misionář, ale Pokání nezná.',
  B: 'Kardinál chodí šikmo, jak daleko chce. Nikoho nepřeskočí.',
  R: 'Hranice skočí na kterékoli volné pole ve svém dosahu. Sama nezabíjí a nikdo ji nestrhne.',
  Q: 'Inkvizitor chodí rovně i šikmo, jak daleko chce. Nikoho nepřeskočí.',
  K: 'Papež chodí o jedno pole na kteroukoli stranu.',
};

// Zvyky soupeře
export const FOE = 'Po každém tvém tahu táhne černý, jak by táhl ve skutečné partii.';

// Jak se černý chová v dané úloze
export function habitOf(lv) {
  if (lv.habit) return lv.habit;
  return (lv.b || '').trim() ? FOE : ''; // bez černých figurek není kdo by táhl
}

// Proč zrovna tohle braní nejde (null = figurka tam prostě nedosáhne). `day` = co už bylo vysvětleno.
export function whyText(state, from, to, day = 7) {
  const why = whyNot(state, from, to);
  if (!why) return null;
  const p = state.board[from], v = state.board[to];
  const say = {
    penitent: day < 2 ? `Dokud se ${E.NAMES[p.t]} kaje, nesmí zabíjet.` : `Dokud se ${E.NAMES[p.t]} kaje, nesmí zabíjet ani upalovat.`,
    token: 'Inkvizitor vede zajatce. Dokud s ním nedojde k Hranici, nesmí nikoho vzít.',
    captive: `${E.NAMES[p.t]} je v Zajetí Křižáka. Nesmí se ani hnout.`,
    rook: 'Hranici nikdo nestrhne.',
    pawn: v.t === 'K' ? 'Poutník na Papeže nikdy nesmí.' : 'Na Kardinála bez viny Poutník nesmí.',
    fire: v.t === 'K' ? 'Papeže zabije jen oheň. Musí stát v dosahu tvé Hranice.' : 'Kardinála bez viny zabije jen oheň. Musí stát v dosahu tvé Hranice.',
    popefire: day < 2 ? 'Papež si ruce krví nešpiní.' : 'Papež smí jen upalovat. Oběť musí stát v dosahu tvé Hranice.',
    blocked: `${E.NAMES[p.t]} nikoho nepřeskočí a v cestě někdo stojí.`,
    straight: 'Poutník zabíjí jen šikmo vpřed.',
  };
  const list = why.includes('rook') ? ['rook'] : why;
  return list.map((k) => say[k]).join(' ');
}

const ACC = { Q: 'Inkvizitora', B: 'Kardinála', N: 'Misionáře', C: 'Křižáka', P: 'Poutníka', K: 'Papeže' };
// Spása se učí až čtvrtý den: do té doby je potřeba říct, kde se vzal černý Inkvizitor
function risen(L) {
  const e = L.lv.day < 4 && allEvents(L).filter((x) => x.type === 'promote').pop();
  const i = e ? L.state.board.findIndex((p) => p && p.c === 'b' && p.id === e.id) : -1;
  if (i < 0) return null;
  return { sq: i, t: `Poutník, který dojde na poslední řadu, se promění. Na černého ${ACC[L.state.board[i].t]} na ${E.sqName(i)} už svíčky nezbydou.`, at: [E.sqName(i)] };
}
// Proč je konec: nejdřív vlastní slova úlohy (dead), pak obecný důvod spočítaný z pozice, nakonec slova pro případ, že se nic nenašlo (stuck) → { t, at }
export function deadText(L) {
  const own = typeof L.lv.dead === 'function' ? L.lv.dead(L.state, L) : L.lv.dead;
  if (own) return typeof own === 'string' ? { t: own } : own;
  if (L.left <= 0) return { t: 'Svíčky dohořely a úkol není splněný.' };
  const s = L.state, d = diagnose(L), p = d && d.sq != null ? s.board[d.sq] : null, up = risen(L);
  if (up && (!d || (d.why === 'target' && d.sq === up.sq))) return up;
  if (p) {
    const sq = E.sqName(d.sq), who = `${E.NAMES[p.t]} na ${sq}`;
    const ears = s.board.some((q, i) => q && i !== d.sq && q.c === p.c && (E.CONFESSORS[p.t] || []).includes(q.t));
    if (d.why === 'token') return { t: `${who} má pořád žeton a nesmí nikoho vzít. Bez žetonu by to ještě šlo.`, at: [sq] };
    if (d.why === 'target') return { t: `Zbytek ještě stihneš, ale na černého ${ACC[p.t]} na ${sq} už svíčky nezbydou.`, at: [sq] };
    return { t: ears ? `${who} se kaje a ke zpovědi se včas nedostane. Kdyby byl čistý, ještě by to šlo.` : `${who} se kaje a zabít nesmí. Kdyby byl čistý, ještě by to šlo.`, at: [sq] };
  }
  if (d && d.why === 'many') return { t: 'Černých zbývá víc než svíček.' };
  if (d && d.why === 'nobody') return { t: 'Nezbyl nikdo čistý, kdo by ještě směl zabíjet.' };
  if (d && d.why === 'time') return { t: `Tudy to vede taky, ale o ${d.n === 1 ? 'jeden tah' : 'dva tahy'} delší cestou. Tolik svíček nezbývá.` };
  const last = typeof L.lv.stuck === 'function' ? L.lv.stuck(s, L) : L.lv.stuck;
  return { t: last || 'Odtud už cíl včas splnit nejde.' };
}

export const PRAISE = 'A viděl, že je to dobré.';
