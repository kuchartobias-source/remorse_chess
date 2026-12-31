// Úvod v bazilice: na předměty se kliká, kamera k nim doletí. Samotné akce (založit partii, hledat soupeře…) dělá stejný kód jako
// v původním vzhledu: tenhle soubor jen mačká jeho schovaná tlačítka a ukazuje, co se děje.
import { FY, ROPE_AT, flag, veil } from './nave.js?v=81';
import { ease, SIDES } from './stage.js?v=81';
import { makeDoors } from './doors.js?v=81';
import { chain, trans, rot, scale, mul, split, between, perspective, lookAt, project, norm } from './mat.js?v=81';

const T = trans, PI = Math.PI, BACK = 'RNBQKBNR', LV = ['', 'Anděl', 'Archanděl', 'Cherubín', 'Serafín'], AKU = ['', 'Anděla', 'Archanděla', 'Cherubína', 'Serafína'], DNES = ['první', 'druhý', 'třetí', 'čtvrtý', 'pátý', 'šestý', 'sedmý'];
// Jak se předmět jmenuje a co dělá: cedulka při najetí myší a tlačítka pro klávesnici a čtečku
const NAMES = { stolec: ['Svatý stolec', 'partie proti andělům'], mistni: ['Šachovnice', 'dva hráči u jedné desky'], pokracovat: ['Přesýpací hodiny', 'pokračovat v rozehrané partii'], oltar: ['Noviciát', 'naučit se hrát'], skriptorium: ['Skriptorium', 'pozvat přítele, Kronika a Kodex'], pritel: ['Psací stůl', 'pozvat přítele na dálku'], kronika: ['Kronika', 'partie a zásluhy'], kodex: ['Ambon', 'Kodex s pravidly'], zvon: ['Zvon', 'náhodný soupeř'], varhany: ['Varhany', 'hudba'], kolo: ['Kolo se zvonky', 'zvuky'], nahrobek: ['Náhrobek', 'kdo hru stvořil'], dvere0: ['Levé dveře', ''], dvere1: ['Pravé dveře', ''] };
// Ve které místnosti které místo leží (0 = loď, -1 = stůl se šachovnicí) a kam se z něj jde zpátky
const ROOM = { oltar: 1, nahrobek: 1, skriptorium: 2, pritel: 2, kronika: 2, kodex: 2 }, UP = { nahrobek: 'oltar', pritel: 'skriptorium', kronika: 'skriptorium', kodex: 'skriptorium' };
const HAND = '<svg viewBox="0 0 64 30" aria-hidden="true"><path d="M62 5H43C36 3 29 4 24 8L5 10.500C2 11 2 15 5 15H22C20 17 21 19 23 19.500C21.500 21.500 23 23.500 25 23.500C24.500 25.500 26 27 28 27H40C44 27 47 26 50 25H62Z" fill="#f0dfc0" stroke="#3a2210" stroke-width="1.600" stroke-linejoin="round"/><path d="M23 19.500H33M25 23.500H34" stroke="#3a2210" stroke-width="1.200" fill="none"/><path d="M50 3V27H63V3Z" fill="#8c1a22" stroke="#3a2210" stroke-width="1.600"/><path d="M53 3V27" stroke="#e3bb5c" stroke-width="1.500"/></svg>'; // ruka, která ukazuje zpátky
const CAPTIONS = false; // má se u kurzoru myši ukazovat cedulka s názvem věci? Při ovládání klávesnicí se ukazuje vždycky

export function makeLobby(L, api) {
  const { stage } = L, { $, store, KEY, sfx, music, isMuted, calmMotion, unlock, warmNet, quest, curtain, signs, awardMerit } = api, reduced = stage.reduced;
  let place = null, busy = false, over = null, off = false, color = 'w', level = 2, wax = 'w', LEVELS = null, DAYS = null, cur = null, ringing = 0, doors = null, Q = null;
  const saved = store.get(KEY + 'stolec') || {}; if (/^[wbr]$/.test(saved.c)) color = saved.c; if (LV[saved.l] && saved.l) level = saved.l; let chosen = /^[wbr]$/.test(saved.c);
  const lessons = () => ((store.get(KEY + 'kampan') || {}).done || []).length, fresh = () => !archive.length && !lessons(); // ještě nic nehrál ani se neučil
  const archive = store.get(KEY + 'archive') || [], last = archive.find((x) => x && x.res && /^[wb]$/.test(x.res.winner)); // na stolci sedí Papež posledního vítěze
  if (fresh() && !saved.l) level = 1; // na poprvé ten nejlehčí
  const has = (e) => e && !e.hidden, going = () => has($('continue-card')), localGo = () => [...document.querySelectorAll('#continue-list [data-go]')].find((b) => /^mistni/.test(b.dataset.go));

  // ---------- stránka: pruh s textem, cedulka u kurzoru, tlačítka pro klávesnici ----------
  const root = document.createElement('main'); root.id = 'nave'; root.innerHTML = '<h1 class="skryt">Schizma</h1><nav class="veci" aria-label="Předměty v bazilice"></nav><div class="titul" aria-hidden="true"></div><section class="mluvici" role="status" hidden><div></div></section>'; $('lobby').before(root);
  const nav = root.querySelector('nav'), tag = root.querySelector('.titul'), roll = root.querySelector('.mluvici'), text = roll.firstElementChild;
  const say = (html, slow = false) => { roll.classList.toggle('postupne', slow); roll.hidden = !html; if (html && text.innerHTML !== html) text.innerHTML = html; snug(); };
  // Páska je jen tak široká, jak dlouhé jsou řádky, na které se text zalomil
  const snug = () => { text.style.width = ''; if (roll.hidden) return; let a = 1e9, b = -1e9; const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), r = document.createRange(); while (walk.nextNode()) { r.selectNodeContents(walk.currentNode); for (const q of r.getClientRects()) if (q.width) { a = Math.min(a, q.left); b = Math.max(b, q.right); } } if (b > a) text.style.width = Math.ceil(b - a) + 1 + 'px'; };
  document.fonts?.ready.then(() => { if (!off) snug(); });
  const COL = (c, on) => [c === 'w' ? 'Bílý' : 'Černý', on ? (c === 'w' ? 'hraješ za bílé' : 'hraješ za černé') : c === 'w' ? 'hrát za bílé' : 'hrát za černé'], DAT = ['', 'Andělu', 'Archandělu', 'Cherubínu', 'Serafínu'];
  const label = (g) => {
    if (!g) return null; const i = +g.slice(-1), here = (k) => place === k && g === k;
    if (/^den/.test(g)) return [`Den ${DNES[i]}`, DAYS ? DAYS[i].name : '']; if (/^andel/.test(g)) return [LV[i], place !== 'stolec' ? 'zahrát si proti ' + DAT[i] : i === level ? 'tvůj soupeř' : 'zvolit za soupeře'];
    if (/^papez/.test(g)) { const [a, b] = COL(g[5], place === 'stolec' && color === g[5]); return [a + ' Papež', b]; } if (g === 'voskR') return ['Dvojbarevný vosk', 'barvu určí los']; if (/^vosk/.test(g)) { const c = g[4].toLowerCase(), [a, b] = COL(c, wax === c); return [a + ' vosk', b]; } if (/^kostka/.test(g)) return ['Kostka', 'o barvu rozhodne los'];
    if (g === 'pecetidlo') return ['Pečetidlo', 'zapečetit list a založit partii']; if (/^svice/.test(g)) return ['Svíce', '']; if (/^prapor/.test(g)) return [i ? 'Černý prapor' : 'Bílý prapor', ''];
    if (here('stolec')) return ['Svatý stolec', 'usednout a začít partii']; if (here('oltar')) return ['Oltář sedmi dní', 'pokračovat ve výuce']; if (here('mistni')) return ['Šachovnice', 'začít novou partii']; if (here('zvon')) return ['Zvon', has($('seek')) ? 'zrušit hledání' : 'zatáhnout za provaz'];
    if (g === 'varhany') return ['Varhany', music.isOn() ? 'umlčet hudbu' : 'pustit hudbu']; if (g === 'kolo') return ['Kolo se zvonky', isMuted() ? 'zapnout zvuky' : 'umlčet zvuky']; return NAMES[g] || null;
  };
  // Cedulka: u předmětu, na který se došlo klávesnicí; u kurzoru jen s CAPTIONS
  let shown = '', tw = 0, th = 0;
  const tagAt = (g, p = null) => {
    const n = p && !CAPTIONS ? null : label(g); tag.classList.toggle('on', !!n); if (!n) return; const html = `<b>${n[0]}</b>${n[1] ? `<span>${n[1]}</span>` : ''}`; if (html !== shown) { tag.innerHTML = shown = html; tw = tag.offsetWidth; th = tag.offsetHeight; }
    let x, y; if (p) { x = p.x - tw / 2; y = p.y + 26; if (y + th > stage.h - 8) y = p.y - th - 14; } else { const b = stage.box(place ? g : UP[g] || g); x = (b.l + b.r - tw) / 2; y = b.b + 6 + th < stage.h - 10 ? b.b + 6 : Math.max(10, b.t - th - 6); }
    tag.style.transform = `translate(${Math.round(Math.max(8, Math.min(stage.w - tw - 8, x)))}px, ${Math.round(y)}px)`;
  };

  // ---------- světlo v lodi ----------
  // Nejlíp je vidět to, čím má nový hráč začít: stolec a průchod do noviciátu. Ostatní je v přítmí, a na co hráč ukáže, to se rozsvítí. Nic není schované ani zamčené.
  // zdi, nad římsou, podlaha, stůl, slunce, noviciát, skriptorium, plameny na desce | stolec, průchod do noviciátu, do skriptoria, prapor Schizma, andělé vlevo, andělé vpravo
  const DUSK = {
    lod: [0.4, 0.26, 0.46, 0.56, 0.24, 0.7, 0.72, 0.34, 1.2, 0.95, 0.85, 0.72, 0.44, 0.44],
    vitej: [0.34, 0.2, 0.38, 0.32, 0.15, 0.4, 0.4, 0.2, 1.2, 0.36, 0.42, 0.9, 0.36, 0.36], // úplně poprvé: nejdřív svítí jen stolec
    stolec: [0.5, 0.26, 0.5, 0.5, 0.3, 0.85, 0.7, 0.4, 1.25, 0.5, 0.5, 0.9, 1, 1],
    mistni: [0.4, 0.2, 0.46, 1, 0.6, 0.85, 0.7, 0.8, 1.1, 0.9, 0.8, 0.9, 0.42, 0.42],
    zvon: [1, 1, 0.5, 0.4, 1, 0.85, 0.7, 0.3, 1.1, 0.9, 0.8, 0.95, 0.42, 0.42],
    dvere: [0.9, 0.3, 0.7, 0.4, 0.4, 0.85, 0.7, 0.3, 1.1, 0.9, 0.85, 0.9, 0.42, 0.42],
  };
  const spots3 = () => { const p = stage.plan, [o, s] = p.arches, S = p.schizma, half = (k) => { const A = p.angels.filter((M) => Math.sign(M[12]) === k), m = (r) => A.reduce((a, M) => a + M[r], 0) / A.length; return [m(12), m(13) + 4, 8.5]; }; return [[p.throne[12], 3.4, 12.5], [o[0], 1.6, 8.8], [s[0], 1.6, 8.8], [S[0], S[1] + 1, 8.5], half(-1), half(1)]; };
  let dawn = false; // první příchod: noviciát se rozsvítí až chvíli po stolci
  const lamps = (ms = 0) => {
    const r = ROOM[place] || 0, v = [...DUSK[!place ? (dawn ? 'vitej' : 'lod') : /^dvere/.test(place) ? 'dvere' : DUSK[place] ? place : 'lod']], up = (i, x) => { v[i] = Math.max(v[i], x); }; if (r > 0) v[4 + r] = place === 'oltar' && cur !== null ? 0.66 : 1; // v noviciátu svítí hlavně deska dne, který je na řadě
    if (!place) { if (over === 'stolec') up(8, 1.45); else if (over === 'oltar') { up(9, 1.4); up(5, 1.05); } else if (over === 'skriptorium') { up(10, 1.4); up(6, 1); } else if (over === 'mistni') { up(3, 0.9); up(7, 0.8); } }
    stage.gloom(v, reduced ? 0 : ms, spots3());
  };

  // ---------- kamera ----------
  const inRoom = (r, v) => ({ ...v, eye: stage.out(r, v.eye), at: stage.out(r, v.at) }), wide = () => { const A = stage.w / stage.h; return 2 * Math.atan(stage.plan.N ? Math.max(0.6, 0.34 / A) : Math.max(0.4855, 0.92 / A)); };
  const home = () => {
    const p = P(), e = p.eye, lean = p.N ? 0.15 : 0.235, V = { eye: e, at: [e[0], e[1] - Math.tan(lean) * 20, e[2] - 20], fov: wide() }; if (!p.N) return V;
    // na telefonu se výška řídí tím, co má být vidět: nahoře dveře a zvonky na kruchtě, dole šachovnice nad páskou s textem
    const c = Math.cos(lean), s = Math.sin(lean), rise = ([, y, z]) => ((y - e[1]) * c + (e[2] - z) * s) / ((e[2] - z) * c - (y - e[1]) * s), top = rise([0, p.gates[3].y1 + 0.7, p.zw]), low = rise(stage.back(0, [0, 0, 5.5])), Y = 1 - 20 / stage.h, B = -1 + 2 * Math.min(96, stage.h * 0.16) / stage.h;
    const f = Math.max((top - low) / (Y - B), 0.34 / (stage.w / stage.h)); return { ...V, fov: 2 * Math.atan(f), sy: (Y + B) / 2 - (top + low) / 2 / f };
  };
  // Úplně první pohled: jen stolec a jméno hry. Za chvíli kamera odcouvá a ukáže celou loď.
  const close = () => ({ ...home(), eye: [0, 6.2, 9.5], at: [0, 3.6, -11] });
  // Pohled ze směru dir, ve kterém se všechny body vejdou do volného místa na obrazovce (okraje v pixelech)
  const frame = (pts, dir, { fov = 0.6, l = 30, r = 30, t = 30, b = 130 } = {}) => {
    const A = stage.w / stage.h, n = norm(dir), lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]))), c = lo.map((v, i) => (v + hi[i]) / 2), fw = 2 * (1 - (l + r) / stage.w), fh = 2 * (1 - (t + b) / stage.h);
    const ext = (d) => { const vp = mul(perspective(fov, A, 0.5, 200), lookAt(c.map((v, i) => v + n[i] * d), c, [0, 1, 0])), e = [9, -9, 9, -9]; for (const p of pts) { const q = project(vp, p); e[0] = Math.min(e[0], q[0]); e[1] = Math.max(e[1], q[0]); e[2] = Math.min(e[2], q[1]); e[3] = Math.max(e[3], q[1]); } return e; };
    let a = 3, z = 90; for (let i = 0; i < 26; i++) { const m = (a + z) / 2, e = ext(m); if (e[1] - e[0] > fw || e[3] - e[2] > fh) a = m; else z = m; }
    const e = ext(z); return { eye: c.map((v, i) => v + n[i] * z), at: c, fov, sx: -1 + 2 * l / stage.w + fw / 2 - (e[0] + e[1]) / 2, sy: 1 - 2 * t / stage.h - fh / 2 - (e[2] + e[3]) / 2 };
  };
  const pt = (M, x, y, z) => [0, 1, 2].map((r) => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]), box = (M, a, b) => { const o = []; for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) o.push(pt(M, x, y, z)); return o; }, front = (M, lean = 0, turn = 0) => [M[8] + turn * M[0], lean, M[10] + turn * M[2]];
  const P = () => stage.plan;
  // Kamera pro každé místo, v souřadnicích místnosti, kde leží (šachovnice má svoje)
  const CAM = {
    stolec: () => frame([...P().angels.flatMap((M) => box(M, [-1.5, 0.2, 1], [1.5, 8.4, 1])), ...box(P().throne, [-3, 0, 0], [3, 11.9, 0]), ...P().popes.map(([x, , z]) => stage.back(0, [x * 1.08, 0, z + 2.9]))], [0, P().N ? 0.12 : 0.2, 1], { fov: P().N ? 1.05 : 0.72, b: P().N ? 170 : 96, t: 14, l: 10, r: 10 }),
    mistni: () => frame([...box(T(0, 0, 0), [-5.1, 0, -5], [7, 1.6, 5])], [0, 1.1, 1], { fov: 0.5 }),
    pritel: () => frame(box(P().desk, [-3.1, 4.4, -1.6], [3.1, 5.2, 1.7]), front(P().desk, 1.15), { fov: 0.5 }),
    zvon: () => { const M = P().bell, y = P().rope; return frame(box(M, [-2.4, -y - 0.2, 2.5], [2.8, 1.1, 2.5]), [0.16, -0.3, 1], { fov: 0.8, t: 12, b: 96 }); }, // zdola od provazu vzhůru
    skriptorium: () => { const p = P(); return frame([...box(p.desk, [-3.3, 0, -1.9], [3.3, 6, 1.9]), ...box(p.lectern, [-2.1, 0, -1], [2.1, 6.2, 1]), ...box(p.ambo, [-2.2, 0, -2.2], [2.2, 8.6, 2.2])], [0, p.N ? 0.24 : 0.3, 1], { fov: wide(), l: 12, r: 12, t: 16 }); },
    oltar: () => { const p = P(), A = [...box(p.altar, [p.N ? -5 : -7.4, 0.4, -0.4], [p.N ? 5 : 7.4, 9.9, -0.4]), ...box(p.tomb, [-2.3, 0, -4.4], [2.3, 0, 4.4])]; let v, f = p.N ? wide() : 0.8; do v = frame(A, [0, p.N ? 0.3 : 0.27, 1], { fov: f, l: 12, r: 12, t: 16, b: p.N ? 130 : Math.min(100, stage.h * 0.2) }); while (v.eye[2] > p.R1.e - 1.5 && (f += 0.05) < 1.5); return v; }, // oko nesmí stát za prahem, cesta obloukem by pak couvala
    kodex: () => frame(box(P().ambo, [-2, 2, 2], [2, 8.2, 2]), front(P().ambo, 0.12), { fov: 0.6, b: 30 }),
    kronika: () => frame(box(P().lectern, [-1.9, 3.6, 0.6], [1.9, 5.8, -0.6]), front(P().lectern, 0.6), { fov: 0.55, b: 30 }),
    nahrobek: () => frame(box(P().tomb, [-2.1, 0, -4.2], [2.1, 0, 4.2]), front(P().tomb, 1.5), { fov: 0.55, b: Math.min(130, stage.h * 0.27) }),
    dvere0: () => before(0), dvere1: () => before(1),
  };
  const before = (i) => { const p = P(), d = p.doors[i], F = p.gates[3 + i], w = d.r + 0.8; return frame(box(T(d.x, d.y, p.zw), [-w, 0, 0], [w, F.y1 - F.y0 + 1.6, 0]), [0, 0.06, 1], { fov: wide(), l: 12, r: 12, t: 36, b: 56 }); }; // čelem k otvoru
  let flight = 0;
  const view = (to) => inRoom(to === 'mistni' ? -1 : ROOM[to] || 0, to ? CAM[to]() : home()), fly = (to, ms) => stage.pass(ROOM[to] || 0, view(to), ms), DUR = (to) => (reduced ? 0 : (ROOM[to] || 0) !== stage.room ? 1500 : 860); // projít do jiné místnosti trvá déle než popojít

  // ---------- figury na stole a oba Papežové ----------
  const HIGH = [11, 0.95], high = (s) => [11, s === 'w' ? 1.9 : 1.1]; // kdo je na stolci, svítí s ním (světlo stolce je ve stage.veil[11]); figury nevidí svíčky, bílému Papeži se to musí přidat
  let shy = false; // úplně nový hráč: oba Papežové a kostka přijdou na stůl, až když usedá ke stolci a jde o barvu
  const meet = () => { if (!shy) return; shy = false; for (const s of ['w', 'b']) { const p = pope[s], [x, y, z] = P().popes[s === 'w' ? 0 : 1]; p.off = false; p.on = null; p.W = chain(T(x * 2.7, y, z), scale(1.45 * 1.1)); } const k = stage.things.kostka; k.W = mul(T(-9, 1.5, 0), k.T); stage.show('kostka', true); };
  const throneAt = () => mul(P().M0, P().throne), dieSeat = () => chain(throneAt(), T(0, 82.6 / 20.83 + 0.68, 0.45), rot(0.45, 0, 1, 0), scale(2.1)), first = () => (chosen ? color : last ? last.res.winner : '');
  const seat = () => chain(throneAt(), T(0, 82.6 / 20.83, 0.1), scale(1.55 * 1.1)), aside = (s) => chain(T(...P().popes[s === 'w' ? 0 : 1]), scale(1.45 * 1.1)), pope = {};
  const pieces = () => { stage.pieces.clear(); stage.fires.clear(); stage.marks(new Uint8Array(256)); for (let f = 0; f < 8; f++) for (const s of ['w', 'b']) { const y = s === 'w' ? 0 : 7, put = (t, r) => { const p = { type: t, side: s, sq: r * 8 + f, x: f - 3.5, z: 3.5 - r, y: 0 }; stage.pieces.set(`u${s}${r}${f}`, p); if (t === 'R') stage.fires.set(`u${s}${f}`, { p: [p.x, 0.52, p.z], s: 0.62, a: 0.9, h: 1, seed: f * 1.7 + (s === 'w' ? 0 : 4) }); }; put(BACK[f], y); put('P', s === 'w' ? 1 : 6); }
    for (const s of ['w', 'b']) { pope[s] = { type: 'K', side: s, sq: -1, x: 0, z: 0, name: 'papez' + s, W: s === first() ? seat() : aside(s), off: shy, own: s === first() ? high(s) : 0 }; pope[s].on = s === first(); stage.pieces.set('papez' + s, pope[s]); } stage.shadowDirty = true; stage.need(); };
  const move = (s, on, ms = 760) => { const p = pope[s]; if (!p || p.on === on) return Promise.resolve(); p.on = on; const my = p.way = (p.way || 0) + 1, A = split(p.W), B = split(on ? seat() : aside(s)); return stage.tween(reduced ? 1 : ms, (k) => { if (p.way === my) { p.W = between(A, B, k, 3.6); p.own = [11, high(s)[1] * (on ? k : 1 - k)]; stage.shadowDirty = true; } }).then(() => { if (p.way === my) { p.W = on ? seat() : aside(s); p.own = on ? high(s) : 0; } stage.shadowDirty = true; stage.need(); }); };
  const throwDie = (k, to) => { const i = stage.things[k]; if (!i) return; const A = split(stage.where(k)), B = split(to), my = i.way = (i.way || 0) + 1, up = to[13] > i.T[13] + 1; return stage.tween(reduced ? 1 : 900, (q) => { if (i.way !== my) return; const M = between(A, B, q, 4); i.own = up ? [11, HIGH[1] * q] : [3, 1]; i.W = mul(M, rot((1 - q) * 9, 0.6, 0.3, 0.74)); }).then(() => { if (i.way === my) { i.W = to; stage.need(); } }); };
  // ---------- co je kde slyšet a vidět ----------
  const music3 = (ms = 900) => { const a = stage.doors ?? 1, b = music.isOn() ? 1 : 0; if (a === b) return; stage.tween(ms, (k) => { stage.doors = a + (b - a) * k; stage.roomTurn = (stage.roomTurn || 0) + 1; }).then(() => { stage.doors = b; stage.sunDirty = true; stage.need(); }); };
  const ring3 = () => { if (!reduced) stage.turn('kolo', (q, t) => rot(Math.sin(t * 9) * (1 - t) * 0.5, 0, 0, 1), 1500); };
  // Zvuky: vypnutému kolu se zvonky se přehodí přes hlavu postní rouška, zapnutému ji zase někdo stáhne
  let thrown = 0; const drape = (q, sway) => { stage.up('v_rouska', veil(q, sway)); stage.sunOld.add(0); stage.need(); };
  const bells3 = () => { const on = !isMuted(), my = ++thrown; if (reduced) { stage.show('rouska', !on); return; }
    if (!on) { drape(0); stage.show('rouska', true); stage.tween(1500, (q) => { if (my === thrown) drape(q, true); }, ease.lin).then(() => { if (my === thrown) drape(1); }); }
    else stage.tween(900, (q) => { if (my === thrown) drape(1 - q); }, ease.lin).then(() => { if (my !== thrown) return; stage.show('rouska', false); drape(1); ring3(); }); };
  // Provaz visí z konce páky na hřídeli zvonu, takže se oba hýbou jedním pohybem: zatáhnout za něj znamená rozhoupat zvon
  const swing = (k = 1) => stage.turn('zvon', (q, t) => { const a = Math.sin(t * PI * 5) * (1 - t) ** 1.2 * 0.46 * k, [, , z] = ROPE_AT; stage.things.provaz.move = T(0, -Math.sin(a) * z, (Math.cos(a) - 1) * z); return chain(T(0, 2.12, 0), rot(a, 1, 0, 0), T(0, -2.12, 0)); }, 2300);
  const halo = () => {
    for (let i = 1; i < 5; i++) { const h = stage.things['zar' + i], on = i === level && (place === 'stolec' || !fresh()); /* nový hráč ještě neví, co by měla znamenat */ if (on && h.hide) { stage.show('zar' + i, true); h.lit = 0; stage.tween(420, (k) => { h.lit = k; }); } else if (!on) stage.show('zar' + i, false); }
    const a = stage.night.slice(), b = a.map((v, i) => (place !== 'stolec' ? 0 : i + 1 === level ? -0.16 : 0.62)), my = halo.n = (halo.n || 0) + 1; if (a.some((v, i) => v !== b[i])) stage.tween(420, (k) => { if (my === halo.n) stage.night = a.map((v, i) => v + (b[i] - v) * k); });
  };
  // Hořící srdce drží Serafín, dokud ho hráč nezíská
  const heart = () => { const on = !Q || !Q.has('srdce'); stage.show('srdce', on); if (on) stage.fires.set('srdce', { p: P().heart, fr: 0, s: 0.62 * P().angels[3][5], a: 0.85, h: 1.15, seed: 5, lobby: true, heart: 0 }); else stage.fires.delete('srdce'); stage.need(); };
  const panels = () => { if (!LEVELS) return; const done = new Set((store.get(KEY + 'kampan') || {}).done || []); cur = null; DAYS.forEach((d, i) => { const of = LEVELS.filter((l) => l.day === d.n), left = of.filter((l) => !done.has(l.id)); stage.show(`den${i}1`, !left.length); stage.show(`den${i}0`, !!left.length); if (left.length && cur === null) cur = i; }); DAYS.forEach((d, i) => { const p = stage.things[`den${i}0`]; p.keep = i === cur ? 0.06 : 0; p.own = i === cur ? 1.45 : 0; }); stage.glowing = undefined; stage.glow(null); if (place === 'oltar') lamps(400); }; // den, kterým se má pokračovat, svítí

  // ---------- co se děje na jednotlivých místech ----------
  const press = (id) => $(id).click(), segs = (id, v) => $(id).querySelector(`[data-c="${v}"]`).click(), keep = () => { chosen = true; store.set(KEY + 'stolec', { c: color, l: level }); };
  const throneText = () => say(`Klepni na <b>trůn</b> a začni. Proti tobě hraje <b>${LV[level]}</b>, ${color === 'r' ? 'barvu určí <b>kostka</b>' : `ty hraješ za <b>${color === 'w' ? 'bílé' : 'černé'}</b>`}. <span>Soupeře změníš klepnutím na anděla, vlevo je nejlehčí. Barvu klepnutím na Papeže nebo na kostku.</span>`);
  const court = () => { const s = color; move('w', s === 'w'); move('b', s === 'b'); const M = s === 'r' ? dieSeat() : stage.things.kostka.T; if ((stage.things.kostka.W || stage.things.kostka.T)[13] !== M[13]) throwDie('kostka', M).then?.(() => { if (color !== 'r') stage.things.kostka.W = null; }); halo(); throneText(); };
  const WAX = { voskW: 'w', voskB: 'b', voskR: 'r' }, sealAt = () => chain(P().desk, T(0.45, 4.412, 1.15), rot(0.1, 0, 1, 0), scale(0.92)), print = () => 'otisk' + Object.keys(WAX).find((k) => WAX[k] === wax)[4], bare = () => { for (const k in WAX) stage.show('otisk' + k[4], false); }; // kam na list kápne vosk
  const letter = () => { bare(); for (const k in WAX) stage.carry(k, wax === WAX[k] ? sealAt() : null, 420, 0.5); say(`Klepni na <b>pečetidlo</b> a dostaneš odkaz, který pošleš příteli. ${wax === 'r' ? 'Barvu určí <b>los</b>.' : `Hraješ za <b>${wax === 'w' ? 'bílé' : 'černé'}</b>.`} <span>Barvu změníš jiným voskem, dvojbarevný ji nechá na losu. Každý pak hraje na svém zařízení.</span>`); };
  // Pečetidlo dopadne do vosku, zvedne se a teprve pak je vidět, co v něm zůstalo
  const seal = async () => { const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms)); sfx.seal(0.42); stage.things[print()].W = mul(sealAt(), T(0, 0.085, 0)); await stage.carry('pecetidlo', chain(P().desk, T(0.45, 4.412 + 0.085 * 0.92, 1.15)), 460, 1.1); await wait(230); stage.show(print(), true); await stage.carry('pecetidlo', null, 520, 0.9); await wait(620); };
  const seekText = () => { if (place !== 'zvon') return; const on = has($('seek')), note = $('seek-note'), hint = $('seek-hint'); say(on ? `<b>${$('seek-text').textContent}</b> <span>${has(hint) ? hint.textContent : 'Dalším zatažením za provaz hledání zrušíš.'}</span>` : `${has(note) ? `<b>${note.textContent}</b> ` : ''}Zatáhni za <b>provaz</b> a počkej, až zazvoní i někdo jiný. S ním si zahraješ. <span>Barvy určí los. Kdo na tři minuty odejde nebo pět minut netáhne, prohrává.</span>`); };
  const ear = new MutationObserver(seekText); ear.observe($('random-card'), { subtree: true, childList: true, characterData: true, attributes: true });
  const book = (dlg, open) => { open(); const d = $(dlg), end = () => { d.removeEventListener('close', end); at = null; if (place) go(UP[place] || null); }; d.addEventListener('close', end); };
  const sub = (...k) => k.map((n) => [n, NAMES[n].filter(Boolean).join(': ')]), sound = (h) => { if (h === 'varhany') { press('btn-music'); music3(); } else { press('btn-sound'); bells3(); } if (over === h) tagAt(h, at); };
  const PLACES = {
    stolec: { hits: /^(stolec|andel\d|papez[wb]|kostka)$/, enter() { warmNet(); meet(); court(); }, leave() { halo(); }, keys: () => [['stolec', 'Usednout na stolec a začít partii'], ...[1, 2, 3, 4].map((i) => ['andel' + i, 'Soupeř: ' + LV[i]]), ['papezw', 'Hrát za bílé'], ['papezb', 'Hrát za černé'], ['kostka', 'Barvu určí kostka']],
      act(h) { if (/^andel/.test(h)) { level = +h[5]; holy(); keep(); court(); if (over === h) tagAt(h, at); } else if (/^papez/.test(h) && h[5] !== color) { color = h[5]; sfx.move?.(); keep(); court(); } else if (h === 'kostka' && color !== 'r') { color = 'r'; sfx.notch(3); keep(); court(); } else { $('ai-level-range').value = level; $('ai-level-range').dispatchEvent(new Event('input')); segs('ai-color-seg', color); keep(); sfx.amen(); press('btn-ai'); } } },
    mistni: { hits: /^(mistni|pokracovat)$/, enter() { say(localGo() ? 'Na téhle desce zůstala rozehraná partie. <span>Klepnutím na <b>přesýpací hodiny</b> v ní pokračuj, klepnutím na šachovnici začne nová.</span>' : 'Tady hrají <b>dva u jednoho zařízení</b>. Klepni na šachovnici a začněte. <span>Když jsi tu bez soupeře, vrať se a klepni na <b>trůn</b>.</span>'); }, keys: () => (localGo() ? [['pokracovat', 'Pokračovat v rozehrané partii'], ['mistni', 'Začít novou partii']] : [['mistni', 'Začít partii dvou hráčů u jednoho zařízení']]), act(h) { const g = h === 'pokracovat' && localGo(); if (g) g.click(); else press('btn-local'); } },
    pritel: { hits: /^(vosk[WBR]|pecetidlo)$/, enter: letter, leave() { bare(); for (const k in WAX) stage.carry(k, null, 300, 0.3); }, keys: () => [['voskW', 'Hrát za bílé'], ['voskB', 'Hrát za černé'], ['voskR', 'Barvu určí los'], ['pecetidlo', 'Zapečetit list a založit partii']],
      act(h) { if (h !== 'pecetidlo') { wax = WAX[h]; sfx.select(); letter(); return; } segs('color-seg', wax); busy = true; seal().then(() => { busy = false; press('btn-create'); }); } },
    zvon: { hits: /^zvon$/, enter: seekText, leave() { if ($('random-card').classList.contains('on') && !$('random-card').classList.contains('met')) press('btn-random'); clearInterval(ringing); }, keys: () => [['zvon', 'Zatáhnout za provaz: hledat soupeře nebo hledání zrušit']], act() { swing(); sfx.notify(); press('btn-random'); clearInterval(ringing); if (has($('seek'))) ringing = setInterval(() => { if (place === 'zvon' && !document.hidden) swing(0.45); }, 6000); seekText(); } },
    oltar: { hits: /^(den\d|oltar|nahrobek)$/, enter() { const n = ((store.get(KEY + 'kampan') || {}).done || []).length; say(n ? 'Klepni na <b>oltář</b> a pokračuj tam, kde to minule skončilo. <span>Vymalované dny už máš za sebou, zopakovat jde kterýkoli.</span>' : 'Klepni na <b>oltář</b> a začni prvním dnem. <span>Výuka má sedm dní a každý splněný se na desce vymaluje.</span>'); }, keys: () => [['oltar', 'Pokračovat ve výuce'], ...DNES.map((d, i) => ['den' + i, `Den ${d}${DAYS ? ': ' + DAYS[i].name : ''}`]), ...sub('nahrobek')], act(h) { if (h === 'nahrobek') return go(h); sfx.light(0); if (h === 'oltar' || !LEVELS) { location.hash = 'kampan'; return; } const done = new Set((store.get(KEY + 'kampan') || {}).done || []), of = LEVELS.filter((l) => l.day === +h[3] + 1); location.hash = 'kampan=' + (of.find((l) => !done.has(l.id)) || of[0]).id; } },
    skriptorium: { hits: /^(pritel|kronika|kodex)$/, enter() { say('U <b>psacího stolu</b> pozveš přítele, na velkém <b>svitku</b> jsou pravidla. <span>V Kronice najdeš svoje partie a zásluhy.</span>'); }, keys: () => sub('pritel', 'kronika', 'kodex'), act: (h) => go(h) },
    dvere0: { hits: /^dvere0$/, arrive() { doors?.act(0); }, keys: () => sub('dvere0'), act() { doors?.act(0); } }, dvere1: { hits: /^dvere1$/, arrive() { doors?.act(1); }, keys: () => sub('dvere1'), act() { doors?.act(1); } },
    kodex: { hits: /^$/, late() { book('rules', () => press('btn-rules2')); }, keys: () => [] },
    kronika: { hits: /^$/, late() { book('history', () => press('btn-history')); }, keys: () => [] },
    nahrobek: { hits: /^$/, enter() { say(document.querySelector('footer.foot').innerHTML.replace(/<div class="bag"[\s\S]*$/, '')); }, keys: () => [] },
  };

  // ---------- přecházení po bazilice ----------
  const keysOf = () => (place ? [...PLACES[place].keys(), ['zpet', 'Zpět']] : Object.entries(NAMES).filter(([k]) => k !== 'pokracovat' || going()).map(([k, n]) => [k, n.filter(Boolean).join(': ')]));
  function buttons() { nav.replaceChildren(...keysOf().map(([k, t]) => { const b = document.createElement('button'); b.type = 'button'; b.className = k === 'zpet' ? 'zpet' : 'skryt'; b.dataset.k = k; if (k === 'zpet') { b.innerHTML = HAND; b.setAttribute('aria-label', t); } else b.textContent = t; b.onclick = () => (k === 'zpet' ? back() : act(k)); b.onfocus = () => { if (b.matches(':focus-visible') && k !== 'zpet') { over = k; stage.glow(k, 0.3); lamps(200); tagAt(k); } }; b.onblur = () => { over = null; stage.glow(null); lamps(300); tagAt(null); }; return b; })); }
  const back = () => go(UP[place] || null);
  async function go(to, { ms = DUR(to), quiet = false } = {}) {
    if (off || to === place) return; const my = ++flight, old = PLACES[place]; place = to; root.dataset.misto = to || 'lod'; over = null; stage.glow(null); tagAt(null); old?.leave?.(); say(''); buttons(); const S = PLACES[to];
    if (!quiet) { if ((history.state && history.state.misto || null) !== to) history.pushState(to ? { misto: to } : null, '', location.pathname + location.search); }
    if (ms) sfx.steps?.(); S?.enter?.(); if (to !== 'stolec') halo(); if (S?.late) setTimeout(() => { if (my === flight) S.late(); }, ms * 0.72); lamps(ms); await fly(to, ms); if (my !== flight) return; if (!document.querySelector('dialog[open]')) point(); if (!to) hint(); S?.arrive?.();
  }
  // Napoprvé se rozsvítí stolec a ozve se první věta, za chvíli noviciát a druhá. Kdo má za sebou první partii nebo den, dozví se jednou, jak hrát s druhými. Pak už páska mlčí.
  // Konec úvodu: kamera odcouvá od stolce a rozsvítí se i zbytek. Příště se loď ukáže rovnou celá.
  const wake = (ms = 1500) => { clearTimeout(hint.t); if (!dawn) return; dawn = false; store.set(KEY + 'vitej', 1); if (place) return; lamps(ms); if (!P().N) fly(null, ms + 200).then(() => { if (!off && !place) point(); }); };
  const hint = () => {
    clearTimeout(hint.t); for (const k of ['zvon', 'provaz']) stage.things[k].keep = 0;
    const second = !fresh() && !store.get(KEY + 'spolu') && archive.length + lessons() < 5; if (place || hint.done || (!fresh() && !second)) { dawn = false; lamps(400); return say(''); }
    if (dawn) hint.t = setTimeout(wake, 1700); else lamps(400);
    if (!second) return say('Klepni na <b>trůn</b> a hraj proti počítači. <span>Neznáš pravidla? Naučíš se je vlevo v <b>noviciátu</b>.</span>', dawn);
    hint.second = true; for (const k of ['zvon', 'provaz']) stage.things[k].keep = 0.12; stage.glowing = undefined; stage.glow(over); say('Chceš hrát s někým? Přítele pozveš vpravo ve <b>skriptoriu</b>. <span>Náhodného soupeře přivolá <b>zvon</b> vlevo nahoře.</span>');
  };
  function act(h) {
    if (busy || off || doors?.walking) return; if (dawn) { clearTimeout(hint.t); dawn = false; store.set(KEY + 'vitej', 1); } if (hint.second && !hint.done) store.set(KEY + 'spolu', 1); hint.done = true; unlock();
    if (!/^svice/.test(h) && place && (PLACES[place].hits.test(h) || PLACES[place].keys().some(([k]) => k === h))) { PLACES[place].act?.(h); return; }
    if (/^svice/.test(h)) return candle(+h.slice(5)); if (/^andel/.test(h)) { level = +h[5]; keep(); holy(); return go('stolec'); } if (/^papez/.test(h)) { color = h[5]; keep(); return go('stolec'); } if (h === 'kostka') { color = 'r'; keep(); return go('stolec'); }
    if (/^den/.test(h)) return go('oltar'); if (h === 'mistni') { if (localGo() || fresh()) return go('mistni'); return press('btn-local'); } if (h === 'pokracovat') { $('continue-card').click(); return; }
    if (h === 'varhany' || h === 'kolo') return sound(h);
    if (/^dvere/.test(h) && doors?.opened(+h[5])) { over = null; stage.glow(null); tagAt(null); cv.style.cursor = ''; say(''); doors.act(+h[5]); return; } // odemčeno: rovnou dovnitř, bez zastávky přede dveřmi
    if (/^prapor/.test(h)) return tear(+h[6]); if (PLACES[h]) go(h);
  }
  // Anděl se ozve. Ozvěna baziliky se počítá skoro desetinu vteřiny, proto se chystá předem a v klidu; kdo si zvuky zapnul až teď, uslyší ji od příštího anděla.
  const holy = () => sfx.holy(level);
  // Stržený prapor se sveze ze žerdi, složí se na podlahu a zůstane na ní ležet
  function tear(i) { const k = 'prapor' + i, t = stage.things[k]; if (t.torn) return; t.torn = true; sfx.tear(); stage.hits = stage.hits.filter((x) => x.to !== k); const lay = (q) => { stage.up('v_' + k, flag(stage.at.uv, P(), i, q)); stage.sunOld.add(0); stage.need(); }; stage.tween(1700, (q, u) => lay(u), ease.lin).then(() => lay(1)); }

  // ---------- svíčky ----------
  // Sfouknout a zase zapálit se dá každá, v lodi i v místnostech. Šest svící u stolce (0–5) má navíc svoje tajemství.
  const find = (i) => { for (let r = 0; r < stage.rooms.length; r++) { const f = stage.rooms[r].flames.find((x) => x.k === 'svice' + i); if (f) return [f, r]; } return []; };
  const flame = (i, on, ms = on ? 420 : 160) => { const [f] = find(i), a = f.on, b = on ? 1 : 0, w = stage.things['svice' + i]; f.want = b; return stage.tween(reduced ? 1 : ms, (k) => { if (f.want === b) f.on = w.lit = a + (b - a) * k; }); }, wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 60) : ms));
  const smoke = (i) => { const [f, r] = find(i), [x, y, z] = f.p; for (let k = 0; k < 7; k++) stage.puff([x, y + 0.1, z], { fr: r, kind: 0, life: 1.8, s0: 0.07, s1: 0.42, col: [0.72, 0.68, 0.62], a: 0.32, rise: 1.9, delay: k * 0.11 }); };
  let gone = [], still = false;
  async function kindle() { sfx.light(0); gone = []; for (const k of [[2, 3], [1, 4], [0, 5]]) { k.forEach((i) => flame(i, true)); await wait(190); } }
  async function candle(i) {
    if (i > 5) { const on = !(find(i)[0].want ?? 1); flame(i, on); if (on) sfx.kindle(); else { sfx.snuff(); smoke(i); } return; }
    if (still) return; if (gone.includes(i)) { gone = gone.filter((x) => x !== i); flame(i, true); sfx.kindle(); return; }
    gone.push(i); flame(i, false); sfx.snuff(); smoke(i); if (gone.length < 6) return;
    still = true; const right = signs.inOrder(gone.map((j) => signs.PLACE[j])); Q ||= await quest(); await wait(right && Q ? 500 : 900); if (!right || !Q) { await kindle(); still = false; return; }
    Q.set('klice', true, true); await Q.reveal('klice', 'Budiž světlo.'); curtain.lift(); await kindle(); await wait(700); curtain.hide(); still = false; awardMerit('teneb');
  }

  // ---------- myš, prst, klávesnice ----------
  const cv = stage.cv; const sits = () => (place === 'stolec' ? color : first()), allow = (to) => (shy && /^(papez|kostka)/.test(to) ? false : to === 'papez' + sits() || (to === 'kostka' && sits() === 'r') ? false : /^svice/.test(to) ? true : place ? PLACES[place].hits.test(to) : to !== 'pokracovat' || going()), aim = (e) => { const r = cv.getBoundingClientRect(); return stage.hit(e.clientX - r.left, e.clientY - r.top, allow); };
  let down = null, raf = 0, at = null; const spot = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // Co je pod kurzorem: rozsvítí se a u kurzoru se ukáže, co to je. Volá se i po příchodu jinam, kdy se myš sama nepohnula.
  const point = () => { if (!at || doors?.walking) return; const h = stage.hit(at.x, at.y, allow); if (h !== over) { over = h; cv.style.cursor = h ? 'pointer' : ''; stage.glow(h, 0.26); if (!place) lamps(h ? 200 : 350); doors?.hover(h && /^dvere/.test(h) ? +h[5] : -1); } if (CAPTIONS || !root.contains(document.activeElement)) tagAt(h, at); };
  const ON = new AbortController(), on = (t, n, f) => t.addEventListener(n, f, { signal: ON.signal });
  on(cv, 'pointerdown', (e) => { down = e.button ? null : { x: e.clientX, y: e.clientY }; });
  on(cv, 'pointerup', (e) => { const d = down; down = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14 || busy || doors?.walking) return; const h = aim(e); if (h) act(h); else if (dawn) wake(600); else if (place) back(); else document.querySelector('footer.foot').click(); });
  on(cv, 'pointermove', (e) => { if (e.pointerType !== 'mouse' || raf) return; at = spot(e); raf = requestAnimationFrame(() => { raf = 0; if (off) return; point(); }); });
  on(cv, 'pointermove', (e) => { if (raf) at = spot(e); });
  on(cv, 'pointerleave', () => { at = null; if (over) { over = null; stage.glow(null); if (!place) lamps(350); tagAt(null); } });
  on(document, 'keydown', (e) => { if (e.key === 'Escape' && place && !doors?.walking && !document.querySelector('dialog[open]')) back(); });
  on(window, 'popstate', () => { if (!location.hash) go((history.state && history.state.misto) || null, { quiet: true }); });
  const extra = () => { stage.hits = stage.hits.filter((h) => !h.more); const add = (to, M, a, b, room = 2, fr = 2) => { const q = box(M, a, b), lo = [0, 1, 2].map((i) => Math.min(...q.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...q.map((p) => p[i]))); stage.hits.push({ to, lo, hi, room, fr, more: true }); }; for (const [to, r, y] of [['voskW', P().N ? 0.6 : 0.5, 0.12], ['voskB', P().N ? 0.6 : 0.5, 0.12], ['voskR', P().N ? 0.6 : 0.5, 0.12], ['pecetidlo', 0.34, 0.72]]) stage.hits.push({ to, on: to, lo: [-r, 0, -r], hi: [r, y, r], disc: /^v/.test(to) ? r : 0, room: 2, fr: 2, more: true }); for (const s of ['w', 'b']) add('papez' + s, T(...P().popes[s === 'w' ? 0 : 1]), [-0.8, 0, -0.8], [0.8, 2.7, 0.8], 0, -1); };

  // ---------- začátek a konec ----------
  function set() { extra(); pieces(); if (first() === 'r') Object.assign(stage.things.kostka, { W: dieSeat(), own: HIGH }); stage.show('kostka', !shy); halo(); heart(); doors?.paint(); stage.show('hodiny', going()); stage.show('hodinySklo', going()); stage.show('rouska', isMuted()); stage.doors = music.isOn() ? 1 : 0; for (const q of stage.rooms) for (const f of q.flames) if (stage.things[f.k]) stage.things[f.k].lit = f.on; panels(); if (place === 'stolec') court(); if (place === 'pritel') letter(); }
  const ends = []; let late = false; // ends: co se má s koncem úvodu odhlásit; late: okno se změnilo, když byl hráč za dveřmi
  quest().then((q) => { if (!q) return; Q = q; doors = makeDoors(stage, { quest: { ...q, onChange: (f) => { const end = q.onChange(f); ends.push(end); return end; } }, calmMotion, sfx, secret: awardMerit, home: () => view(place), hand: HAND, back: () => { if (late) { late = false; fly(place, 0); snug(); } point(); if (!place) hint(); } }); doors.paint(); heart(); ends.push(q.onChange(heart)); if (off) ends.forEach((f) => f()); }).catch(() => {});
  import('../tutorial-levels.js?v=81').then((m) => { LEVELS = m.LEVELS; DAYS = m.DAYS; panels(); }).catch(() => {});
  const lobby = {
    get place() { return place; }, at: (x, y) => stage.hit(x, y, allow), go, act, reshape() { set(); lamps(0); this.refit(); if (over) tagAt(over, at); }, refit() { if (doors?.walking) { late = true; doors.refit(); return; } fly(place, 0); snug(); },
    async open({ from = null, to = null } = {}) { for (let i = 0; i < 6; i++) { const [f] = find(i); if (f) f.on = f.want = 1; } stage.things.kostka.W = null; stage.things.kostka.own = [3, 1]; shy = fresh() && !store.get(KEY + 'stolec'); set(); root.dataset.misto = 'lod'; buttons(); dawn = !from && !to && fresh() && !reduced && !store.get(KEY + 'vitej'); lamps(from ? 900 : 0); if (from) { await fly(null, reduced ? 0 : 900); } else await fly(null, 0); if (dawn && !P().N) stage.fly(inRoom(0, close()), 0); if (to) go(to, { quiet: true }); else { if (history.state && (history.state.misto || history.state.mistnost)) history.replaceState(null, ''); hint(); } },
    // Do partie: úvod uklidí svoje věci a kamera doletí ke stolu; desku mezitím převezme hra
    leave() { if (off) return; off = true; ++flight; PLACES[place]?.leave?.(); clearInterval(ringing); clearTimeout(hint.t); for (const k of ['zvon', 'provaz']) stage.things[k].keep = 0; stage.gloom(null, reduced ? 0 : 900); ON.abort(); ear.disconnect(); ends.forEach((f) => f()); stage.glow(null); cv.style.cursor = ''; root.remove(); stage.night = [0, 0, 0, 0]; for (const k of [...stage.pieces.keys()]) if (/^(u|papez)/.test(k)) stage.pieces.delete(k); stage.fires.clear(); for (const k of ['hodiny', 'hodinySklo', 'kostka']) stage.show(k, false); },
  };
  return lobby;
}
