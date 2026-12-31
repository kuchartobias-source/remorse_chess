// Dvoje dveře v čele bočních lodí. Bez klíče se jen zmáčkne klika a dveře zalomcují, s klíčem se odemknou a zůstanou pootevřené s klíčem v zámku.
// Škvírou je vidět místnost za nimi (js/lateran/behind.js). Klepnutím do ní hráč vejde: projde dveřmi a zůstane v ní, dokud se nevrátí (js/lateran/inside.js, řízení js/room.js).
import { chain, mul, rot, trans } from './mat.js?v=79';
import { DOOR, DRAWN, FY } from './nave.js?v=79';
import { flyingKey } from '../items.js?v=79';
import { prepareEcho } from '../sound.js?v=79';
import { F, FLOOR } from '../space.js?v=79';

const RAD = Math.PI / 180, AJAR = 40, WIDER = 50, WIDE_OPEN = 82, REST = -25, PUSH = 1; // REST: jak pootočený klíč v odemčeném zámku zůstane
const SIDES = [{ open: 'leve', use: 'dym', axis: '27.4% 68.4%', turn: 45 }, { open: 'dvere', use: 'ohen', axis: '72.6% 68.4%', turn: -45 }];
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), smooth = (t) => t * t * (3 - 2 * t);
// průběh po úsečkách: [[čas v ms, hodnota], …]
const along = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + (v - u) * smooth((t - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };

// home(): kam se hráč z místnosti vrátí; hand: jak vypadá tlačítko zpět; back(): hráč už zase stojí venku
export function makeDoors(stage, { quest, calmMotion, secret, sfx, home, hand, back }) {
  const list = SIDES.map((s, i) => oneDoor(s, i));
  quest.onChange(() => list.forEach((d) => d.changed()));
  return { act: (i) => list[i].act(), opened: (i) => quest.has(SIDES[i].open), get walking() { return list.some((d) => d.walking); }, hover: (i) => list.forEach((d, j) => d.lean(i === j)), paint: () => list.forEach((d) => d.look(true)), refit: () => list.forEach((d) => d.refit()) };

  function oneDoor(side, i) {
    const has = () => quest.has(side.open), now = { open: 0, lever: 0, turn: null, push: 0 }; let busy = false, walking = false, goal = 0, over = false, glides = 0, scene = null, inside = null, world = null; // world: místnost, ve které hráč právě stojí
    const lockAt = (z) => { const { M, d } = stage.plan.doors[i], [x, y] = DOOR.lock; return chain(M, rot(-d * now.open * RAD, 0, 1, 0), trans(d * x, y, z)); };
    function paint() {
      const { M, d } = stage.plan.doors[i], [x, y] = DOOR.lock, L = mul(M, rot(-d * now.open * RAD, 0, 1, 0)), set = (k, W) => { stage.things[k + i].W = W; };
      set('dvere', L); set('klika', chain(L, trans(d * x, y + 0.5, 0.2), rot(-d * now.lever * RAD, 0, 0, 1))); set('klic', chain(L, trans(d * x, y, 0.22 + now.push), rot(-d * (now.turn || 0) * RAD, 0, 0, 1)));
      stage.show('klic' + i, now.turn !== null); stage.ajar[3 + i] = now.open; stage.sunOld.add(0); stage.need();
    }
    // Pohyb křídla k cíli (najetí myší pootevřené dveře otevře o kousek víc)
    const glide = (ms = 320) => { const a = now.open, my = ++glides; if (calmMotion()) { now.open = goal; paint(); return; } const b = goal; stage.tween(ms, (k) => { if (my === glides && !busy) { now.open = a + (b - a) * k; paint(); } }); };
    const lean = (on) => { if (on === over) return; over = on; if (!has() || busy) return; goal = on ? WIDER : AJAR; glide(); };
    // Děj o více průbězích najednou: { open: [[ms, hodnota], …], … }
    const play = (tracks) => { const end = Math.max(...Object.values(tracks).map((p) => p[p.length - 1][0])); return stage.tween(end, (k) => { for (const [n, p] of Object.entries(tracks)) now[n] = along(p, k * end); paint(); }, (t) => t); };
    const look = (still = false, ms) => { goal = has() ? (over ? WIDER : AJAR) : 0; now.turn = has() ? REST : null; now.lever = now.push = 0; if (still || !goal || now.open < 1) { glides++; now.open = goal; } else if (now.open !== goal) glide(ms); paint(); if (has()) ready(); };
    // místnost se stáhne, jakmile do ní hráč může, a s ní se v klidu připraví i její ozvěna: po klepnutí už na nic čekat nemá
    const fetchRoom = () => Promise.all([import('../room.js?v=79'), import('./inside.js?v=79')]).then(([m, n]) => m.load(side.open).then((q) => { scene = q; inside = n.inside; return m; })); let asked = false;
    const ready = () => { fresh().catch(() => {}); if (asked) return; asked = true; fetchRoom().then(() => wait(1200)).then(() => (self.requestIdleCallback || setTimeout)(prepareEcho)).catch(() => { asked = false; }); };
    // Jak to za dveřmi právě vypadá. Místnost se postaví jednou a znovu, jen když se v ní něco změnilo.
    const view = () => (i ? (quest.has('ohen') ? 'ohen' : 'tma') : quest.has('schody') ? 'schody' : quest.has('dym') ? 'dym' : 'noc'); let built = null, job = null;
    const fresh = () => { const v = view(); if (v === built) return job; built = v; job = stage.behind(i, v); job.catch(() => { built = null; }); return job; };
    // Tentýž pohled, jaký má kreslená místnost (js/room.js: pose), ale v prostoru baziliky
    const asDrawn = (p) => { const e = [p.eye[0] * DRAWN, FY + (FLOOR - p.eye[1]) * DRAWN, p.eye[2] * DRAWN], c = Math.cos(p.pitch), d = [Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c]; return { eye: stage.out(3 + i, e), at: stage.out(3 + i, e.map((v, j) => v + d[j] * 8)), fov: 2 * Math.atan(stage.h / 2 / p.s / F), sx: 0, sy: 0, near: 0.4 }; };

    // Zamčeno: klika se zmáčkne a dveře třikrát narazí na závoru (stejné časy má sfx.rattle)
    async function locked() {
      busy = true; sfx.rattle();
      if (calmMotion()) { now.lever = -32; paint(); await wait(780); now.lever = 0; paint(); }
      else await play({ lever: [[0, 0], [86, -34], [640, -34], [702, -6], [780, 0]], open: [[0, 0], [101, 0], [133, 3], [187, 0], [250, 0], [281, 3.8], [343, 0], [413, 0], [445, 2.4], [515, 0]] });
      busy = false;
    }
    // Klíč vyletí z rohu, natočí se k zámku, zasune se, dvakrát se otočí a dveře se pootevřou. Uloží se to hned, ne až po animaci.
    async function unlockIt() {
      busy = true;
      const calm = calmMotion(), from = document.querySelector('.bag [data-t="klice"] svg'), r = from && from.getBoundingClientRect(), v = from && from.viewBox.baseVal, unit = r ? r.width / v.width : 0;
      quest.set(side.open); ready();
      if (!calm && unit) {
        const a = { left: r.left - v.x * unit, top: r.top - v.y * unit, width: 200 * unit }, c = stage.cv.getBoundingClientRect(), E = mul(stage.F[0], lockAt(0.22 + PUSH + 0.9)), at = [E[12], E[13], E[14]], q = stage.screen(at), up = stage.screen([at[0], at[1] + 0.26 * E[5], at[2]]), R = Math.hypot(up.x - q.x, up.y - q.y);
        const fly = document.createElement('div'), [bx, by] = side.axis.split(' ').map((x) => parseFloat(x) / 100); fly.className = 'bag-fly'; fly.innerHTML = flyingKey(i === 0);
        fly.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;transform-origin:${side.axis}`; document.body.appendChild(fly); sfx.jingle(0);
        const move = `translate(${c.left + q.x - a.left - a.width * bx}px, ${c.top + q.y - a.top - a.width * 0.96 * by}px)`, end = `rotate(${side.turn}deg) scale(${2 * R / (a.width * 0.28)})`; // oko má na znaku poloměr 28 z 200
        try { await fly.animate([{ transform: 'translate(0px, 0px) scaleX(1) rotate(0deg) scale(1)' }, { transform: `${move} scaleX(1) ${end}`, offset: 0.74 }, { transform: `${move} scaleX(.3) ${end}` }], { duration: 1200, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'forwards' }).finished; } catch (e) { /* bez animace je klíč v zámku rovnou */ }
        now.turn = 0; now.push = PUSH; paint(); fly.remove();
      }
      sfx.bolt();
      if (calm) { now.turn = REST; paint(); await wait(300); } else await play({ push: [[0, now.push], [250, 0]], turn: [[0, 0], [300, 0], [520, 180], [720, 180], [945, 360], [1060, 360], [1350, 360 + REST]] });
      now.turn = REST; sfx.door(true); if (calm) { look(); await wait(60); } else await play({ open: [[0, 0], [1450, AJAR]] });
      busy = false; look();
    }
    // Křídlo se rozevře, hráč projde dveřmi a zastaví se tam, odkud je místnost nakreslená. Ven jde stejnou cestou pozpátku a křídlo se za ním přivře.
    async function enter() {
      busy = walking = true; const calm = calmMotion(), wide = play({ open: [[0, now.open], [640, WIDE_OPEN]] }), done = async () => { while (stage.room === 3 + i) await wait(60); busy = walking = false; look(false, 620); back(); }; let m, out = null;
      // Zpět v prohlížeči a Esc fungují už cestou: hráč se otočí a vrátí se
      const turn = () => { out = stage.pass(0, home(), calm ? 0 : 1100); }, esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); history.back(); } }, listen = (f) => { f('popstate', turn); f('keydown', esc); }, stay = async () => { listen(removeEventListener); if (!out && history.state && history.state.mistnost) history.back(); await (out || stage.pass(0, home(), 0)); await wide; done(); };
      history.pushState({ mistnost: 1 }, ''); listen(addEventListener);
      try { m = await fetchRoom(); await fresh(); } catch (e) { console.warn('Místnost se nestáhla:', e); stay(); return; }
      if (!out) { sfx.steps(4, 0.4); await stage.pass(3 + i, asDrawn(m.pose({ x: 0, y: 0, z: 0 }, m.lens())), calm ? 0 : 1700); } if (out || stage.room !== 3 + i) { stay(); return; } listen(removeEventListener);
      const html = document.documentElement; world = inside(stage, i, { scene, hand, shot: asDrawn, view }); html.classList.add('lat-uvnitr');
      try { await m.enter({ id: side.open, quest, calmMotion, secret, world }); } catch (e) { console.warn('Místnost se neotevřela:', e); stage.asleep = false; }
      world = null; html.classList.remove('lat-uvnitr'); sfx.steps(4, 0.36); if (now.open < WIDE_OPEN) play({ open: [[0, now.open], [300, WIDE_OPEN]] }); // po otočení telefonu stojí křídlo zase přivřené
      await stage.pass(0, home(), calm ? 0 : 1500); done();
    }
    return { lean, look, refit() { if (world) world.again(); }, get walking() { return walking; }, changed() { if (busy) paint(); else look(); }, act() { if (busy) return; if (has()) enter(); else if (quest.has('klice')) unlockIt(); else locked(); } };
  }
}
