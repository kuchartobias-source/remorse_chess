// Dvoje dveře v křížové chodbě. Chovají se jako dřív ty kreslené (js/door.js): bez klíče se jen zmáčkne klika a dveře zalomcují,
// s klíčem se odemknou, zůstanou pootevřené s klíčem v zámku a klepnutím se jimi vejde do místnosti (js/room.js).
import { chain, mul, rot, trans } from './mat.js?v=75';
import { DOOR, BEYOND } from './nave.js?v=75';
import { flyingKey } from '../items.js?v=75';
import { prepareEcho } from '../sound.js?v=75';

const RAD = Math.PI / 180, AJAR = 40, WIDER = 50, WIDE_OPEN = 82, REST = -25, PUSH = 1; // REST: jak pootočený klíč v odemčeném zámku zůstane
const SIDES = [{ open: 'leve', use: 'dym', axis: '27.4% 68.4%', turn: 45 }, { open: 'dvere', use: 'ohen', axis: '72.6% 68.4%', turn: -45 }];
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), smooth = (t) => t * t * (3 - 2 * t);
// průběh po úsečkách: [[čas v ms, hodnota], …]
const along = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + (v - u) * smooth((t - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };

export function makeDoors(stage, { quest, calmMotion, secret, sfx }) {
  const list = SIDES.map((s, i) => oneDoor(s, i));
  quest.onChange(() => { list.forEach((d) => d.changed()); stage.peeks([4]); });
  return { act: (i) => list[i].act(), hover: (i) => list.forEach((d, j) => d.lean(i === j)), paint: () => list.forEach((d) => d.look(true)) };

  function oneDoor(side, i) {
    const has = () => quest.has(side.open), now = { open: 0, lever: 0, turn: null, push: 0 }; let busy = false, goal = 0, over = false, glides = 0;
    const lockAt = (z) => { const { M, d } = stage.plan.doors[i], [x, y] = DOOR.lock; return chain(M, rot(-d * now.open * RAD, 0, 1, 0), trans(d * x, y, z)); };
    function paint() {
      const { M, d } = stage.plan.doors[i], [x, y] = DOOR.lock, L = mul(M, rot(-d * now.open * RAD, 0, 1, 0)), view = BEYOND[i].filter((v, j) => !j || quest.has(v)).pop(), set = (k, W) => { stage.things[k + i].W = W; };
      set('dvere', L); set('klika', chain(L, trans(d * x, y + 0.5, 0.2), rot(-d * now.lever * RAD, 0, 0, 1))); set('klic', chain(L, trans(d * x, y, 0.22 + now.push), rot(-d * (now.turn || 0) * RAD, 0, 0, 1)));
      stage.show('klic' + i, now.turn !== null); for (const v of BEYOND[i]) stage.show('za' + i + v, now.open > 0.5 && v === view); if (stage.room === 4) stage.sunDirty = true; stage.need();
    }
    // Pohyb křídla k cíli (najetí myší pootevřené dveře otevře o kousek víc)
    const glide = (ms = 320) => { const a = now.open, my = ++glides; if (calmMotion()) { now.open = goal; paint(); return; } const b = goal; stage.tween(ms, (k) => { if (my === glides && !busy) { now.open = a + (b - a) * k; paint(); } }); };
    const lean = (on) => { if (on === over) return; over = on; if (!has() || busy) return; goal = on ? WIDER : AJAR; glide(); };
    // Děj o více průbězích najednou: { open: [[ms, hodnota], …], … }
    const play = (tracks) => { const end = Math.max(...Object.values(tracks).map((p) => p[p.length - 1][0])); return stage.tween(end, (k) => { for (const [n, p] of Object.entries(tracks)) now[n] = along(p, k * end); paint(); }, (t) => t); };
    const look = (still = false, ms) => { goal = has() ? (over ? WIDER : AJAR) : 0; now.turn = has() ? REST : null; now.lever = now.push = 0; if (still || !goal || now.open < 1) { glides++; now.open = goal; } else if (now.open !== goal) glide(ms); paint(); if (has()) ready(); };
    // místnost se stáhne, jakmile do ní hráč může, a s ní se v klidu připraví i její ozvěna: po klepnutí už na nic čekat nemá
    const fetchRoom = () => import('../room.js?v=75').then((m) => m.load(side.open).then(() => m)); let asked = false;
    const ready = () => { if (asked) return; asked = true; fetchRoom().then(() => wait(1200)).then(() => (self.requestIdleCallback || setTimeout)(prepareEcho)).catch(() => { asked = false; }); };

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
      quest.set(side.open);
      if (!calm && unit) {
        const a = { left: r.left - v.x * unit, top: r.top - v.y * unit, width: 200 * unit }, c = stage.cv.getBoundingClientRect(), E = lockAt(0.22 + PUSH + 0.9), at = [E[12], E[13], E[14]], q = stage.screen(at), up = stage.screen([at[0], at[1] + 0.26, at[2]]), R = Math.hypot(up.x - q.x, up.y - q.y);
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
    async function enter() {
      busy = true;
      const swung = calmMotion() ? null : play({ open: [[0, now.open], [120, WIDE_OPEN]] }); // křídlo se rozevře hned, i kdyby se místnost teprve stahovala
      // tma se rozroste z otvoru dveří; js/room.js počítá s rozměry kreslených dveří i se zárubní
      const { M, d } = stage.plan.doors[i], c = stage.cv.getBoundingClientRect(), p = (x, y) => stage.screen([M[12] + d * x, M[13] + y, M[14]]), a = p(0, 0), b = p(DOOR.r * 2, 0), t = p(DOOR.r, DOOR.h + DOOR.r), w = Math.abs(b.x - a.x) / 0.75, h = (a.y - t.y) / 0.936, x = c.left + (a.x + b.x - w) / 2, bottom = c.top + a.y, box = { left: x, right: x + w, width: w, height: h, top: bottom - h, bottom };
      try { const m = await fetchRoom(); setTimeout(() => { const r = document.querySelector('dialog.room[open]'); if (!r) return; stage.asleep = true; r.addEventListener('close', () => { stage.asleep = false; stage.need(); }); }, 1600); // pod místností se bazilika nekreslí
        await m.enter({ id: side.open, quest, calmMotion, door: { getBoundingClientRect: () => box }, swung, secret }); } catch (e) { console.warn('Místnost se nestáhla:', e); }
      busy = false; look(false, 520); // křídlo se za hráčem zvolna přivře a hned na něj jde zase klepnout
    }
    return { lean, look, changed() { if (busy) paint(); else look(); }, act() { if (busy) return; if (has()) enter(); else if (quest.has('klice')) unlockIt(); else locked(); } };
  }
}
