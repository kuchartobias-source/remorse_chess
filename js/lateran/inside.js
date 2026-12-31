// Schizma – co se děje v kryptě a v kapli, když v nich hráč stojí: předměty, hádanka, oheň, blesk a světlo, všechno ve 3D.
// Rozhlížení, věci v ruce, ukládání a odchod řídí js/room.js stejně jako u kreslených místností; jak místnosti vypadají, staví js/lateran/behind.js.
import { mix } from './mat.js?v=81';
import { DRAWN as D, FY } from './nave.js?v=81';
import { crownView, fits } from '../crown.js?v=81';
import { FLOOR, MID, fly, snuffed } from '../space.js?v=81';
import { sfx } from '../sound.js?v=81';

const lin = (t) => t, smooth = (t) => t * t * (3 - 2 * t), quad = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)), late = (t) => 1 - (1 - smooth(t)) ** 1.7;
// průběh po úsečkách: [[čas, hodnota], …]
const along = (pts, t, e = smooth) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + (v - u) * e((t - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };
const BOLT = [[0, 0], [0.04, 1], [0.16, 0.1], [0.24, 0.9], [0.44, 0.16], [1, 0]], SWAY = [0, 2.6, -2.2, 1.7, -1.2, 0.8, -0.4, 0], KNOCK = [[0, 1], [0.2, 1.16], [0.45, 1.02], [0.62, 1.1], [1, 1]], UNFOLD = [[0, 0.1], [0.6, 1.14], [1, 1]];

// scene: údaje o místnosti společné s kreslenou (js/crypt.js, js/chapel.js); hand: jak vypadá tlačítko zpět; shot(pose): pohled hráče jako kamera v bazilice; view(): jak má místnost podle postupu ve hře vypadat
// Vrátí to, co js/room.js od místnosti potřebuje: { scene, hand, see(pose), hit(e), hover(e), wick(id) } a pro dveře again(): po změně okna se obraz srovná
export function inside(stage, i, { scene, hand, shot, view }) {
  const k = 3 + i, st = stage.inner[i], calm = stage.reduced, GOAL = i ? 'ka_relik' : 'kr_kad', last = {}, room = () => stage.rooms[k]; let alive = true, lit = false, done = false, seen = null, shown = room().view, close = () => false;
  // Pohyb jedné nebo více hodnot stavu; nový pohyb téže hodnoty ten starý zruší a po odchodu hráče už se nehýbe nic
  const drive = (names, ms, fn, way = smooth, delay = 0) => { const my = names.map((n) => (last[n] = (last[n] || 0) + 1)); return stage.tween(ms, (q) => { if (alive && names.every((n, j) => last[n] === my[j])) { fn(q); stage.arrange(i); } }, way, delay); };
  const to = (values, ms, way, delay) => { const a = {}; return drive(Object.keys(values), ms, (q) => { for (const n in values) { a[n] ??= st[n]; st[n] = mix(a[n], values[n], q); } }, way, delay); };
  const px = (p) => { const s = stage.screen(stage.out(k, p)), r = stage.cv.getBoundingClientRect(); return { x: s.x + r.left, y: s.y + r.top }; }; // místo v místnosti na obrazovce
  const at = (e) => { const r = stage.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, V = (X, Y, Z) => [X * D, FY + (FLOOR - Y) * D, Z * D];
  const candles = () => { for (const f of room().flames) { const a = f.on; stage.tween(400, (q) => { if (alive) f.on = f.out() ? 0 : Math.max(a, q); }, smooth, f.d); } }; // svíce se rozhoří jedna po druhé
  const flash = (v, ms) => stage.tween(ms, (q) => { stage.flash = alive ? v * (1 - q) : 0; }, (t) => 1 - (1 - t) ** 2), ring = (p, s0, s1, life, col, a = 0.9) => stage.puff(p, { fr: k, kind: 2, flat: true, s0, s1, life, col, a, rise: 0, spin: 0 });

  // ---------- krypta ----------
  const crypt = () => {
    const turns = {}, spots = st.look.map((_, j) => { const a = (j + 0.5) * Math.PI / 6; return [-190 * Math.sin(a), 190 * Math.cos(a)]; });
    // lebka se otáčí pořád týmž směrem; now = 0 hledí ven, 1 dovnitř
    const turn = (j, ms = 360) => { st.look[j] ^= 1; const from = st.now[j] % 2, goal = st.look[j] ? 1 : 2, end = from >= 1 && goal === 1 ? 3 : goal, my = turns[j] = (turns[j] || 0) + 1; return stage.tween(ms, (q) => { if (!alive || turns[j] !== my) return; st.now[j] = q < 1 ? from + (end - from) * q : st.look[j]; stage.arrange(i); }, quad); };
    // přímo zasažená lebka, jinak ta nejbližší do vzdálenosti prstu
    const skullAt = (e) => { const [x, y] = at(e), h = stage.hit(x, y, (n) => /^kr_(lebka|kad)/.test(n)); if (h && h !== GOAL) return +h.slice(8); let best = -1, d = 34; spots.forEach(([X, Z], j) => { const p = px(V(X, FLOOR - 26, MID + Z)), r = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (r < d) { d = r; best = j; } }); return best; };

    // Víko se zvedne, uhlík zapadne dovnitř, okénka se rozžhaví a ze střechy se vyvalí dým. Pak udeří hrom, rozhoří se svíce
    // a lebky na podlaze se jedna po druhé otočí od kamene k hráči.
    async function play({ dlg, art, from, near, pause }) {
      shown = 'dym'; sfx.chain(0);
      if (calm) { sfx.kindle(); stage.dress(i, 'dym'); await pause(500); return; }
      const cup = px(V(0, FLOOR - st.up - 100, MID)), x = cup.x - from.left - from.width * 0.41, y = cup.y - from.top - from.height * 0.63; // střed uhlíku, ne kleští
      st.look = st.look.map(() => 1); st.now = [...st.look];
      to({ lid: 74 }, 700);
      await pause(720);
      await fly(dlg, art, from, [[0, 0, 1, 0], [x * 0.6, Math.min(y, 0) - innerHeight * 0.16, 1.15, 0.55], [x, y, 0.4, 1]], 950, 'cubic-bezier(.4, 0, .5, 1)');
      sfx.kindle();
      to({ hot: 1 }, 600);
      await pause(650);
      to({ lid: 0 }, 700);
      sfx.lid(0.34);
      await pause(1100);
      // „a nastalo hromobití, hřmění, blesky a zemětřesení“
      sfx.thunder(0);
      st.heads = 1; dlg.classList.add('blesk');
      stage.tween(1400, (q) => { room().bolt = alive ? along(BOLT, q, lin) : 0; }, lin);
      stage.tween(820, (q) => { stage.cam.shake = alive ? 0.075 * (1 - q) : 0; }, lin, 90);
      await pause(1400);
      dlg.classList.remove('blesk');
      stage.mood(k, 'dym', 1300); candles();
      await pause(500);
      near(true);
      await pause(1000);
      for (const j of [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6]) { sfx.grind(); turn(j, 480); await pause(120); }
      await pause(1000);
      near(false);
    }
    // Lebky hledí správně. Hráč to musí poznat hned s posledním klepnutím: všem naráz zaplanou oči, od kamene přeběhne po podlaze
    // zlatá vlna a místnost se na okamžik rozzáří. Pak kadidelnice vyjede na řetězech výš a kámen pod ní klesá díl po dílu.
    async function open({ pause }) {
      shown = 'schody';
      if (calm) { sfx.stone(); stage.dress(i, 'schody'); await pause(500); return; }
      to({ eyes: 1 }, 260); [0, 7, 12].forEach((n, j) => sfx.spark(n, j * 0.07)); flash(0.32, 900); ring(V(0, FLOOR - 1.5, MID), 1.7, 5.4, 1, [1, 0.72, 0.28]);
      await pause(430); // poslední lebka se zatím dotočí
      sfx.stone();
      sfx.winch(2.2);
      to({ up: room().high }, 2300);
      await pause(250);
      stage.mood(k, 'schody', 1900);
      to({ sunk: room().deep }, 12 * 160, lin);
      for (let j = 0; j < 12; j++) { await pause(160); sfx.slab(j); }
      await pause(700);
    }
    // klepnutí na kadidelnici: rozhoupe se, zakroutí a řetězy cinknou
    const touch = () => { sfx.chain(0); if (!calm) drive(['swing', 'twist'], 5200, (t) => { st.swing = along(SWAY.map((v, j) => [j / (SWAY.length - 1), v]), t) * -Math.PI / 180; st.twist = 0.42 * Math.sin(t * 13) * (1 - t) ** 1.5; }, lin); };
    return {
      play, touch,
      live({ solve }) {
        return { tap(e, isClose) { // na lebky se dá sáhnout až zblízka
          if (!isClose || done) return false; const j = skullAt(e); if (j < 0) return false;
          sfx.press(0.7); turn(j); if (fits(st.look)) solve(open); return true;
        } };
      },
      glows: (to, e) => (to === GOAL ? GOAL : !close() ? 'kr_kamen' : done ? 'kr_kamen' : 'kr_lebka' + skullAt(e)), skullAt,
    };
  };

  // ---------- kaple ----------
  const chapel = () => {
    const h = room().heart;
    // Srdce vystoupí kuželem vzhůru, zmizí v něm a jako hořící hvězda spadne do relikviáře
    async function play({ dlg, art, from, near, pause }) {
      shown = 'ohen';
      if (calm) { sfx.ignis(0); sfx.heart(2, 0.5); stage.dress(i, 'ohen'); await pause(500); return; }
      const c = px(h), x = c.x - from.left - from.width / 2, rim = c.y - from.top - from.height / 2, top = -from.top - from.height * 1.6;
      sfx.heart(1);
      await fly(dlg, art, from, [[0, 0, 1, 0], [x * 0.75, rim * 0.55 - 40, 1.25, 0.45], [x, top, 0.7, 1]], 1100, 'cubic-bezier(.5, 0, .5, 1)');
      await pause(260);
      sfx.fall();
      let high = 250; while (high < 940 && px([h[0], h[1] + (high - 60) * D, h[2]]).y > 0) high += 30; // z místa, které hráč ještě nevidí
      st.fall = high; st.burn = 1; stage.mood(k, 'hvezda'); stage.arrange(i);
      await to({ fall: 0 }, 540, (t) => t ** 2.1);
      await pause(0);
      sfx.ignis(0);
      flash(0.85, 1000); stage.puff([h[0], h[1], h[2] + 0.4], { fr: k, kind: 1, s0: 1.4, s1: 6.5, life: 1.5, col: [1, 0.6, 0.22], a: 0.85, rise: 0 }); ring(V(0, FLOOR - 1.5, MID), 0.8, 9, 1.8, [1, 0.62, 0.24]);
      for (let j = 0; j < 14; j++) { const a = j / 14 * 6.283, r = 1.6 + (j % 3) * 0.7; stage.puff(h, { fr: k, kind: 5, s0: 0.2, s1: 0.05, life: 0.9 + (j % 4) * 0.16, col: [1, 0.7, 0.3], a: 1, rise: 1 + (j % 5) * 0.4, g: 2.6, drift: [Math.cos(a) * r, 0, Math.sin(a) * r * 0.7] }); }
      to({ wings: 1 }, 1500, (t) => along(UNFOLD, t), 100); stage.mood(k, 'ohen', 1300); candles();
      sfx.heart(3, 0.85);
      await pause(2600);
      // Místnost je vidět celá a pohled dojde blíž k zadní stěně: obraz Papeže se rozestoupí a za ním je schránka
      near(true);
      await pause(900);
      sfx.bolt();
      await pause(620);
      sfx.door(true); sfx.light(0.5);
      to({ open: 1 }, 1700, late);
      await pause(1500); // hráč zůstane stát u schránky, koruna je na dosah
    }
    // klepnutí na relikviář: studené zlato zazní, hořící srdce jednou udeří
    const touch = () => { if (!lit) { sfx.lid(0); return; } sfx.heart(1); if (!calm) drive(['knock'], 760, (t) => { st.knock = along(KNOCK, t); }, lin); };
    // Koruna na podušce: do ruky se bere kresbou zblízka (js/crown.js), která potřebuje vědět, kde a jak velká právě je
    let naps = 0; const nap = () => { const my = ++naps; stage.asleep = false; stage.need(); const step = () => { if (my !== naps || !st.held || !alive) return; if (!stage.settled) requestAnimationFrame(step); else stage.asleep = true; }; step(); }; // dokud má hráč korunu v ruce, místnost za ní stojí
    const small = { style: { get visibility() { return st.held ? 'hidden' : ''; }, set visibility(v) { if (!alive) return; st.held = v === 'hidden' ? 1 : 0; stage.asleep = false; stage.glow(null); stage.arrange(i); if (st.held) nap(); } },
      getBoundingClientRect() { const M = stage.things.ka_koruna.T, c = [M[12], M[13], M[14]], p = px(c), q = px([c[0] + 66 * D, c[1], c[2]]), w = 2 * Math.abs(q.x - p.x); return { left: p.x - w / 2, top: p.y - w / 2, width: w, height: w }; } };
    return {
      play, touch, nap,
      live({ dlg, near }) {
        const v = crownView({ dlg, calm, small, back: () => near(false) });
        return { rest() { if (lit) v.ready(); }, tap: () => { v.show(); return true; }, back: v.back, key: v.key, end: v.end, pose: v.pose }; // koruna se nakreslí dopředu; klepnutí ji pak odkudkoli zvedne hned
      },
      glows: (to) => to,
    };
  };

  const own = i ? chapel() : crypt();
  // svíčky se na dálku kryjí: platí ta, která je na obrazovce ukazateli nejblíž
  const candleAt = (e) => 'sv_' + room().flames.map((f) => { const p = px([f.p[0], f.p[1] - 0.12, f.p[2]]); return [Math.hypot(p.x - e.clientX, (p.y - e.clientY) * 0.8), f.w]; }).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  // co je pod ukazatelem: 'cil' = to, na co se použije předmět, 'vec' = to, co stojí za prohlédnutí, jinak jméno svíčky
  const hit = (e) => { const n = stage.hit(...at(e), (n) => n === GOAL || lit); if (n === GOAL) return 'cil'; if (n && n.startsWith('sv_')) return candleAt(e); return n || (!i && lit && !done && close() && own.skullAt(e) >= 0) ? 'vec' : null; };
  return {
    hand, hit,
    scene: { ...scene, play: own.play, touch: own.touch,
      live(o) {
        close = o.close; const life = own.live(o);
        return { ...life,
          sync(l, d) { lit = l; done = d; const v = i ? (l ? 'ohen' : 'tma') : d ? 'schody' : l ? 'dym' : 'noc'; if (v === shown) return; shown = v; stage.dress(i, v, 400); },
          end() { alive = false; if (life.end) life.end(); stage.asleep = false; stage.flash = stage.cam.shake = room().bolt = 0; stage.glow(null); stage.dress(i, view(), 600); }, // co hráč nestihl dokoukat, se za jeho zády dokončí
        };
      } },
    see(p) { seen = p; stage.flight = (stage.flight || 0) + 1; stage.enterRoom(k); Object.assign(stage, { free: shot(p), far: 1, res: 1, VP: null }); if (st.held) own.nap(); else stage.need(); },
    again() { if (alive && seen) this.see(seen); },
    hover(e) { const n = e && hit(e); stage.glow(!n || n.startsWith('sv_') ? null : own.glows(n === 'cil' ? GOAL : i ? 'ka_schranka' : 'kr_kamen', e), 0.24); return !!n; },
    wick(n) {
      const f = room().flames.find((q) => 'sv_' + q.w === n); if (!f) return; const out = !snuffed.has(f.w), a = f.on, my = f.turn = (f.turn || 0) + 1; if (out) { snuffed.add(f.w); sfx.snuff(); } else { snuffed.delete(f.w); sfx.kindle(); }
      stage.tween(out ? 160 : 420, (q) => { if (f.turn === my) f.on = mix(a, out ? 0 : 1, q); }); if (out && !calm) for (let j = 0; j < 7; j++) stage.puff([f.p[0], f.p[1] + 0.05, f.p[2]], { fr: k, kind: 0, life: 1.8, s0: 0.05, s1: 0.34, col: [0.72, 0.68, 0.62], a: 0.32, rise: 1.6, delay: j * 0.11 });
    },
  };
}
