// Schizma – kruh dvanácti lebek kolem kamene pod kadidelnicí (levá místnost). Každá stojí na točně s kovovým trnem
// a dá se otočit dovnitř, nebo ven. Když hledí všechny tak, jak míří trny na koruně v pravé místnosti, kámen se otevře. Odkud a kterým
// směrem se začne, je jedno: koruna nemá začátek a zdola se čte pozpátku.
import { sfx } from './sound.js?v=78';
import { FLOOR, MID, X, Y, plane } from './space.js?v=78';
import { lens, blob, disc, hoop, hull, poly, line, minus, dot, unit, canvas, moved, painter } from './solid.js?v=78';
import { THORNS, fits } from './crown.js?v=78';

export const RING = 190; // poloměr kruhu
const N = THORNS.length, BASE = 9, BOX = [130, 140, 65, 82]; // točna; rozměry dílu a kde v něm je místo lebky na podlaze
const SPOTS = THORNS.map((_, k) => { const a = ((k + 0.5) * 2 * Math.PI) / N; return { x: -RING * Math.sin(a), z: MID + RING * Math.cos(a), a: -a }; }); // po směru hodin při pohledu shora, od vchodu
const LAMP = unit([0.5, -0.72, 0.5]), INK = '#20150f';

export const DEFS = `<radialGradient id="lb-k" cx=".64" cy=".26" r=".86"><stop offset="0" stop-color="#fffaea"/><stop offset=".34" stop-color="#eee2c5"/><stop offset=".72" stop-color="#bfab82"/><stop offset="1" stop-color="#83704e"/></radialGradient>
  <linearGradient id="lb-b" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#3e2712"/><stop offset=".45" stop-color="#8d6330"/><stop offset=".72" stop-color="#dcae66"/><stop offset="1" stop-color="#6b461e"/></linearGradient>`;

// Lebka na místě (x, z) otočená o úhel a: 0 = k hráči. Míry: a doprava, b nahoru od točny, c dopředu.
export function skull(cam, x, z, a, ember = false) {
  const f = [Math.sin(a), Math.cos(a)], at = (p, b, c, base = BASE) => [x + f[1] * p + f[0] * c, FLOOR - base - b, z - f[0] * p + f[1] * c], put = ([p, b, c]) => cam.see(...at(p, b, c));
  const axes = (p, b, c) => [[f[1] * p, 0, -f[0] * p], [0, b, 0], [f[0] * c, 0, f[1] * c]], far = (p) => Math.hypot(...minus(cam.eye, p));
  const seen = (p, n) => dot([f[1] * n[0] + f[0] * n[2], -n[1], -f[0] * n[0] + f[1] * n[2]], minus(cam.eye, at(...p))) > 0;
  // lebka z oblých kusů: temeno, obličej, lícní kosti a čelisti
  const parts = [[[0, 29, -2], [17.5, 17, 21]], [[0, 20, 9], [13.5, 11.5, 10]], [[-9.500, 14.500, 11], [4.600, 3.800, 5.500]], [[9.500, 14.500, 11], [4.600, 3.800, 5.500]], [[0, 11, 12.500], [8.600, 6, 7.200]], [[0, 5, 9.500], [9.400, 5, 9]]]
    .map(([c, r]) => { const p = at(...c); return { d: poly(blob(cam, p, axes(...r))), l: far(p) }; }).sort((p, q) => q.l - p.l);
  let out = `<path d="${parts.map((p) => p.d).join('')}" fill="${INK}" stroke="${INK}" stroke-width="3.400" stroke-linejoin="round"/>${parts.map((p) => `<path d="${p.d}" fill="url(#lb-k)"/>`).join('')}`;
  // oči, nos a zuby jen na té straně, kterou je vidět
  let dark = '', glow = '', lines = '';
  for (const s of [-1, 1]) {
    const c = [s * 6.200, 20.300, 18.100], n = [s * 0.34, 0.03, 0.94];
    if (!seen(c, n)) continue;
    const ring = (k) => poly(disc(cam, at(...c), minus(at(c[0] + 5.100 * k * n[2], c[1] - 0.900 * s * k, c[2] - 5.100 * k * n[0]), at(...c)), minus(at(c[0], c[1] + 5.700 * k, c[2] - k), at(...c))));
    dark += ring(1); if (ember) glow += ring(0.5);
  }
  if (seen([0, 14, 19.500], [0, 0, 1])) dark += poly([[0, 17.200, 19.200], [-2.700, 11.600, 19.700], [0, 12.700, 20], [2.700, 11.600, 19.700]].map(put));
  const jaw = (t, b, r = 8.500) => [r * Math.sin(t), b, 12.200 + 7.800 * Math.cos(t)], bite = [];
  for (let i = -4; i <= 4; i++) { const t = i * 0.3; if (seen(jaw(t, 7), [Math.sin(t), 0, Math.cos(t)])) { bite.push(put(jaw(t, 6.500))); if (Math.abs(i) < 4) lines += line([put(jaw(t, 9.300)), put(jaw(t, 3.900))]); } }
  if (bite.length > 1) lines += line(bite);
  // šev na zátylku
  let seam = '';
  if (seen([0, 30, -22], [0, 0.2, -1])) seam = line([[-13, 27, -13], [-9, 32, -17.500], [-6, 34, -19.500], [-3, 38, -20], [0, 40, -19.500], [3, 38, -20], [6, 34, -19.500], [9, 32, -17.500], [13, 27, -13]].map(put)) + line([[0, 40, -19.500], [0, 44, -14], [0, 46, -6]].map(put));
  out += `<path d="${seam}" fill="none" stroke="#94815a" stroke-width="1.500" stroke-linejoin="round" stroke-linecap="round"/><path d="${dark}" fill="#180f0b"/>${glow && `<path d="${glow}" fill="#ff9d36"/>`}<path d="${lines}" fill="none" stroke="${INK}" stroke-width="1.100" stroke-linecap="round"/>`;
  // točna s trnem, který míří tam, kam lebka hledí
  const top = hoop(cam, x, FLOOR - BASE, z, 23, 24), low = hoop(cam, x, FLOOR, z, 25.500, 24), g = (p, h, c) => cam.see(...at(p, h, c, 0)), [ridge, tip, l, r] = [g(0, 8, 21), g(0, 1.500, 48), g(-8.500, 0, 19), g(8.500, 0, 19)];
  const side = (s) => { const n = unit([s * 8, 8.500, 1.800]), b = dot([f[1] * n[0] + f[0] * n[2], -n[1], -f[0] * n[0] + f[1] * n[2]], LAMP); return b > 0.75 ? '#f0cd86' : b > 0.35 ? '#c79345' : b > 0 ? '#8d6330' : '#573a19'; };
  const thorn = `<path d="${poly(hull([ridge, tip, l, r]))}" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="${poly([ridge, tip, l])}" fill="${side(-1)}"/><path d="${poly([ridge, tip, r])}" fill="${side(1)}"/>`;
  const drum = `<path d="${poly(hoop(cam, x - 5, FLOOR, z - 4, 32, 20))}" opacity=".4"/><path d="${poly(hull([...top, ...low]))}" fill="url(#lb-b)" stroke="${INK}" stroke-width="2"/><path d="${poly(top)}" fill="#a87a3e" stroke="${INK}" stroke-width="1"/>`;
  return (f[1] * (cam.eye[2] - z) + f[0] * (cam.eye[0] - x) > 0 ? drum + thorn : thorn + drum) + out;
}

export const ring = (cls) => SPOTS.map((s) => plane(BOX[0], BOX[1], [s.x - BOX[2], FLOOR - BOX[3], s.z], X, Y, '', 'r-leb ' + cls)).join('');

// Kdo lebkami točí. solved se zavolá, jakmile hledí správně.
export function skulls({ dlg, calm, solved }) {
  const all = [...dlg.querySelectorAll('.r-leb')], look = THORNS.map(() => 0), now = [...look], drawn = [];
  let eye = [0, 0, 1000], ember = 0;
  const roots = all.map((el) => canvas(el, BOX[0], BOX[1], DEFS, true));
  const paint = (k) => {
    const { x, z, a } = SPOTS[k];
    all[k].classList.toggle('dovnitr', !!look[k]);
    drawn[k] = eye;
    roots[k].innerHTML = skull({ ...lens(eye, z), see: ((l) => (...p) => { const q = l.see(...p); return [q[0] - x + BOX[2], q[1] - FLOOR + BOX[3]]; })(lens(eye, z)) }, x, z, a + Math.PI * now[k], k < ember);
  };
  // lebka se otočí o půl kruhu, vždycky stejným směrem: now jde od 0 (ven) přes 1 (dovnitř) ke 2, což je zase ven
  const turning = new Map();
  const turn = (k, ms = 360) => {
    look[k] ^= 1;
    if (calm) { now[k] = look[k]; paint(k); return Promise.resolve(); }
    const from = now[k] % 2, to = look[k] ? 1 : 2, t0 = performance.now(), id = {};
    turning.set(k, id);
    return new Promise((done) => {
      const step = (t) => {
        if (turning.get(k) !== id) return done();
        const p = Math.max(0, Math.min(1, (t - t0) / ms)), e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
        now[k] = from + ((from >= 1 && to === 1 ? 3 : to) - from) * e;
        if (p === 1) { now[k] = look[k]; turning.delete(k); }
        paint(k);
        if (p < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  };
  const set = (list) => { list.forEach((v, k) => { turning.delete(k); look[k] = now[k] = v; paint(k); }); };
  return {
    // co kreslit, když se oko pohne: [má se kreslit?, nakresli] pro každou lebku
    jobs: SPOTS.map((s, k) => [() => moved(drawn[k], eye, [s.x, FLOOR - 26, s.z], 24), () => paint(k)]),
    eye(e) { eye = e; },
    sync(done) { if (done !== fits(look)) set(done ? THORNS : THORNS.map(() => 0)); if (ember !== (done ? N : 0)) { ember = done ? N : 0; all.forEach((_, k) => paint(k)); } },
    // která lebka je u prstu; vedle nich se klepnutí vrací místnosti
    tap(e) {
      let k = all.indexOf(e.target.closest('.r-leb'));
      if (k < 0) {
        const far = roots.map((g) => { const r = g.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); }), min = Math.min(...far);
        if (min > 34) return false;
        k = far.indexOf(min);
      }
      sfx.press(0.7);
      turn(k);
      if (fits(look)) solved(); // hned, na dotočení se nečeká
      return true;
    },
    turn, set, paint,
    glow() { ember = N; all.forEach((_, k) => paint(k)); }, // všem naráz zaplanou oči
    all, look,
  };
}
