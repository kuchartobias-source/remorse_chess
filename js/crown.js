// Schizma – trnová koruna ve schránce pravé místnosti. Dvanáct trnů, některé míří dovnitř a jiné ven:
// stejně musí v levé místnosti hledět lebky (js/skulls.js). Vzít se nedá, jen prohlédnout zblízka a ze všech stran.
import { sfx } from './sound.js?v=71';
import { lens, steps, mix } from './solid.js?v=71';

// Trny po směru hodin při pohledu shora, 1 = dovnitř: jeden a jeden, dva a dva, tři a tři
export const THORNS = [1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0];
// Koruna ani kruh lebek nemá začátek, a tak nezáleží na tom, odkud se počítá. Na směru ano.
export const fits = (list) => THORNS.some((_, s) => THORNS.every((t, k) => t === list[(k + s) % THORNS.length]));

const TAU = 2 * Math.PI, R = 100, REACH = 60, INK = '#1c100a', WOOD = ['#6a4527', '#7f5733', '#58391f'];
// Koruna jako seznam tahů [body, barva, šířka; 0 = výplň] od nejvzdálenějšího k nejbližšímu.
// pitch: 0 = leží a je vidět z boku, π/2 = shora; turn: pootočení. Tři proutky se kolem sebe ovíjejí.
export function crown({ eye, see, size }, { x = 0, y = 0, z = 0, k = 1, pitch, turn = 0, fine = 44 }) {
  const c = Math.cos(pitch), s = Math.sin(pitch), out = [];
  const at = (r, a, h) => { const p = -r * Math.sin(a + turn), q = r * Math.cos(a + turn); return [x + k * p, y + k * (q * s - h * c), z + k * (q * c + h * s)]; };
  const far = (p) => Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), put = (l, ...strokes) => out.push([l, strokes]);
  for (let j = 0; j < 3; j++) {
    const on = (t) => { const a = (t * TAU) / fine, f = 5 * a + (j * TAU) / 3; return at(R + 9.5 * Math.cos(f), a, 8.5 * Math.sin(f)); };
    for (let i = 0; i < fine; i++) {
      const m = on(i + 0.5), w = k * size(m[2]), line = (a, b, up = 0) => steps(a, b, 3).map((t) => { const p = see(...on(t)); return [p[0] - up * w * 0.5, p[1] - up * w]; });
      put(far(m), [line(i, i + 1), INK, 15 * w], [line(i - 0.16, i + 1.16), WOOD[j], 11 * w], [line(i - 0.1, i + 1.1, 2.4), mix(WOOD[j], '#e9c594', 0.42), 3.4 * w]);
    }
  }
  THORNS.forEach((inward, i) => {
    const a = ((i + 0.5) * TAU) / THORNS.length, d = inward ? -1 : 1, base = at(R + d * 6, a, 1), w = k * size(base[2]), p = steps(0, 1, 6).map((t) => see(...at(R + d * (6 + (REACH - 6) * t), a + 0.026 * Math.sin(t * 3), 1 + 5 * t))); // trn je lehce prohnutý
    const wide = (t) => 5.8 * w * (1 - t) ** 0.8, n = p.map((q, l) => { const [u, v] = [p[Math.min(l + 1, 6)], p[Math.max(l - 1, 0)]], g = Math.hypot(u[0] - v[0], u[1] - v[1]) || 1; return [-(u[1] - v[1]) / g, (u[0] - v[0]) / g]; });
    const edge = (from, l, r) => [...steps(from, 6, 6 - from).map((i2) => [p[i2][0] + n[i2][0] * l * wide(i2 / 6), p[i2][1] + n[i2][1] * l * wide(i2 / 6)]), ...steps(6, from, 6 - from).map((i2) => [p[i2][0] + n[i2][0] * r * wide(i2 / 6), p[i2][1] + n[i2][1] * r * wide(i2 / 6)])];
    const up = n[2][1] < 0 || (n[2][1] < 0.2 && n[2][0] < 0) ? 1 : -1, horn = '#a87c48'; // světlejší je horní bok; trny, které mířily dovnitř, mají špičku od krve
    const whole = edge(0, 1, -1);
    put(far(base) + 2 * k, [[...whole, whole[0]], INK, 3.4 * w], [whole, horn, 0], [edge(0, up, up * 0.1), '#ecca92', 0], ...(inward ? [[edge(3, 1, -1), '#7d1418', 0], [edge(3, up, up * 0.1), '#c8433a', 0]] : []));
  });
  return out.sort((p, q) => q[0] - p[0]).flatMap((p) => p[1]);
}
export function paint(ctx, list) {
  ctx.lineJoin = 'round';
  for (const [p, color, w] of list) {
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (w) { ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); }
  }
}

// ---------- koruna na podušce a zblízka ----------
export const LYING = { pitch: 0.52, k: 0.36 }, SPAN = 340; // jak leží na podušce; na kolik jednotek se vejde i s trny
const ABOVE = 1.13, DIST = 900;
// Koruna se zvedne z podušky (small je její plátno), přiletí blíž a nakloní se, aby na ni bylo vidět shora. Tažením se otáčí, klepnutí ji vrátí.
export function crownView({ dlg, calm, small, back }) {
  const box = document.createElement('div'), art = document.createElement('canvas'), ctx = art.getContext('2d'), cam = lens([0, 0, DIST], 0);
  box.className = 'r-ukaz';
  box.append(art);
  dlg.insertBefore(box, dlg.querySelector('.r-zpet'));
  let shown = 0, goal = 0, t0 = 0, from = 0, raf = 0, turn = 0, pitch = ABOVE, side = 0, grab = null, away = false;
  const fit = () => { side = Math.round(Math.min(innerWidth * 0.94, innerHeight * 0.86, 640)); const q = Math.min(2, devicePixelRatio || 1); art.width = art.height = Math.round(side * q); art.style.width = art.style.height = `${side}px`; art.style.margin = `${-side / 2}px 0 0 ${-side / 2}px`; };
  const draw = (t) => {
    raf = 0;
    if (shown !== goal) { const p = calm ? 1 : Math.min(1, (t - t0) / (goal ? 1250 : 850)), e = p * p * (3 - 2 * p); shown = p === 1 ? goal : from + (goal - from) * e; }
    const q = art.width / SPAN, r = small.getBoundingClientRect(), s0 = r.width / small.dataset.span / (side / SPAN) * LYING.k, s = s0 ** (1 - shown); // roste rovnoměrně, jako když se blíží
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, art.width, art.height); ctx.setTransform(q, 0, 0, q, art.width / 2, art.height / 2);
    paint(ctx, crown(cam, { pitch: LYING.pitch + (pitch - LYING.pitch) * shown, turn: turn * shown }));
    art.style.transform = `translate(${((r.left + r.width / 2 - innerWidth / 2) * (1 - shown)).toFixed(1)}px, ${((r.top + r.height / 2 - innerHeight / 2) * (1 - shown)).toFixed(1)}px) scale(${s.toFixed(4)})`;
    small.style.visibility = shown || goal ? 'hidden' : '';
    if (shown !== goal) raf = requestAnimationFrame(draw);
    else if (!goal) { box.classList.remove('je'); if (away) { away = false; back(); } }
  };
  const go = (to) => {
    if (goal === to) return;
    goal = to; from = shown; t0 = performance.now();
    sfx.twigs(to || calm ? 0 : 0.55);
    if (to) { turn = 0; pitch = ABOVE; fit(); box.classList.add('je'); void box.offsetWidth; } else away = true;
    box.classList.toggle('on', !!to);
    raf ||= requestAnimationFrame(draw);
  };
  const spin = (dx, dy) => { turn -= dx; pitch = Math.max(0.35, Math.min(Math.PI / 2, pitch + dy)); raf ||= requestAnimationFrame(draw); };
  // Dokud je koruna v popředí, patří všechny pohyby jí a místnost za ní stojí
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click']) box.addEventListener(ev, (e) => {
    e.stopPropagation();
    if (ev === 'pointerdown') { grab = { x: e.clientX, y: e.clientY, far: 0 }; try { box.setPointerCapture(e.pointerId); } catch (x) { /* ukazatel už není */ } }
    else if (ev === 'pointermove' && grab) { const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.far += Math.hypot(dx, dy); grab.x = e.clientX; grab.y = e.clientY; spin((dx / side) * 3.6, (dy / side) * 2); }
    else if (ev === 'pointerup' && grab) { const still = grab.far < 8; grab = null; if (still && goal) go(0); }
    else if (ev === 'pointercancel') grab = null;
  });
  return {
    show: () => go(1),
    back: () => { if (!goal) return false; go(0); return true; },
    key: ([x, y]) => { if (!goal) return false; spin(-x * 0.5, y * 0.4); return true; },
  };
}
