// Schizma – zlatý relikviář v pravé místnosti: na mramorovém podstavci stojí monstrance s paprsky a uprostřed má
// prázdné místo ve tvaru srdce. Patří do něj srdce Serafína a nic jiného. Kreslí se z místa, kde má hráč oko (js/solid.js).
import { FLOOR, MID } from './space.js?v=80';
import { HEART } from './items.js?v=80';
import { lens, lathe, roundDefs, facets, prism, prismSVG, prismsSVG, flat, hoop, poly, unit, steps } from './solid.js?v=80';

const LAMP = unit([-0.42, -0.72, 0.55]);
const GOLD = { line: '#2a1606', dim: '#6d4312', base: '#d39f35', lit: '#fff6cf' }, STONE = { line: '#33241a', dim: '#83745d', base: '#d9ccb2', lit: '#ffffff' };
export const DEFS = `${roundDefs('rl-', GOLD, LAMP)}<radialGradient id="rl-v" cy=".42"><stop offset="0" stop-color="#5a121c"/><stop offset=".7" stop-color="#2a070d"/><stop offset="1" stop-color="#120306"/></radialGradient>`;

// Střed srdce nad podlahou a kolikrát je větší než předmět v ruce. Otvor má přesně jeho obrys, rám je kolem něj.
export const HEART_AT = { high: 225, size: 1.5625 };
const { high: C, size: Z } = HEART_AT, heart = flat(HEART, 7)[0].slice(0, -1), grown = (kx, ky = kx, dy = 0) => heart.map(([x, y]) => [(x - 60) * Z * kx, C - (y - 70) * Z * ky + dy]);
const HOLE = grown(1.02), FRAME = grown(1.4, 1.33, -1), BEADS = grown(1.21, 1.17);
// paprsky kolem rámu: dlouhé rovné a kratší zvlněné, dole je noha
const RAYS = Array.from({ length: 20 }, (_, k) => k).filter((k) => Math.abs(k - 10) > 1).map((k) => {
  const a = (k * Math.PI) / 10, s = Math.sin(a), c = Math.cos(a), long = k % 2 === 0, tip = long ? 118 : 98, at = (r, w) => [s * r + c * w, C + 2 + c * r - s * w];
  return long ? [at(46, -7), at(tip, 0), at(46, 7)] : [...steps(0, 1, 8).map((t) => at(46 + (tip - 46) * t, -6 * (1 - t) + 3.4 * Math.sin(t * 9))), ...steps(1, 0, 8).slice(1).map((t) => at(46 + (tip - 46) * t, 6 * (1 - t) + 3.4 * Math.sin(t * 9)))];
});
const CROSS = [[-4, 0], [-3, 9], [-11, 7.5], [-11, 16.5], [-3, 15], [-4.5, 27], [4.5, 27], [3, 15], [11, 16.5], [11, 7.5], [3, 9], [4, 0]].map(([x, y]) => [x, y + 282]);
const FOOT = [[42, 112], [42, 117], [34, 123], [16, 131], [9, 139], [9, 143], [17, 149], [17, 153], [9, 159], [7, 178]];

export const SHAPE = { C, HOLE, FRAME, BEADS, RAYS, CROSS, FOOT };

export function reliquary(eye, [sx, sy]) {
  const L = lens(eye, MID, LAMP), cam = { ...L, see: (x, y, z) => { const p = L.see(x, y, z); return [p[0] + sx, p[1] + sy]; } }, axis = { x: 0, z: MID, foot: FLOOR };
  const slab = (z0, z1) => (x, h, s) => [x, FLOOR - h, MID + z0 + (z1 - z0) * s], block = (from, to, on) => facets(cam, axis, 8, 0, from, to, STONE, on);
  // porfyrové a hadcové desky ve stěnách podstavce
  let inlay = '';
  const shaft = block([46, 18], [46, 92], (q, k) => { inlay += `<path d="${poly([q(-0.62, 0.1), q(0.62, 0.1), q(0.62, 0.9), q(-0.62, 0.9)])}" fill="${k % 2 ? '#8a2730' : '#2c5d4c'}"/><path d="${poly([q(0, 0.3), q(0.34, 0.5), q(0, 0.7), q(-0.34, 0.5)])}" fill="#d2a23c"/>`; });
  const top = (r, h) => `<path d="${poly(Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) * Math.PI) / 4; return cam.see(r * Math.sin(a), FLOOR - h, MID + r * Math.cos(a)); }))}" fill="#f6efe0" stroke="${STONE.line}" stroke-width="1.300"/>`;
  const foot = lathe(cam, axis, 'rl-', FOOT), dots = (list, z, r) => list.map(([x, h]) => { const [p, q] = cam.see(x, FLOOR - h, MID + z); return `M${(p - r).toFixed(1)} ${q.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`; }).join('');
  return `<path d="${poly(hoop(cam, 0, FLOOR, MID, 84, 30))}" fill="#05030a" opacity=".5"/>${block([66, 0], [66, 11])}${top(66, 11)}${block([54, 11], [47, 18])}${shaft}<g stroke="${STONE.line}" stroke-width="1.300">${inlay}</g>${block([47, 92], [60, 101])}${block([60, 101], [60, 112])}${top(60, 112)}`
    + `<path d="${foot.around}" fill="${GOLD.line}" stroke="${GOLD.line}" stroke-width="3" stroke-linejoin="round"/>${foot.body}`
    + prismsSVG(RAYS.map((r) => prism(cam, [r], slab(-9, -2), GOLD)), GOLD, { edge: 1.1, inner: 0.8 })
    + `<path d="${poly(HOLE.map(([x, h]) => cam.see(x, FLOOR - h, MID - 12)))}" fill="url(#rl-v)"/>`
    + prismSVG(cam, [CROSS], slab(-4, 4), GOLD, { edge: 1.1, inner: 0.8 }) + prismSVG(cam, [FRAME, HOLE], slab(-12, 12), GOLD, { edge: 1.6, inner: 1.2 })
    + `<path d="${dots(BEADS.filter((_, i) => i % 3 === 0), 12, 2.6)}" fill="#fff3c4" stroke="${GOLD.line}" stroke-width="1"/>`;
}
