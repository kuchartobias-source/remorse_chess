// Schizma – kladky v levé místnosti. Řetězy od kadidelnice vedou ke klenbě, přes dvě kola a dolů ke dvěma kamenným závažím.
// Závaží jsou dohromady těžší než kadidelnice: jakmile lebky řetězy uvolní, klesnou a vytáhnou ji. Řetěz má pořád stejnou délku.
import { MID } from './space.js?v=79';
import { lens, lathe, roundDefs, prismSVG, disc, poly, steps, unit } from './solid.js?v=79';
import { strand } from './censer.js?v=79';

export const AXLE = [262, -460]; // osa pravé kladky; levá je zrcadlově
const RUN = 31, SLACK = 55; // poloměr, po kterém řetěz běží; jak hluboko pod osou visí závaží, dokud je kadidelnice dole
const INK = '#1c130e', WOOD = { line: INK, dim: '#3c2513', base: '#744c27', lit: '#b98a50' }, IRON = { line: INK, dim: '#201f27', base: '#4d4c57', lit: '#a9aab5' }, STONE = { line: INK, dim: '#453c31', base: '#8c7d65', lit: '#d3c5a6' };
const lamp = (side) => unit([-0.62 * side, 0.3, 0.72]); // svítí na ně žár a svíce, tedy od středu místnosti
export const defs = (side) => roundDefs('kl-k', STONE, lamp(side)) + roundDefs('kl-z', IRON, lamp(side));

// Kudy vede řetěz, když je závěs kadidelnice ve výšce top: kde se dotkne kola a jak daleko od závěsu to je po řetězu až k vodorovné ose
export function way(top) {
  const [x, y] = AXLE, d = Math.hypot(x, top - y), a = Math.atan2(top - y, -x) + Math.acos(RUN / d);
  return { touch: [x + RUN * Math.cos(a), y + RUN * Math.sin(a)], long: Math.sqrt(d * d - RUN * RUN) + RUN * (2 * Math.PI - a) };
}
// top: výška závěsu, rest: jeho výška, dokud je kadidelnice dole. Vrací, o kolik řetěz přeběhl, a kde je oko závaží.
export function pulled(top, rest) {
  const run = way(rest).long - way(top).long;
  return { run, eye: AXLE[1] + SLACK + run };
}
// oba řetězy od závěsu přes kola až k závažím; [sx, sy] je posun do kresby
export const chains = (top, rest, [sx, sy]) => [-1, 1].map((side) => {
  const { touch: [x, y] } = way(top), p = (a, b) => `${(side * a + sx).toFixed(1)} ${(b + sy).toFixed(1)}`;
  return strand(`M${p(0, top)}L${p(x, y)}A${RUN} ${RUN} 0 0 ${side > 0 ? 1 : 0} ${p(AXLE[0] + RUN, AXLE[1])}L${p(AXLE[0] + RUN, pulled(top, rest).eye - 6)}`, 4.6);
}).join('');

const arc = (r, a, b, n) => steps(a, b, n).map((t) => [r * Math.cos(t), r * Math.sin(t)]), SPOKES = 5;
const wheel = (turn) => [arc(29, turn, turn + 2 * Math.PI, 30).slice(1), ...Array.from({ length: SPOKES }, (_, k) => { const a = turn + (k * 2 * Math.PI) / SPOKES, w = (2 * Math.PI) / SPOKES; return [...arc(20.5, a + 0.17, a + w - 0.17, 6), ...arc(10, a + 0.32, a + w - 0.32, 3).reverse()]; })];
const CHEEK = [[-4.6, -45], [4.6, -45], [4.6, 2], ...arc(5.6, 0.35, Math.PI - 0.35, 6), [-4.6, 2]], YOKE = [[-6.5, -47], [6.5, -47], [6.5, -38], [-6.5, -38]];
// závaží po dílech zdola nahoru: kámen (kl-k) stažený dvěma železnými obručemi (kl-z), nahoře čep; LOOP je výška oka nad spodkem
const LOAD = [['kl-k', [[0, 0], [22, 0], [27, 5], [27, 13]]], ['kl-z', [[28.4, 13], [28.4, 21]]], ['kl-k', [[27, 21], [27, 60]]], ['kl-z', [[28.4, 60], [28.4, 68]]], ['kl-k', [[27, 68], [27, 75], [22, 81], [6, 83]]], ['kl-z', [[5.5, 83], [5.5, 93], [0, 93]]]], LOOP = 101;
export const SHAPE = { RUN, SPOKES, LOAD, LOOP };

// jedna kladka se závažím: side −1 vlevo, 1 vpravo
export function pulley(eye, top, rest, side, [sx, sy]) {
  const L = lens(eye, MID, lamp(side)), cam = { ...L, see: (x, y, z) => { const p = L.see(x, y, z); return [p[0] + sx, p[1] + sy]; } };
  const x = side * AXLE[0], y = AXLE[1], { run, eye: hook } = pulled(top, rest), wx = side * (AXLE[0] + RUN);
  const slab = (rings, a, b, m, o) => prismSVG(cam, rings, (u, v, s) => [x + u, y + v, MID + (s ? b : a)], m, o);
  const ring = (cx, cy, r, w) => `<circle cx="${(cx + sx).toFixed(1)}" cy="${(cy + sy).toFixed(1)}" r="${r}" fill="none" stroke="${INK}" stroke-width="${w + 3}"/><circle cx="${(cx + sx).toFixed(1)}" cy="${(cy + sy).toFixed(1)}" r="${r}" fill="none" stroke="#7f808c" stroke-width="${w}"/>`;
  const spot = (r, z) => poly(disc(cam, [x, y, z], [r, 0, 0], [0, r, 0], 18));
  const foot = hook + LOOP, far = ([, p]) => Math.abs(foot - (p[0][1] + p[p.length - 1][1]) / 2 - eye[1]); // co je dál od výšky očí, kreslí se dřív
  const load = [...LOAD].sort((p, q) => far(q) - far(p)).map(([id, profile]) => { const l = lathe(cam, { x: wx, z: MID, foot }, id, profile, { ink: INK }); return `<path d="${l.around}" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>${l.body}`; }).join('');
  return ring(x, y - 52, 7, 3.6) // oko v klenbě, na kterém kladka visí
    + slab([CHEEK], -14, -11, IRON) + slab(wheel((side * run) / RUN + 0.4), -8, 8, WOOD, { edge: 1.3 })
    + `<path d="${spot(24.6, MID + 8)}" fill="none" stroke="#4a2e17" stroke-width="1.2"/><path d="${spot(8, MID + 8)}" fill="#403f49" stroke="${INK}" stroke-width="1"/>`
    + slab([YOKE], -14, 14, IRON) + slab([CHEEK], 11, 14, IRON) + `<path d="${spot(3.2, MID + 14)}" fill="#b4b5bf" stroke="${INK}" stroke-width=".9"/>`
    + ring(wx, hook, 6.5, 3.4) + load;
}
