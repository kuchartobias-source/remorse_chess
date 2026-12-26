// Schizma – místnosti za dveřmi: rozhlížení, předměty v ruce, příchod a odchod. Co v které místnosti je,
// kreslí js/chapel.js (vpravo, zlatý klíč) a js/crypt.js (vlevo, stříbrný klíč).
import { sheet } from './puzzle.js?v=71';
import { sfx, unlock, tap, echo } from './sound.js?v=71';
import { F, wait } from './space.js?v=71';

const SCENES = { dvere: () => import('./chapel.js?v=71'), leve: () => import('./crypt.js?v=71') };
const NAMES = { uhlik: 'Žhavý uhlík', srdce: 'Hořící srdce' };
export const load = (id) => Promise.all([sheet('room'), SCENES[id]()]).then(([, m]) => m.scene);

export async function enter({ id, quest, calmMotion, door }) {
  const scene = await load(id), calm = calmMotion(), dlg = document.createElement('dialog');
  dlg.className = 'room ' + scene.cls;
  dlg.setAttribute('aria-label', 'Místnost');
  dlg.innerHTML = `${scene.defs}<div class="r-stage" tabindex="-1" autofocus>${scene.build().map((part) => `<div class="r-world">${part}</div>`).join('')}</div>
    <button type="button" class="btn small r-zpet">Zpět</button><div class="r-ruka"></div>`;
  document.body.appendChild(dlg);
  const worlds = dlg.querySelectorAll('.r-world'), hand = dlg.querySelector('.r-ruka'), stage = dlg.querySelector('.r-stage'), aimAt = dlg.querySelector(scene.target);
  // Co se v místnosti kreslí podle místa, kde má hráč oko, a na co se v ní dá klepat, si vede každá sama (scene.live)
  const life = scene.live({ dlg, stage, calm, near: (on) => near(on), solve: (part) => run(part, scene.done) });

  // ---------- pohled ----------
  // Místnost a to, co stojí před ní, jsou dvě vrstvy se stejným pohledem: řadit do hloubky se pak musí jen v každé zvlášť.
  // Zadní stěna má na výšku i na šířku vždycky stejné místo v okně; zbytek místnosti se rozkládá kolem ní.
  // V úzkém okně boční stěny vidět nejsou, a tak se tam hráč může otočit dál.
  const NEAR = { reach: scene.near.z, z: 0, y: scene.near.y || 0, tilt: scene.near.tilt || 0 };
  let turn = 5.5, tip = 3;
  const fit = () => {
    const s = Math.max(Math.min(innerHeight / 900, innerWidth / 560), innerWidth / 2300), half = (Math.atan(innerWidth / 2 / s / F) * 180) / Math.PI;
    dlg.style.setProperty('--s', s.toFixed(4));
    turn = Math.max(5.5, Math.min(26, 46 - half));
    NEAR.z = NEAR.reach(innerWidth / 2 / s); // jak blízko se dá přijít, aby se to vešlo i do úzkého okna
    tip = turn > 12 ? 7 : 3;
  };
  fit();
  const cur = { x: calm || turn < 12 ? 0 : id === 'leve' ? 0.6 : -0.6, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 }; // z: o kolik hráč popošel dopředu (díl z cesty)
  let walk0 = 0, from0 = 0, raf = 0, last = 0, there = false, busy = false, open = true, slow = performance.now() + 3200; // při příchodu se pohled v úzkém okně pomalu stočí na střed
  const draw = (t) => {
    const k = calm ? 1 : 1 - Math.exp(-Math.min(60, t - (last || t - 16)) / (t < slow ? 620 : 170));
    last = t;
    let far = 0;
    for (const n of ['x', 'y']) { const d = to[n] - cur[n]; cur[n] += d * k; far = Math.max(far, Math.abs(d)); }
    if (cur.z !== to.z) { const at = calm ? 1 : Math.min(1, (t - walk0) / 2600); cur.z = at < 1 ? from0 + (to.z - from0) * at * at * (3 - 2 * at) : to.z; far = 1; }
    const calmer = 1 - 0.55 * cur.z; // zblízka se pohled za ukazatelem stáčí méně, aby se dalo dobře mířit
    const view = `translateZ(${F}px) rotateX(${(-cur.y * tip * calmer - cur.z * NEAR.tilt).toFixed(3)}deg) rotateY(${(cur.x * turn * calmer).toFixed(3)}deg) translate3d(${(-cur.x * 42).toFixed(2)}px, ${(-cur.y * 16 + cur.z * NEAR.y).toFixed(2)}px, ${(cur.z * NEAR.z - F).toFixed(2)}px)`;
    for (const w of worlds) w.style.transform = view;
    life.eye([cur.x * 42, cur.y * 16 - cur.z * NEAR.y, F - cur.z * NEAR.z]);
    if (there && cur.z > 0.9) { there = false; if (life.arrived && !busy) life.arrived(); }
    raf = far > 0.002 ? requestAnimationFrame(draw) : (last = 0);
  };
  // popojít k tomu, co se otevřelo, a naklonit se nad to, nebo zase zpátky
  const near = (on) => { if (to.z === +on) return; to.z = +on; there = on; from0 = cur.z; walk0 = performance.now(); if (!raf) raf = requestAnimationFrame(draw); };
  const aim = (x, y) => {
    to.x = Math.max(-1, Math.min(1, x)); to.y = Math.max(-1, Math.min(1, y));
    slow = 0;
    if (!raf) raf = requestAnimationFrame(draw);
  };
  // myš: pohled jde za ukazatelem; prst: pohled se táhne
  let grab = null;
  dlg.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') grab = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: to.x, ty: to.y }; });
  dlg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { if (!calm) aim((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); } else if (grab && grab.id === e.pointerId) aim(grab.tx - ((e.clientX - grab.x) / innerWidth) * 2.2, grab.ty - ((e.clientY - grab.y) / innerHeight) * 2.2);
  });
  for (const ev of ['pointerup', 'pointercancel']) dlg.addEventListener(ev, () => { grab = null; });
  const KEYS = { ArrowLeft: [-0.34, 0], ArrowRight: [0.34, 0], ArrowUp: [0, -0.34], ArrowDown: [0, 0.34] };
  dlg.addEventListener('keydown', (e) => { const k = KEYS[e.key]; if (k) { e.preventDefault(); if (!(life.key && life.key(k))) aim(to.x + k[0], to.y + k[1]); } });
  draw(performance.now());

  // ---------- co má hráč v ruce ----------
  const look = () => {
    if (!busy) { // v každém ději se třídy a kresby mění postupně samy
      const lit = quest.has(scene.use), done = !!scene.done && quest.has(scene.done);
      dlg.classList.toggle('hori', lit); dlg.classList.toggle('hotovo', done);
      life.sync(lit, done);
    }
    hand.innerHTML = quest.inHand().map((k) => (k === 'klice' ? `<span data-t="${k}">${quest.art(k)}</span>` : `<button type="button" data-t="${k}" aria-label="${NAMES[k]}">${quest.art(k)}</button>`)).join('');
  };
  // Děj, během kterého se nedá klepat. Co se jím změní (id), se uloží hned, ne až po animaci.
  const pause = async (ms) => { await wait(ms); if (!open) throw 0; }; // kdo mezitím odešel, tomu už nic nehraje
  async function run(part, save, more) {
    busy = true;
    quest.set(save);
    await part({ dlg, stage, calm, near, pause, life, light: () => dlg.classList.add('hori'), ...more }).catch(() => {});
    busy = false;
    look();
  }
  // Správný předmět rozsvítí místnost. Jiný se v ruce jen zatřese.
  function use(k) {
    const b = hand.querySelector(`button[data-t="${k}"]`);
    if (busy || !b) return;
    if (k !== scene.item || quest.has(scene.use)) {
      sfx.press(0.55);
      if (!calm) b.animate([0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340 });
      return;
    }
    run(scene.play, scene.use, { target: aimAt, art: quest.art(k), from: b.getBoundingClientRect() });
  }
  tap(hand, (e) => { const b = e.target.closest('button[data-t]'); if (b) use(b.dataset.t); });
  tap(aimAt, () => { if (busy) return; if (hand.querySelector(`button[data-t="${scene.item}"]`)) use(scene.item); else scene.touch({ dlg, calm, life, lit: quest.has(scene.use) }); });
  // první klepnutí na to, co stojí za prohlédnutí, dovede hráče k němu; tam si klepnutí může místnost vzít sama
  for (const el of dlg.querySelectorAll(scene.near.sel)) tap(el, (e) => { if (!busy && quest.has(scene.use) && !(life.tap && to.z && life.tap(e))) { sfx.steps(2, 0.5); near(!to.z); } });

  // ---------- příchod a odchod ----------
  let leave;
  const left = new Promise((r) => { leave = r; });
  const go = () => {
    if (!open) return;
    open = false;
    if (history.state && history.state.mistnost) history.back(); // tlačítko Zpět v prohlížeči a Esc dělají totéž
    leave();
  };
  const off = quest.onChange(() => { look(); if (!quest.has(id)) go(); });
  look();
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (!(life.back && life.back())) go(); });
  dlg.addEventListener('close', go);
  tap(dlg.querySelector('.r-zpet'), go);
  addEventListener('resize', fit);
  addEventListener('popstate', go);
  history.pushState({ mistnost: 1 }, '');
  unlock();
  echo(true);
  sfx.steps(4, 0.42);
  dlg.showModal();
  // průchod dveřmi: otvor portálu se roztáhne přes celé okno
  const r = door && door.getBoundingClientRect(), side = r ? r.width * 0.125 : 0;
  const hole = r && r.width ? `inset(${Math.max(0, r.top + r.height * 0.064)}px ${Math.max(0, innerWidth - r.right + side)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left + side)}px round ${r.width * 0.375}px ${r.width * 0.375}px 0 0)` : 'inset(50%)';
  const walk = (back) => {
    const f = calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ clipPath: hole, opacity: 0.2 }, { clipPath: hole, opacity: 1, offset: 0.25 }, { clipPath: 'inset(0px round 0px)', opacity: 1 }];
    const s = calm ? null : stage.animate([{ transform: 'scale(calc(var(--s) * .72))' }, { transform: 'scale(var(--s))' }], { duration: 1500, easing: 'cubic-bezier(.3, 0, .2, 1)', direction: back ? 'reverse' : 'normal' });
    const a = dlg.animate(f, { duration: calm ? 250 : back ? 700 : 1300, easing: 'cubic-bezier(.5, 0, .2, 1)', direction: back ? 'reverse' : 'normal', fill: 'both' });
    return a.finished.then(() => { a.cancel(); if (s && back) s.cancel(); }).catch(() => {});
  };
  await walk(false);
  await left;
  off();
  sfx.steps(2, 0.4);
  await walk(true);
  cancelAnimationFrame(raf);
  removeEventListener('resize', fit);
  removeEventListener('popstate', go);
  dlg.close();
  dlg.remove();
  echo(false);
}
