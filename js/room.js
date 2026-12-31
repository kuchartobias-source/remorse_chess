// Schizma – místnosti za dveřmi: rozhlížení, předměty v ruce, příchod a odchod. Co v které místnosti je,
// kreslí js/chapel.js (vpravo, zlatý klíč) a js/crypt.js (vlevo, stříbrný klíč).
import { sheet } from './puzzle.js?v=81';
import { sfx, unlock, tap, echo } from './sound.js?v=81';
import { ribbon } from './ribbon.js?v=81';
import { F, wait, projector, snuffed } from './space.js?v=81';

const SCENES = { dvere: () => import('./chapel.js?v=81'), leve: () => import('./crypt.js?v=81') };
const NAMES = { uhlik: 'Žhavý uhlík', srdce: 'Hořící srdce' };
const RAD = Math.PI / 180, WALK = 1100; // za jak dlouho se dojde k tomu, co stojí za prohlédnutí
// Odkud a kam se hráč dívá; cur = { x, y: kam míří, z: o kolik popošel dopředu }. Stejný výpočet potřebuje i 3D bazilika (js/lateran/doors.js), aby se obě podoby místnosti kryly.
export const lens = () => {
  const s = Math.max(Math.min(innerHeight / 900, innerWidth / 560), innerWidth / 2300), half = (Math.atan(innerWidth / 2 / s / F) * 180) / Math.PI, turn = Math.max(5.5, Math.min(26, 46 - half));
  return { s, turn, tip: turn > 12 ? 7 : 3 };
};
export const pose = (cur, { s, turn, tip }, near = { y: 0, z: 0, tilt: 0 }) => {
  const calmer = 1 - 0.55 * cur.z; // zblízka se pohled za ukazatelem stáčí méně, aby se dalo dobře mířit
  return { s, eye: [cur.x * 42, cur.y * 16 - cur.z * near.y, F - cur.z * near.z], pitch: (-cur.y * tip * calmer - cur.z * near.tilt) * RAD, yaw: cur.x * turn * calmer * RAD };
};
export const load = (id) => Promise.all([sheet('room'), SCENES[id]()]).then(([, m]) => m.scene);

// ---------- průchod dveřmi ----------
// Z otvoru dveří se přes celé okno rozroste tma. V ní se místnost v klidu připraví a teprve hotová se objeví. Hýbe se přitom
// jen jednobarevná plocha: kdyby se zvětšovala sama místnost, musela by se při tom pořád dokola kreslit celá znovu.
// Snímek je odevzdaný, ale grafická karta ho může ještě dlouho kreslit. Hotová je, až když snímky chodí zase pravidelně.
async function drawn(limit = 1500) {
  const t0 = performance.now();
  for (let n = 0, calm = 0, last = t0; calm < 3 && last - t0 < limit; n++) {
    await new Promise(requestAnimationFrame);
    const t = performance.now();
    calm = n > 3 && t - last < 30 ? calm + 1 : 0;
    last = t;
  }
}
function dark(door, back) {
  const r = door ? door.getBoundingClientRect() : { width: 0 };
  if (!r.width) return { done: Promise.resolve(), drop() {} };
  const w = r.width * 0.75, h = r.height * 0.936, body = h - w / 2, x = r.left + r.width / 2, y = r.bottom - body / 2, el = document.createElement('i'); // otvor: obdélník vysoký body a nad ním půlkruh
  el.className = 'r-tma';
  el.style.cssText = `left:${x - w / 2}px;top:${r.bottom - h}px;width:${w}px;height:${h}px;border-radius:${w / 2}px ${w / 2}px 0 0;transform-origin:50% ${h - body / 2}px`;
  document.body.appendChild(el);
  const o = { duration: back ? 280 : 310, fill: 'both', direction: back ? 'reverse' : 'normal' }, k = 2.1 * Math.max(x / w, (innerWidth - x) / w, y / body, (innerHeight - y) / body); // obdélník musí dosáhnout i do nejvzdálenějšího rohu
  el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.18 }, { opacity: 1, offset: 0.45 }, { opacity: 1 }], o);
  const a = el.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})` }], { ...o, easing: 'cubic-bezier(.6, 0, .85, .4)' });
  return { done: a.finished.catch(() => {}), drop: () => el.remove() };
}

// swung: až se křídlo rozevře dokořán (js/door.js); vrátí se, jakmile je hráč zase venku
// world: v nové bazilice místnost doopravdy stojí (js/lateran/inside.js) a hráč už v ní je. Nic se tu pak nekreslí: místnosti se jen říká, odkud se hráč dívá, a ona řekne, na co klepl.
export async function enter({ id, quest, calmMotion, door, swung, secret = () => {}, world = null }) {
  const scene = world ? world.scene : await load(id), calm = calmMotion(), way = calm || world ? null : dark(door), dlg = document.createElement('dialog');
  unlock();
  echo(true);
  if (!world) sfx.steps(3, 0.34);
  await swung; // skládání místnosti by křídlo zadrhlo, tmě nevadí
  dlg.className = 'room ' + (world ? 'doopravdy' : scene.cls);
  dlg.setAttribute('aria-label', 'Místnost');
  dlg.innerHTML = world ? `<div class="r-stage" tabindex="-1" autofocus></div><button type="button" class="r-zpet prst" aria-label="Zpět">${world.hand}</button><div class="r-ruka"></div><i class="r-blesk"></i>`
    : `${scene.defs}<div class="r-stage" tabindex="-1" autofocus>${scene.build()}</div><button type="button" class="btn small r-zpet">Zpět</button><div class="r-ruka"></div><i class="r-opona"></i>`;
  document.body.appendChild(dlg);
  const hand = dlg.querySelector('.r-ruka'), stage = dlg.querySelector('.r-stage'), aimAt = world ? null : dlg.querySelector(scene.target), project = world ? null : projector(stage);
  // Co se v místnosti kreslí podle místa, kde má hráč oko, a na co se v ní dá klepat, si vede každá sama (scene.live)
  const life = scene.live({ dlg, stage, calm, near: (on) => near(on), close: () => !!to.z, solve: (part) => run(part, scene.done) });

  // ---------- pohled ----------
  // Zadní stěna má na výšku i na šířku vždycky stejné místo v okně; zbytek místnosti se rozkládá kolem ní.
  // V úzkém okně boční stěny vidět nejsou, a tak se tam hráč může otočit dál.
  const NEAR = { reach: scene.near.z, z: 0, y: scene.near.y || 0, tilt: scene.near.tilt || 0 };
  let glass;
  const fit = () => {
    glass = lens();
    dlg.style.setProperty('--s', glass.s.toFixed(4));
    NEAR.z = NEAR.reach(innerWidth / 2 / glass.s); // jak blízko se dá přijít, aby se to vešlo i do úzkého okna
    if (project) project.fit(glass.s, glass.tip * RAD, glass.turn * RAD);
  };
  fit();
  const cur = dlg.view = { x: calm || world || glass.turn < 12 ? 0 : id === 'leve' ? 0.6 : -0.6, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 }; // z: o kolik hráč popošel dopředu (díl z cesty)
  let walk0 = 0, from0 = 0, raf = 0, last = 0, busy = false, open = true, slow = Infinity; // při příchodu se pohled v úzkém okně pomalu stočí na střed, ale až po otevření opony
  const draw = (t) => {
    const k = calm ? 1 : 1 - Math.exp(-Math.max(0, Math.min(60, t - (last || t - 16))) / (t < slow ? 620 : 170)); // snímek po dlouhé práci může mít razítko i z minulosti
    last = t;
    let far = 0;
    for (const n of ['x', 'y']) { const d = to[n] - cur[n]; cur[n] += d * k; far = Math.max(far, Math.abs(d)); }
    if (cur.z !== to.z) { const at = calm ? 1 : Math.min(1, (t - walk0) / WALK); cur.z = at < 1 ? from0 + (to.z - from0) * at * at * (3 - 2 * at) : to.z; far = 1; }
    const p = pose(cur, glass, NEAR);
    if (world) world.see(p); else { project(p.pitch, p.yaw, p.eye); life.eye(p.eye); }
    raf = far > 0.002 && slow < Infinity ? requestAnimationFrame(draw) : (last = 0);
  };
  // popojít k tomu, co se otevřelo, a naklonit se nad to, nebo zase zpátky
  const move = () => { if (!raf && slow < Infinity) raf = requestAnimationFrame(draw); };
  const near = (on) => { if (to.z === +on) return; to.z = +on; from0 = cur.z; walk0 = performance.now(); move(); if (!busy) tell(on); };
  const aim = (x, y) => {
    to.x = Math.max(-1, Math.min(1, x)); to.y = Math.max(-1, Math.min(1, y));
    if (slow < Infinity) slow = 0;
    move();
  };
  const resize = () => { fit(); if (!raf) draw(performance.now()); };
  // myš: pohled jde za ukazatelem; prst: pohled se táhne
  let grab = null, drift = 0; // drift: jak daleko prst od položení ujel
  dlg.addEventListener('pointerdown', (e) => { drift = 0; if (e.pointerType !== 'mouse') grab = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: to.x, ty: to.y }; });
  dlg.addEventListener('pointermove', (e) => {
    if (world && e.pointerType === 'mouse') { const on = world.hover(!busy && !e.target.closest('button') ? e : null); dlg.style.cursor = on ? 'pointer' : ''; }
    if (e.pointerType === 'mouse') { if (!calm) aim((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); } else if (grab && grab.id === e.pointerId) { drift = Math.max(drift, Math.hypot(e.clientX - grab.x, e.clientY - grab.y)); aim(grab.tx - ((e.clientX - grab.x) / innerWidth) * 2.2, grab.ty - ((e.clientY - grab.y) / innerHeight) * 2.2); }
  });
  for (const ev of ['pointerup', 'pointercancel']) dlg.addEventListener(ev, () => { grab = null; });
  const KEYS = { ArrowLeft: [-0.34, 0], ArrowRight: [0.34, 0], ArrowUp: [0, -0.34], ArrowDown: [0, 0.34] };
  dlg.addEventListener('keydown', (e) => { const k = KEYS[e.key]; if (k) { e.preventDefault(); if (!(life.key && life.key(k))) aim(to.x + k[0], to.y + k[1]); } });
  draw(performance.now());

  // ---------- kde cesta zatím končí ----------
  // Nápis se rozvine, jakmile se poslední věc v místnosti vyřeší, a pak už jen tehdy, když na ni hráč klepne.
  let roll = null;
  const tell = (on) => {
    if (!on) { if (roll) roll.up(); return; }
    if (!open || !scene.end || !quest.has(scene.done)) return;
    if (roll) { if (to.z) roll.low(); return; }
    roll = ribbon(dlg, scene.end.lines, { calm, low: !!to.z, gone: () => { roll = null; } }); // zblízka patří dolů, aby nezakryl to, k čemu hráč přišel
    secret(scene.end.merit, calm ? 0 : 1500);
  };

  // ---------- co má hráč v ruce ----------
  const look = () => {
    if (!busy) { // v každém ději se třídy a kresby mění postupně samy
      const lit = quest.has(scene.use), done = !!scene.done && quest.has(scene.done);
      dlg.classList.toggle('hori', lit); dlg.classList.toggle('hotovo', done);
      life.sync(lit, done);
    }
    hand.innerHTML = quest.inHand().map((k) => (k === 'klice' ? `<span data-t="${k}">${quest.art(k)}</span>` : `<button type="button" data-t="${k}" aria-label="${NAMES[k]}">${quest.art(k)}</button>`)).join('');
  };
  const rest = () => { if (life.rest) setTimeout(() => { if (open) life.rest(); }, 500); }; // místnost je v klidu: co bude hráč potřebovat za chvíli, se může připravit
  // Děj, během kterého se nedá klepat. Co se jím změní (id), se uloží hned, ne až po animaci.
  const pause = async (ms) => { await wait(ms); if (!open) throw 0; }; // kdo mezitím odešel, tomu už nic nehraje
  async function run(part, save, more) {
    busy = true;
    quest.set(save);
    await part({ dlg, stage, calm, near, pause, life, light: () => dlg.classList.add('hori'), ...more }).catch(() => {});
    busy = false;
    look();
    rest();
    if (save === scene.done) tell(true);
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
  const atGoal = () => { if (busy) return; if (hand.querySelector(`button[data-t="${scene.item}"]`)) use(scene.item); else scene.touch({ dlg, calm, life, lit: quest.has(scene.use) }); };
  // klepnutí na to, co stojí za prohlédnutí, si místnost může vzít sama; jinak hráče dovede k němu nebo zase zpátky
  const atThing = (e) => { if (busy || !quest.has(scene.use) || life.tap(e, !!to.z)) return; if (to.z && !roll && scene.end && quest.has(scene.done)) { tell(true); return; } sfx.steps(2, 0.42); near(!to.z); };
  if (world) tap(dlg, (e) => { if (busy || drift > 14 || e.target.closest('button, .r-ukaz')) return; const what = world.hit(e); if (what === 'cil') atGoal(); else if (what === 'vec') atThing(e); else if (what) world.wick(what); else if (to.z && scene.done && quest.has(scene.done)) { sfx.steps(2, 0.42); near(false); } });
  else { tap(aimAt, atGoal); for (const el of dlg.querySelectorAll(scene.near.sel)) tap(el, atThing); }

  // Svíčka se klepnutím sfoukne a dalším zase zapálí; život místnosti se přitom nemění
  for (const el of dlg.querySelectorAll('.r-fl[data-s]')) tap(el, () => {
    if (busy || !dlg.classList.contains('hori')) return;
    const id = el.dataset.s, out = !snuffed.has(id);
    if (out) snuffed.add(id); else snuffed.delete(id);
    el.classList.add('rukou'); el.classList.toggle('zhasla', out);
    if (out) sfx.snuff(); else sfx.kindle();
    if (life.wick) life.wick(el, out);
  });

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
  addEventListener('resize', resize);
  addEventListener('popstate', go);
  if (!(history.state && history.state.mistnost)) history.pushState({ mistnost: 1 }, ''); // ze 3D baziliky už je zapsaná od chvíle, kdy hráč vykročil
  // místnost se rozloží, už když se tma teprve rozrůstá (třída chysta: je tu, ale není vidět), a po setmění se jen nakreslí
  if (way) dlg.classList.add('chysta');
  dlg.showModal();
  if (way) { await way.done; dlg.classList.remove('chysta'); } // tma zůstane ležet pod místností: odebrat ji teď by znamenalo přepočítat celou stránku
  if (!world) await drawn();
  slow = performance.now() + 3200; move(); // od té chvíle se pohled hýbe
  const veil = dlg.querySelector('.r-opona'), part = async (up, ms) => veil && veil.animate([{ opacity: up ? 0.99 : 0 }, { opacity: up ? 0 : 1 }], { duration: ms, easing: 'ease-in-out', fill: 'both' }).finished.catch(() => {});
  await part(true, 240);
  rest();
  await left;
  off();
  if (!world) sfx.steps(2, 0.32); // ze skutečné místnosti hráč odchází pěšky (js/lateran/doors.js)
  await part(false, 170);
  const home = calm || world ? null : dark(door, true);
  cancelAnimationFrame(raf);
  removeEventListener('resize', resize);
  removeEventListener('popstate', go);
  dlg.close();
  dlg.remove();
  if (life.end) life.end();
  if (way) way.drop();
  echo(false);
  if (home) home.done.then(home.drop);
}
