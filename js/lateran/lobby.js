// Úvod v bazilice: na předměty se kliká, kamera k nim doletí. Samotné akce (založit partii, hledat soupeře…) dělá stejný kód jako
// v původním vzhledu: tenhle soubor jen mačká jeho schovaná tlačítka a ukazuje, co se děje.
import { ease, SIDES } from './stage.js?v=74';
import { chain, trans, rot, scale, mul, split, between, perspective, lookAt, project, norm } from './mat.js?v=74';

const T = trans, PI = Math.PI, BACK = 'RNBQKBNR', LV = ['', 'Anděl', 'Archanděl', 'Cherubín', 'Serafín'], AKU = ['', 'Anděla', 'Archanděla', 'Cherubína', 'Serafína'], DNES = ['první', 'druhý', 'třetí', 'čtvrtý', 'pátý', 'šestý', 'sedmý'];
// Jak se předmět jmenuje a co dělá: cedulka při najetí myší a tlačítka pro klávesnici a čtečku
const NAMES = { stolec: ['Svatý stolec', 'partie proti andělům'], mistni: ['Šachovnice', 'dva hráči u jedné desky'], pokracovat: ['Přesýpací hodiny', 'pokračovat v rozehrané partii'], pritel: ['Psací stůl', 'pozvat přítele na dálku'], zvon: ['Zvon', 'náhodný soupeř'], oltar: ['Oltář sedmi dní', 'naučit se hrát'], kodex: ['Ambon', 'Kodex s pravidly'], kronika: ['Kronika', 'dohrané i rozehrané partie'], zasluhy: ['Truhla', 'poklad zásluh'], varhany: ['Varhany', 'hudba'], kolo: ['Kolo se zvonky', 'zvuky'], nahrobek: ['Náhrobek', 'kdo hru stvořil'] };

export function makeLobby(L, api) {
  const { stage } = L, { $, store, KEY, sfx, music, isMuted, calmMotion, unlock, warmNet, quest, curtain, signs, awardMerit } = api, reduced = stage.reduced;
  let place = null, busy = false, over = null, off = false, color = 'w', level = 2, wax = 'w', LEVELS = null, DAYS = null, cur = null, ringing = 0;
  const saved = store.get(KEY + 'stolec') || {}; if (/^[wbr]$/.test(saved.c)) color = saved.c; if (LV[saved.l] && saved.l) level = saved.l;
  const archive = store.get(KEY + 'archive') || [], last = archive.find((x) => x && x.res && /^[wb]$/.test(x.res.winner)); // na stolci sedí Papež posledního vítěze
  const has = (e) => e && !e.hidden, going = () => has($('continue-card')), localGo = () => [...document.querySelectorAll('#continue-list [data-go]')].find((b) => /^mistni/.test(b.dataset.go));

  // ---------- stránka: pruh s textem, cedulka u kurzoru, tlačítka pro klávesnici ----------
  const root = document.createElement('main'); root.id = 'nave'; root.innerHTML = '<h1 class="skryt">Schizma</h1><nav class="veci" aria-label="Předměty v bazilice"></nav><div class="titul" aria-hidden="true"></div><section class="mluvici" role="status" hidden><div></div></section>'; $('lobby').before(root);
  const nav = root.querySelector('nav'), tag = root.querySelector('.titul'), roll = root.querySelector('.mluvici'), text = roll.firstElementChild;
  const say = (html, wide = false) => { roll.hidden = !html; roll.classList.toggle('sirsi', wide); if (html && text.innerHTML !== html) text.innerHTML = html; };
  const label = (g) => { const n = g && (NAMES[g] || (/^den/.test(g) && place !== 'oltar' ? NAMES.oltar : null) || (/^andel/.test(g) ? [LV[+g[5]], 'zahrát si proti ' + ['', 'Andělu', 'Archandělu', 'Cherubínu', 'Serafínu'][+g[5]]] : null)); if (place && !(place === 'oltar' && /^den/.test(g || ''))) return null; if (/^den/.test(g || '') && place === 'oltar') return DAYS ? [`Den ${DNES[+g[3]]}`, DAYS[+g[3]].name] : null; if (g === 'varhany') return ['Varhany', music.isOn() ? 'umlčet hudbu' : 'pustit hudbu']; if (g === 'kolo') return ['Kolo se zvonky', isMuted() ? 'zapnout zvuky' : 'umlčet zvuky']; return n; };
  const tagAt = (g) => { const n = label(g); tag.classList.toggle('on', !!n); if (!n) return; tag.innerHTML = `<b>${n[0]}</b><span>${n[1]}</span>`; const b = stage.box(g), w = tag.offsetWidth, h = tag.offsetHeight, y = b.b + 6 + h < stage.h - 10 ? b.b + 6 : Math.max(10, b.t - h - 6); tag.style.transform = `translate(${Math.round(Math.max(10, Math.min(stage.w - w - 10, (b.l + b.r) / 2 - w / 2)))}px, ${Math.round(y)}px)`; };

  // ---------- kamera ----------
  const home = () => { const A = stage.w / stage.h; return stage.plan.N ? { eye: [0, 13, 31], at: [0, 13 - Math.tan(0.175) * 20, 11], fov: 2 * Math.atan(Math.max(0.6, 0.335 / A)) } : { eye: [0, 9, 25], at: [0, 9 - Math.tan(0.165) * 20, 5], fov: 2 * Math.atan(Math.max(0.4452, 0.846 / A)) }; };
  // Pohled ze směru dir, ve kterém se všechny body vejdou do volného místa na obrazovce (okraje v pixelech)
  const frame = (pts, dir, { fov = 0.6, l = 30, r = 30, t = 30, b = 130 } = {}) => {
    const A = stage.w / stage.h, n = norm(dir), lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]))), c = lo.map((v, i) => (v + hi[i]) / 2), fw = 2 * (1 - (l + r) / stage.w), fh = 2 * (1 - (t + b) / stage.h);
    const ext = (d) => { const vp = mul(perspective(fov, A, 0.5, 200), lookAt(c.map((v, i) => v + n[i] * d), c, [0, 1, 0])), e = [9, -9, 9, -9]; for (const p of pts) { const q = project(vp, p); e[0] = Math.min(e[0], q[0]); e[1] = Math.max(e[1], q[0]); e[2] = Math.min(e[2], q[1]); e[3] = Math.max(e[3], q[1]); } return e; };
    let a = 3, z = 90; for (let i = 0; i < 26; i++) { const m = (a + z) / 2, e = ext(m); if (e[1] - e[0] > fw || e[3] - e[2] > fh) a = m; else z = m; }
    const e = ext(z); return { eye: c.map((v, i) => v + n[i] * z), at: c, fov, sx: -1 + 2 * l / stage.w + fw / 2 - (e[0] + e[1]) / 2, sy: 1 - 2 * t / stage.h - fh / 2 - (e[2] + e[3]) / 2 };
  };
  const pt = (M, x, y, z) => [0, 1, 2].map((r) => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]), box = (M, a, b) => { const o = []; for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) o.push(pt(M, x, y, z)); return o; }, front = (M, lean = 0, turn = 0) => [M[8] + turn * M[0], lean, M[10] + turn * M[2]];
  const P = () => stage.plan;
  const CAM = {
    stolec: () => frame([...P().angels.flatMap((M) => box(M, [-1.5, 0.2, 1], [1.5, 8.4, 1])), ...box(P().throne, [-3, 0, 0], [3, 11.9, 0]), ...P().popes.map(([x, , z]) => [x, 0, z + 0.6])], [0, 0.42, 1], { b: stage.plan.N ? 170 : 112, t: 14, l: 10, r: 10 }),
    mistni: () => frame([...box(T(0, 0, 0), [-5.1, 0, -5], [6.9, 1.6, 5])], [0, 1.1, 1], { fov: 0.5 }),
    pritel: () => frame(box(P().desk, [-3.1, 4.4, -1.6], [3.1, 5.2, 1.7]), front(P().desk, 1.15), { fov: 0.5 }),
    zvon: () => { const M = P().bell, y = P().rope; return frame(box(M, [-2.2, -y - 0.4, 1.6], [2.4, 1.6, 1.6]), [0.12, 0.02, 1], { fov: 0.62 }); },
    oltar: () => frame(box(P().altar, [-5, 3.6, -0.4], [5, 9.6, -0.4]), front(P().altar, P().N ? 0.42 : 0.12), { fov: P().N ? 1 : 0.55, l: P().N ? 12 : 30, r: P().N ? 12 : 30 }),
    kodex: () => frame(box(P().ambo, [-2, 2, 2], [2, 8.2, 2]), front(P().ambo, 0.12), { fov: 0.6, b: 30 }),
    kronika: () => frame(box(P().lectern, [-1.9, 3.6, 0.6], [1.9, 5.8, -0.6]), front(P().lectern, 0.6), { fov: 0.55, b: 30 }),
    zasluhy: () => frame(box(P().chest, [-2.4, 0, 1.4], [2.4, 3.2, -1.2]), front(P().chest, 0.7), { fov: 0.55, b: 30 }),
    nahrobek: () => frame(box(P().tomb, [-2.1, 0, -4.2], [2.1, 0, 4.2]), [0, 1.5, 1], { fov: 0.55 }),
  };
  let flight = 0;
  const fly = (to, ms) => stage.fly(to ? CAM[to]() : home(), ms), DUR = () => (reduced ? 0 : 820);

  // ---------- figury na stole a oba Papežové ----------
  const seat = () => chain(P().throne, T(0, 82.6 / 20.83, 0.1), scale(1.55 * 1.1)), aside = (s) => chain(T(...P().popes[s === 'w' ? 0 : 1]), scale(1.45 * 1.1)), pope = {};
  const pieces = () => { stage.pieces.clear(); stage.fires.clear(); stage.marks(new Uint8Array(256)); for (let f = 0; f < 8; f++) for (const s of ['w', 'b']) { const y = s === 'w' ? 0 : 7, put = (t, r) => { const p = { type: t, side: s, sq: r * 8 + f, x: f - 3.5, z: 3.5 - r, y: 0 }; stage.pieces.set(`u${s}${r}${f}`, p); if (t === 'R') stage.fires.set(`u${s}${f}`, { p: [p.x, 0.52, p.z], s: 0.62, a: 0.9, h: 1, seed: f * 1.7 + (s === 'w' ? 0 : 4) }); }; put(BACK[f], y); put('P', s === 'w' ? 1 : 6); }
    for (const s of ['w', 'b']) { pope[s] = { type: 'K', side: s, sq: -1, x: 0, z: 0, name: 'papez' + s, W: s === (last ? last.res.winner : '') ? seat() : aside(s) }; pope[s].on = s === (last ? last.res.winner : ''); stage.pieces.set('papez' + s, pope[s]); } stage.shadowDirty = true; stage.need(); };
  const move = (s, on, ms = 760) => { const p = pope[s]; if (!p || p.on === on) return Promise.resolve(); p.on = on; const my = p.way = (p.way || 0) + 1, A = split(p.W), B = split(on ? seat() : aside(s)); return stage.tween(reduced ? 1 : ms, (k) => { if (p.way === my) { p.W = between(A, B, k, 2.6); stage.shadowDirty = true; } }).then(() => { if (p.way === my) p.W = on ? seat() : aside(s); stage.shadowDirty = true; stage.need(); }); };
  const throwDie = (k, to) => { const i = stage.things[k]; if (!i) return; const A = split(stage.where(k)), B = split(to), my = i.way = (i.way || 0) + 1; return stage.tween(reduced ? 1 : 900, (q) => { if (i.way !== my) return; const M = between(A, B, q, 3); i.W = mul(M, rot((1 - q) * 9, 0.6, 0.3, 0.74)); }).then(() => { if (i.way === my) { i.W = to; stage.need(); } }); };
  // ---------- co je kde slyšet a vidět ----------
  const music3 = (ms = 900) => { const a = stage.doors ?? 1, b = music.isOn() ? 1 : 0; if (a === b) return; stage.tween(ms, (k) => { stage.doors = a + (b - a) * k; stage.roomTurn = (stage.roomTurn || 0) + 1; }).then(() => { stage.doors = b; stage.sunDirty = true; stage.need(); }); };
  const bells3 = () => { stage.show('rouska', isMuted()); if (!isMuted() && !reduced) stage.turn('kolo', (q, t) => rot(Math.sin(t * 9) * (1 - t) * 0.5, 0, 0, 1), 1500); };
  const swing = (k = 1) => stage.turn('zvon', (q, t) => { const a = Math.sin(t * PI * 5) * (1 - t) * 0.36 * k; return chain(T(0, 2.12, 0), rot(a, 1, 0, 0), T(0, -2.12, 0)); }, 2100), pull = () => stage.turn('provaz', (q, t) => T(0, -Math.sin(Math.min(1, t * 2.4) * PI) * 0.55, 0), 700);
  const halo = () => { for (let i = 1; i < 5; i++) { const h = stage.things['zar' + i], a = h.lit || 0, b = place === 'stolec' && i === level ? 1 : 0; if (a !== b) stage.tween(420, (k) => { h.lit = a + (b - a) * k; }).then(() => { h.lit = b; stage.need(); }); } };
  const panels = () => { if (!LEVELS) return; const done = new Set((store.get(KEY + 'kampan') || {}).done || []); cur = null; DAYS.forEach((d, i) => { const of = LEVELS.filter((l) => l.day === d.n), left = of.filter((l) => !done.has(l.id)); stage.show(`den${i}1`, !left.length); stage.show(`den${i}0`, !!left.length); if (left.length && cur === null) cur = i; }); };

  // ---------- co se děje na jednotlivých místech ----------
  const press = (id) => $(id).click(), segs = (id, v) => $(id).querySelector(`[data-c="${v}"]`).click(), keep = () => store.set(KEY + 'stolec', { c: color, l: level });
  const throneText = () => say(`Proti tobě usedne <b>${LV[level]}</b>. ${color === 'r' ? 'O barvu rozhodne <b>kostka</b>.' : `Hraješ za <b>${color === 'w' ? 'bílé' : 'černé'}</b>.`} <span>Vyber anděla, svého Papeže, nebo kostku. Klepnutím na stolec partie začne.</span>`);
  const court = () => { const s = color; move('w', s === 'w'); move('b', s === 'b'); const M = s === 'r' ? chain(P().throne, T(0, 82.6 / 20.83 + 0.5, 0.35), scale(1.6)) : stage.things.kostka.T; if ((stage.things.kostka.W || stage.things.kostka.T)[13] !== M[13]) throwDie('kostka', M).then?.(() => { if (color !== 'r') stage.things.kostka.W = null; }); halo(); throneText(); };
  const letter = () => { const D = P().desk, on = chain(D, T(0.45, 4.44, 1.15), rot(0.1, 0, 1, 0)); for (const [k, v] of [['voskW', 'w'], ['voskB', 'b']]) stage.carry(k, wax === v ? on : null, 420, 0.5); stage.carry('kostka2', wax === 'r' ? chain(on, T(0, 0.22, 0), scale(0.75)) : null, 420, 0.5); say(`Založ partii, pošli přítelovi odkaz a hrajte každý na svém zařízení. ${wax === 'r' ? 'O barvu rozhodne <b>kostka</b>.' : `Hraješ za <b>${wax === 'w' ? 'bílé' : 'černé'}</b>.`} <span>Vyber bílý nebo černý vosk, nebo kostku. Pečetidlo list zapečetí a partii založí.</span>`); };
  const seekText = () => { if (place !== 'zvon') return; const on = has($('seek')), note = $('seek-note'), hint = $('seek-hint'); say(on ? `<b>${$('seek-text').textContent}</b> <span>${has(hint) ? hint.textContent : 'Dalším zatažením za provaz hledání zrušíš.'}</span>` : `${has(note) ? `<b>${note.textContent}</b> ` : ''}Zatáhni za provaz a počkej, až zazvoní i někdo jiný. Barvy určí los. <span>Kdo na tři minuty odejde nebo pět minut netáhne, prohrává.</span>`); };
  new MutationObserver(seekText).observe($('random-card'), { subtree: true, childList: true, characterData: true, attributes: true });
  const book = (dlg, open) => { open(); const d = $(dlg), end = () => { d.removeEventListener('close', end); if (place) go(null); }; d.addEventListener('close', end); };
  const PLACES = {
    stolec: { hits: /^(stolec|andel\d|papez[wb]|kostka)$/, enter() { warmNet(); court(); }, leave() { halo(); }, keys: () => [['stolec', 'Usednout na stolec a začít partii'], ...[1, 2, 3, 4].map((i) => ['andel' + i, 'Soupeř: ' + LV[i]]), ['papezw', 'Hrát za bílé'], ['papezb', 'Hrát za černé'], ['kostka', 'Barvu určí kostka']],
      act(h) { if (/^andel/.test(h)) { level = +h[5]; sfx.notch(level - 1); keep(); court(); } else if (/^papez/.test(h) && h[5] !== color) { color = h[5]; sfx.move?.(); keep(); court(); } else if (h === 'kostka' && color !== 'r') { color = 'r'; sfx.notch(3); keep(); court(); } else { $('ai-level-range').value = level; $('ai-level-range').dispatchEvent(new Event('input')); segs('ai-color-seg', color); keep(); sfx.amen(); press('btn-ai'); } } },
    mistni: { hits: /^(mistni|pokracovat)$/, enter() { say('Na téhle desce zůstala rozehraná partie. <span>Klepnutím na přesýpací hodiny v ní pokračuj, klepnutím na šachovnici začne nová.</span>'); }, keys: () => [['pokracovat', 'Pokračovat v rozehrané partii'], ['mistni', 'Začít novou partii']], act(h) { if (h === 'pokracovat') localGo().click(); else press('btn-local'); } },
    pritel: { hits: /^(voskW|voskB|kostka2|pecetidlo)$/, enter: letter, leave() { for (const k of ['voskW', 'voskB', 'kostka2']) stage.carry(k, null, 300, 0.3); }, keys: () => [['voskW', 'Hrát za bílé'], ['voskB', 'Hrát za černé'], ['kostka2', 'Barvu určí kostka'], ['pecetidlo', 'Zapečetit list a založit partii']],
      act(h) { if (h !== 'pecetidlo') { wax = h === 'voskW' ? 'w' : h === 'voskB' ? 'b' : 'r'; sfx.select(); letter(); return; } segs('color-seg', wax); busy = true; sfx.seal(0.42); const S = chain(P().desk, T(0.45, 4.56, 1.15)); stage.carry('pecetidlo', S, 460, 1.1).then(() => new Promise((r) => setTimeout(r, reduced ? 0 : 420))).then(() => { busy = false; press('btn-create'); }); } },
    zvon: { hits: /^zvon$/, enter: seekText, leave() { if ($('random-card').classList.contains('on') && !$('random-card').classList.contains('met')) press('btn-random'); clearInterval(ringing); }, keys: () => [['zvon', 'Zatáhnout za provaz: hledat soupeře nebo hledání zrušit']], act() { pull(); setTimeout(swing, reduced ? 0 : 180); sfx.notify(); press('btn-random'); clearInterval(ringing); if (has($('seek'))) ringing = setInterval(() => { if (place === 'zvon' && !document.hidden) swing(0.45); }, 6000); seekText(); } },
    oltar: { hits: /^(den\d|oltar)$/, enter() { const n = ((store.get(KEY + 'kampan') || {}).done || []).length; say(n ? 'Dny, které máš za sebou, jsou vymalované. <span>Vyber den, nebo klepni na oltář a pokračuj tam, kde to minule skončilo.</span>' : 'Sedm dní, ve kterých se naučíš hrát. <span>Splněný den se na desce vymaluje. Začni prvním dnem.</span>'); }, keys: () => [['oltar', 'Pokračovat ve výuce'], ...DNES.map((d, i) => ['den' + i, `Den ${d}${DAYS ? ': ' + DAYS[i].name : ''}`])], act(h) { sfx.light(0); if (h === 'oltar' || !LEVELS) { location.hash = 'kampan'; return; } const done = new Set((store.get(KEY + 'kampan') || {}).done || []), of = LEVELS.filter((l) => l.day === +h[3] + 1); location.hash = 'kampan=' + (of.find((l) => !done.has(l.id)) || of[0]).id; } },
    kodex: { hits: /^$/, late() { book('rules', () => press('btn-rules2')); }, keys: () => [] },
    kronika: { hits: /^$/, late() { book('history', () => press('btn-history')); }, keys: () => [] },
    zasluhy: { hits: /^$/, late() { book('history', () => press('btn-merits')); }, keys: () => [] },
    nahrobek: { hits: /^$/, enter() { say(document.querySelector('footer.foot').innerHTML.replace(/<div class="bag"[\s\S]*$/, ''), true); }, keys: () => [] },
  };

  // ---------- přecházení po bazilice ----------
  const keysOf = () => (place ? [...PLACES[place].keys(), ['zpet', 'Zpět do lodi']] : Object.entries(NAMES).filter(([k]) => k !== 'pokracovat' || going()).map(([k, [a, b]]) => [k, `${a}: ${b}`]));
  function buttons() { nav.replaceChildren(...keysOf().map(([k, t]) => { const b = document.createElement('button'); b.type = 'button'; b.className = k === 'zpet' ? 'zpet' : 'skryt'; b.dataset.k = k; if (k === 'zpet') { b.innerHTML = '<svg viewBox="0 0 64 30" aria-hidden="true"><path d="M62 5H43C36 3 29 4 24 8L5 10.500C2 11 2 15 5 15H22C20 17 21 19 23 19.500C21.500 21.500 23 23.500 25 23.500C24.500 25.500 26 27 28 27H40C44 27 47 26 50 25H62Z" fill="#f0dfc0" stroke="#3a2210" stroke-width="1.600" stroke-linejoin="round"/><path d="M23 19.500H33M25 23.500H34" stroke="#3a2210" stroke-width="1.200" fill="none"/><path d="M50 3V27H63V3Z" fill="#8c1a22" stroke="#3a2210" stroke-width="1.600"/><path d="M53 3V27" stroke="#e3bb5c" stroke-width="1.500"/></svg>'; b.setAttribute('aria-label', t); } else b.textContent = t; b.onclick = () => (k === 'zpet' ? go(null) : act(k)); b.onfocus = () => { if (b.matches(':focus-visible') && k !== 'zpet') { over = k; stage.glow(k, 0.3); tagAt(k); } }; b.onblur = () => { over = null; stage.glow(null); tagAt(null); }; return b; })); }
  async function go(to, { ms = DUR(), quiet = false } = {}) {
    if (off || to === place) return; const my = ++flight, old = PLACES[place]; place = to; root.dataset.misto = to || 'lod'; over = null; stage.glow(null); tagAt(null); old?.leave?.(); say(''); buttons(); const S = PLACES[to];
    if (!quiet) { if ((history.state && history.state.misto || null) !== to) history.pushState(to ? { misto: to } : null, '', location.pathname + location.search); }
    if (ms) sfx.steps?.(); S?.enter?.(); if (S?.late) setTimeout(() => { if (my === flight) S.late(); }, ms * 0.72); await fly(to, ms); if (my !== flight) return; if (!to) hint();
  }
  const hint = () => { if (place || archive.length || ((store.get(KEY + 'kampan') || {}).done || []).length || hint.done) return say(''); say('Vítej v bazilice. <span>Partie začíná klepnutím na svatý stolec, hrát tě naučí oltář sedmi dní.</span>'); };
  function act(h) {
    if (busy || off) return; hint.done = true; unlock();
    if (place) { PLACES[place].act?.(h); return; }
    if (/^andel/.test(h)) { level = +h[5]; keep(); return go('stolec'); } if (/^papez/.test(h)) { color = h[5]; keep(); return go('stolec'); } if (h === 'kostka') { color = 'r'; keep(); return go('stolec'); }
    if (/^den/.test(h)) return go('oltar'); if (h === 'mistni') { if (localGo()) return go('mistni'); return press('btn-local'); } if (h === 'pokracovat') { $('continue-card').click(); return; }
    if (h === 'varhany') { press('btn-music'); music3(); return; } if (h === 'kolo') { press('btn-sound'); bells3(); return; }
    if (/^svice/.test(h)) return candle(+h[5]); if (/^prapor/.test(h)) return tear(+h[6]); if (PLACES[h]) go(h);
  }
  function tear(i) { const k = 'prapor' + i, t = stage.things[k]; if (t.torn) return; t.torn = true; sfx.tear(); stage.hits = stage.hits.filter((x) => x.to !== k); stage.turn(k, (q, u) => chain(T(Math.sin(u * 5) * 0.5, -u * u * 24, u * 1.6), rot(Math.sin(u * 4) * 0.5, 0, 0, 1), rot(-u * 1.1, 1, 0, 0)), 1500).then(() => stage.show(k, false)); }

  // ---------- svíčky ----------
  const flame = (i, on, ms = on ? 420 : 160) => { const a = stage.flameOn[i], b = on ? 1 : 0, w = stage.things['svice' + i]; return stage.tween(reduced ? 1 : ms, (k) => { stage.flameOn[i] = w.lit = a + (b - a) * k; }); }, wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 60) : ms));
  let gone = [], still = false;
  async function kindle() { sfx.light(0); gone = []; for (const k of [[2, 3], [1, 4], [0, 5]]) { k.forEach((i) => flame(i, true)); await wait(190); } }
  async function candle(i) {
    if (still) return; if (gone.includes(i)) { gone = gone.filter((x) => x !== i); flame(i, true); sfx.kindle(); return; }
    gone.push(i); flame(i, false); sfx.snuff(); const [x, y, z] = P().flames[i]; for (let k = 0; k < 7; k++) stage.puff([x, y + 0.1, z], { kind: 0, life: 1.8, s0: 0.07, s1: 0.42, col: [0.72, 0.68, 0.62], a: 0.32, rise: 1.9, delay: k * 0.11 }); if (gone.length < 6) return;
    still = true; const right = signs.inOrder(gone.map((j) => signs.PLACE[j])), Q = await quest(); await wait(right && Q ? 500 : 900); if (!right || !Q) { await kindle(); still = false; return; }
    Q.set('klice', true, true); await Q.reveal('klice', 'Budiž světlo.'); curtain.lift(); await kindle(); await wait(700); curtain.hide(); still = false; awardMerit('teneb');
  }

  // ---------- myš, prst, klávesnice ----------
  const cv = stage.cv, allow = (to) => (place ? PLACES[place].hits.test(to) : !/^(voskW|voskB|kostka2|pecetidlo|papez[wb])$/.test(to) && (to !== 'pokracovat' || going())), aim = (e) => { const r = cv.getBoundingClientRect(); return stage.hit(e.clientX - r.left, e.clientY - r.top, allow); };
  let down = null, raf = 0; const ON = new AbortController(), on = (t, n, f) => t.addEventListener(n, f, { signal: ON.signal });
  on(cv, 'pointerdown', (e) => { down = e.button ? null : { x: e.clientX, y: e.clientY }; });
  on(cv, 'pointerup', (e) => { const d = down; down = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14 || busy) return; const h = aim(e); if (h) act(h); else if (place) go(null); else document.querySelector('footer.foot').click(); });
  on(cv, 'pointermove', (e) => { if (e.pointerType !== 'mouse' || raf) return; raf = requestAnimationFrame(() => { raf = 0; if (off) return; const h = aim(e); if (h === over) return; over = h; cv.style.cursor = h ? 'pointer' : ''; stage.glow(h, 0.26); tagAt(h); }); });
  on(cv, 'pointerleave', () => { if (over) { over = null; stage.glow(null); tagAt(null); } });
  on(document, 'keydown', (e) => { if (e.key === 'Escape' && place && !document.querySelector('dialog[open]')) go(null); });
  on(window, 'popstate', () => { if (!location.hash) go((history.state && history.state.misto) || null, { quiet: true }); });
  const extra = () => { const add = (to, M, a, b) => { const q = box(M, a, b), lo = [0, 1, 2].map((i) => Math.min(...q.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...q.map((p) => p[i]))); stage.hits.push({ to, lo, hi }); }, D = P().desk; add('voskW', D, [0.6, 4.3, 0.2], [2.0, 4.8, 1.5]); add('voskB', D, [2.0, 4.3, 0.1], [3.2, 4.8, 1.4]); add('kostka2', D, [2.35, 4.3, -0.75], [3.15, 4.95, 0.05]); add('pecetidlo', D, [-2.5, 4.3, 0.3], [-1.3, 5.3, 1.5]); for (const s of ['w', 'b']) add('papez' + s, T(...P().popes[s === 'w' ? 0 : 1]), [-0.8, 0, -0.8], [0.8, 2.7, 0.8]); };

  // ---------- začátek a konec ----------
  function set() { extra(); pieces(); stage.show('hodiny', going()); stage.show('hodinySklo', going()); stage.show('rouska', isMuted()); stage.doors = music.isOn() ? 1 : 0; for (let i = 0; i < 6; i++) stage.things['svice' + i].lit = stage.flameOn[i]; panels(); if (place === 'stolec') court(); if (place === 'pritel') letter(); }
  import('../tutorial-levels.js?v=74').then((m) => { LEVELS = m.LEVELS; DAYS = m.DAYS; panels(); }).catch(() => {});
  const lobby = {
    get place() { return place; }, at: (x, y) => stage.hit(x, y, allow), go, act, reshape() { set(); fly(place, 0); if (over) tagAt(over); }, refit() { fly(place, 0); },
    async open({ from = null, to = null } = {}) { set(); root.dataset.misto = 'lod'; buttons(); if (from) { await fly(null, reduced ? 0 : 900); } else await fly(null, 0); if (to) go(to, { quiet: true }); else { if (history.state && history.state.misto) history.replaceState(null, ''); hint(); } },
    // Do partie: úvod uklidí svoje věci a kamera doletí ke stolu; desku mezitím převezme hra
    leave() { if (off) return; off = true; ++flight; PLACES[place]?.leave?.(); clearInterval(ringing); ON.abort(); stage.glow(null); cv.style.cursor = ''; root.remove(); for (const k of ['pecetidlo', 'kostka', 'kostka2']) if (stage.things[k]) stage.things[k].W = null; for (const k of [...stage.pieces.keys()]) if (/^(u|papez)/.test(k)) stage.pieces.delete(k); stage.fires.clear(); for (const k of ['hodiny', 'hodinySklo', 'kostka']) stage.show(k, false); },
  };
  return lobby;
}
