// Schizma – trnová koruna ve schránce pravé místnosti. Dvanáct trnů leží v rovině kruhu, některé míří dovnitř a jiné ven, a stejně
// musí v levé místnosti hledět lebky (js/skulls.js). Další trny trčí do všech stran, takže se pořadí ukáže, jen když si hráč korunu
// natočí a podívá se na ni přímo shora nebo zdola. Vzít se nedá, jen prohlédnout zblízka. Její těleso je v js/bramble.js.
import { sfx } from './sound.js?v=74';
import { halo, shine } from './light.js?v=74';
import { cross, dot, unit } from './solid.js?v=74';
import { spines, mesh, card, byHand, mul, norm, about, between, matrix } from './bramble.js?v=74';

// Trny po směru hodin při pohledu shora, 1 = dovnitř: jeden a jeden, dva a dva, tři a tři
export const THORNS = [1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0];
// Koruna nemá začátek a zdola se čte pozpátku: lebky smějí začít kdekoli a jít dokola kterýmkoli směrem
export const fits = (list) => [list, [...list].reverse()].some((l) => THORNS.some((_, s) => THORNS.every((t, k) => t === l[(k + s) % THORNS.length])));

const NIGHT = halo([[0, 64, 32, 14, 0.86], [0.46, 18, 7, 7, 0.91], [0.9, 5, 2, 4, 0.95], [1, 5, 2, 4, 0.95]], 128); // místnost za ní ztmavne
const LYING = about([1, 0, 0], -0.31), SPAN = 300, LINE = 1.5; // jak leží na podušce: vidět je skoro z boku; kolik jednotek se vejde do plátna zblízka
export const WIDE = 366; // a kolik na šířku do malého plátna na podušce

const free = window.requestIdleCallback || setTimeout; // až bude mít prohlížeč volno; každý kousek přípravy zvlášť, ať nic nezdrží

// Malá koruna na podušce. Hráč se na ni dívá pořád skoro stejně, takže ji stačí nakreslit jednou; soon to udělá dopředu.
let coarse = null, little = null;
const rough = () => (coarse ||= mesh(spines(THORNS), 0.42));
export const lying = (w, h) => {
  if (!little) { little = Object.assign(document.createElement('canvas'), { width: w, height: h }); byHand(little.getContext('2d'), rough(), LYING, WIDE, 3); }
  return little;
};
export const soon = (w, h) => free(() => { rough(); free(() => lying(w, h)); });

// Velké plátno je jedno pro všechny návštěvy, protože prohlížeč dovolí jen pár kreseb na grafické kartě najednou.
// Když karta přestane kreslit, začne se s novým plátnem, a když to nejde vůbec, kreslí procesor.
let body = null, art = null, gl = null;
const whole = () => (body ||= mesh(spines(THORNS)));
const start = (able = true) => { const old = art; whole(); art = document.createElement('canvas'); gl = able ? card(art, body) : null; if (old) old.replaceWith(art); };
function paint(q, n, quick) {
  for (let k = 0; gl && !gl(q, n, SPAN, LINE); k++) start(k < 2);
  if (gl) return;
  const m = quick ? n >> 1 : n; // v pohybu kreslí procesor hruběji, aby stíhal
  if (art.width !== m) art.width = art.height = m;
  byHand(art.getContext('2d'), body, q, SPAN, LINE, quick ? 1 : 2);
}

const STILL = [0, 0, 0], HOME = 300; // za jak dlouho se vrátí na podušku
// Koruna se zvedne z podušky (small je její plátno) tak, jak na ní ležela. Tažením se otáčí na všechny strany, klepnutí ji vrátí.
export function crownView({ dlg, calm, small, back }) {
  const box = document.createElement('div'), hold = document.createElement('div');
  box.className = 'r-ukaz';
  box.innerHTML = shine(NIGHT, 'r-sero');
  hold.className = 'r-drzi';
  box.append(hold);
  dlg.insertBefore(box, dlg.querySelector('.r-zpet'));
  let q = LYING, side = 0, on = false, flight = null, grab = null, raf = 0, last = 0, spin = STILL, from = null; // spin: jak se sama dotáčí (osa krát rychlost v ms), from: odkud se vrací
  const want = () => Math.round(Math.min(innerWidth * 0.94, innerHeight * 0.86, 640));
  const draw = (quick) => {
    if (side !== want()) { side = want(); hold.style.cssText = `width:${side}px;height:${side}px;margin:${-side / 2}px 0 0 ${-side / 2}px`; }
    if (!art) start();
    if (art.parentNode !== hold) hold.replaceChildren(art);
    paint(q, Math.round(side * Math.min(2, devicePixelRatio || 1)), quick);
  };
  const turn = (w, ms = 1) => { const a = Math.hypot(...w) * ms; if (a > 1e-6) q = norm(mul(about(unit(w), a), q)); };
  const step = (t) => {
    raf = 0;
    if (flight && flight.playState === 'running' && t - last < 14) return run(); // za letu má karta co dělat i bez ní, stačí každý druhý snímek
    const ms = Math.max(0, Math.min(40, t - last));
    last = t;
    if (from) { const k = Math.max(0, Math.min(1, (t - from.t) / HOME)); q = between(from.q, LYING, k * k * (3 - 2 * k)); if (k === 1) from = null; }
    else if (!grab) { turn(spin, ms); spin = Math.hypot(...spin) < 1e-4 ? STILL : spin.map((v) => v * Math.exp(-ms / 260)); }
    const more = !!from || (!grab && spin !== STILL);
    draw(more || !!grab);
    if (more) run();
  };
  const run = () => { raf ||= requestAnimationFrame(step); };
  const rest = () => { const r = small.getBoundingClientRect(), k = (r.width / WIDE) / (side / SPAN); return `translate(${(r.left + r.width / 2 - innerWidth / 2).toFixed(1)}px, ${(r.top + r.height / 2 - innerHeight / 2).toFixed(1)}px) scale(${k.toFixed(4)})`; };
  const go = (up) => {
    if (on === up) return;
    on = up;
    sfx.twigs();
    from = grab = null; spin = STILL; last = performance.now();
    hold.classList.remove('zkus');
    if (up) {
      if (!box.classList.contains('je')) q = LYING;
      draw(!calm);
      box.classList.add('je');
      const m = matrix(q);
      if (!calm) spin = [m[3], m[4], m[5]].map((v) => v * 0.0016); // ještě se kousek pootočí kolem své osy: je vidět, že s ní jde točit
    } else if (calm) q = LYING; else from = { q, t: last };
    run();
    box.classList.toggle('on', up);
    small.style.visibility = 'hidden';
    const keys = [{ transform: rest() }, { transform: 'translate(0px, 0px) scale(1)' }];
    if (flight) flight.effect.setKeyframes(keys); else flight = hold.animate(keys, { duration: 380, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'both' });
    flight.playbackRate = (up ? 1 : -380 / HOME) * (calm ? 1000 : 1);
    flight.play();
    flight.onfinish = () => { if (on) return; box.classList.remove('je'); small.style.visibility = ''; back(); };
  };
  // Koruna jde za prstem, jako by byla uvnitř skleněné koule: uprostřed se kutálí, u kraje se stáčí dokola
  const ball = (e) => { const x = (e.clientX - innerWidth / 2) / side / 0.38, y = (e.clientY - innerHeight / 2) / side / 0.38, d = x * x + y * y; return unit([x, y, d < 0.5 ? Math.sqrt(1 - d) : 0.5 / Math.sqrt(d)]); };
  const drag = (e) => {
    const p = ball(e), r = norm([1 + dot(grab.p, p), ...cross(grab.p, p)]), ms = Math.max(1, e.timeStamp - grab.t), v = r.slice(1).map((x) => (2 * x) / ms), k = Math.min(1, 0.012 / (Math.hypot(...v) || 1));
    grab.far += Math.hypot(e.clientX - grab.x, e.clientY - grab.y);
    Object.assign(grab, { p, t: e.timeStamp, x: e.clientX, y: e.clientY });
    q = norm(mul(r, q));
    spin = calm ? STILL : v.map((x, i) => (x * k + spin[i]) / 2);
    run();
  };
  new ResizeObserver(() => { if (side && side !== want()) draw(); }).observe(box);
  hold.addEventListener('webglcontextlost', () => setTimeout(() => { if (box.classList.contains('je')) draw(); }, 200), true); // kartu může systém kdykoli odebrat
  // Dokud je koruna v popředí, patří všechny pohyby jí a místnost za ní stojí
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click']) box.addEventListener(ev, (e) => {
    e.stopPropagation();
    if (ev === 'pointerdown') { if (!grab && on) { grab = { id: e.pointerId, p: ball(e), t: e.timeStamp, x: e.clientX, y: e.clientY, far: 0 }; spin = STILL; try { box.setPointerCapture(e.pointerId); } catch (x) { /* ukazatel už není */ } } }
    else if (!grab || grab.id !== e.pointerId) return;
    else if (ev === 'pointermove') drag(e);
    else if (ev !== 'click') {
      const { far, t } = grab;
      grab = null;
      if (e.timeStamp - t > 80) spin = STILL; // kdo korunu podrží, tomu zůstane stát
      if (ev === 'pointerup' && far < 8 && on) go(false); else { last = performance.now(); run(); }
    }
  });
  return {
    // Příprava, když je místnost v klidu: spočítá se těleso, předá se grafické kartě, za chvíli se zkusí kreslit a plátno se na
    // okamžik ukáže jako neviditelná tečka. Karta si ho tím převezme a při klepnutí se už na nic nečeká.
    ready() {
      free(() => { whole(); free(() => { if (!art) start(); }); });
      setTimeout(() => { if (box.classList.contains('je') || !box.isConnected) return; draw(true); hold.classList.add('zkus'); setTimeout(() => hold.classList.remove('zkus'), 300); }, 800);
    },
    show: () => go(true),
    back: () => { if (!on) return false; go(false); return true; },
    key: ([x, y]) => { if (!on) return false; spin = STILL; turn([-y * 0.45, x * 0.45, 0]); run(); return true; },
    pose: () => q,
    end() { cancelAnimationFrame(raf); if (art) art.width = art.height = 1; }, // hráč odešel: plátno zabírá zbytečně moc paměti
  };
}
