// Schizma – velká stříbrná kadidelnice v levé místnosti a schodiště, které se pod ní otevře.
// Obojí se kreslí z místa, kde má hráč oko (js/solid.js), takže se s pohledem natáčí a zblízka je vidět shora.
import { FLOOR, MID } from './space.js?v=78';
import { lens, lathe, roundDefs, facets, rim, hoop, hull, poly, line, tone, unit, mix, steps } from './solid.js?v=78';

const LAMP = unit([0.74, -0.5, 0.5]), AG = { line: '#17141b', dim: '#3c4152', base: '#99a1b1', lit: '#ffffff' };
export const DEFS = `${roundDefs('kd-', AG, LAMP)}<radialGradient id="kd-u"><stop offset="0" stop-color="#fff1b0"/><stop offset=".45" stop-color="#ffab3e"/><stop offset="1" stop-color="#c24a12"/></radialGradient>`;

// Míry kadidelnice: [poloměr, výška nad spodkem nohy]. K je zmenšení do místnosti.
const K = 0.84, SIDES = 8;
const BOWL = [[33, 0], [33, 7], [15, 15], [11, 22], [18, 27], [18, 31], [11, 36], [24, 40], [48, 49], [66, 63], [77, 81], [82, 100], [90, 104], [90, 116], [80, 116]];
const LID = [[78, 117], [90, 117], [90, 127], [80, 132]], TOWER = { r: 74, from: 132, to: 184 }, ROOF = [[78, 184], [36, 218]], LAMPA = { r: 33, from: 218, to: 246 }, SPIRE = [[39, 246], [3, 312]], KNOB = [[0, 308], [7, 312], [8, 318], [5, 324], [0, 326]];
const PLATE = [[37, 432], [37, 438], [27, 447], [10, 452], [6, 460], [0, 460]], TOP = 474;
export const TALL = TOP * K;
export const SHAPE = { K, SIDES, BOWL, LID, TOWER, ROOF, LAMPA, SPIRE, KNOB, PLATE, TOP };

// řetěz podél cesty d; články se počítají od jejího začátku
export const strand = (d, w) => `<path d="${d}" stroke="${AG.line}" stroke-width="${(w * 1.9).toFixed(1)}" stroke-dasharray="${w * 2.5} ${w * 1.1}"/><path d="${d}" stroke="#cdd3de" stroke-width="${w}" stroke-dasharray="${w * 2} ${w * 1.6}" stroke-dashoffset="${-w * 0.25}"/>`;
export const crown = (up) => FLOOR - up - (TOP - 8) * K; // v jaké výšce je oko, na kterém kadidelnice visí

// [kadidelnice s vlastním závěsem, kde je na kresbě její oko, kde mísa na uhlí]: up je výška nad podlahou, lid o kolik je zvednuté víko, turn pootočení kolem svislé osy, glow žár 0–1
export function censer(eye, { up, lid = 0, turn = 0, glow = 0, shift: [sx, sy] }) {
  const L = lens(eye, MID, LAMP), cam = { ...L, see: (x, y, z) => { const p = L.see(x, y, z); return [p[0] + sx, p[1] + sy]; } }, foot = FLOOR - up, high = (foot - eye[1]) / K;
  const at = (r, a, h) => cam.see(r * K * Math.sin(a), foot - h * K, MID + r * K * Math.cos(a)), scaled = (p, by = 0) => p.map(([r, h]) => [r * K, (h + by) * K]), axis = { x: 0, z: MID, foot };
  const seen = (r, a, h) => (eye[0] - r * K * Math.sin(a)) * Math.sin(a) + (eye[2] - MID - r * K * Math.cos(a)) * Math.cos(a) > 0; // svislá stěna otočená k oku
  const hot = mix('#131017', '#ffae45', glow), rimmed = mix('#131017', '#7a2a0c', glow);
  const round = (p, by) => { const l = lathe(cam, axis, 'kd-', scaled(p, by)); return `<path d="${l.around}" fill="${AG.line}" stroke="${AG.line}" stroke-width="3" stroke-linejoin="round"/>${l.body}`; };
  const corner = (k) => turn + ((k + 0.5) * 2 * Math.PI) / SIDES;
  // osmiboký díl; win je šířka gotického okna na každé stěně
  const prism = (r0, h0, r1, h1, win) => {
    let holes = '', bars = '';
    const walls = facets(cam, axis, SIDES, turn, [r0 * K, h0 * K], [r1 * K, h1 * K], AG, win && ((q) => {
      const arch = steps(0, 1, 5).map((t) => [win * (1 - t) * (1 + 0.55 * t), 0.56 + 0.32 * Math.sin((t * Math.PI) / 2)]);
      holes += poly([q(-win, 0.14), ...arch.map(([u, v]) => q(-u, v)), ...arch.reverse().map(([u, v]) => q(u, v)), q(win, 0.14)]);
      bars += line([q(0, 0.14), q(0, 0.84)]) + line([q(-win, 0.54), q(win, 0.54)]);
    }));
    return `${walls}${holes && `<path d="${holes}" fill="${hot}" stroke="${rimmed}" stroke-width="1.500"/><path d="${bars}" fill="none" stroke="${mix('#5b606c', '#8a3a10', glow)}" stroke-width="1.300"/>`}`;
  };
  // štíty nad okny a věžičky v rozích; zadní patří za střechu
  const crest = (front) => {
    let out = '';
    for (let k = 0; k < SIDES; k++) {
      const a = corner(k), b = corner(k + 1), m = (a + b) / 2, r = TOWER.r + 3, h = TOWER.to + lid;
      if (seen(r, m) === front) {
        const p = at(r, a, h - 3), q = at(r, b, h - 3), t = at(r * Math.cos(Math.PI / SIDES), m, h + 23), c = at(r * Math.cos(Math.PI / SIDES), m, h + 6);
        out += `<path d="${poly([p, t, q])}" fill="${front ? tone(AG, [Math.sin(m) * 0.95, -0.3, Math.cos(m) * 0.95], LAMP) : AG.dim}" stroke="${AG.line}" stroke-width="1.400" stroke-linejoin="round"/>${front ? `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${(3.6 * K * Math.max(0.35, Math.cos(m))).toFixed(1)}" fill="${hot}" stroke="${rimmed}" stroke-width="1"/>` : ''}`;
      }
      if (seen(r, a) === front) {
        const [x, y] = at(r - 4, a, h - 14), [, y1] = at(r - 4, a, h + 17), [, y2] = at(r - 4, a, h + 38), w = 5.200 * K;
        out += `<path d="M${pt(x - w, y)}L${pt(x - w, y1)}L${pt(x, y2)}L${pt(x + w, y1)}L${pt(x + w, y)}Z" fill="${AG.dim}" stroke="${AG.line}" stroke-width="1.500" stroke-linejoin="round"/><path d="M${pt(x + w * 0.1, y)}L${pt(x + w * 0.1, y1)}L${pt(x, y2)}L${pt(x + w, y1)}L${pt(x + w, y)}Z" fill="#e9edf5"/>`;
      }
    }
    return out;
  };
  const pt = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const chain = (p, q, w) => strand(line([p, q]), w);
  // žebra a kvítky na míse, ryté linky
  let ribs = '', flowers = '';
  for (let k = 0; k < 16; k++) { const a = turn + (k * Math.PI) / 8; if (seen(76, a)) ribs += line(BOWL.slice(7, 12).map(([r, h]) => at(r, a, h))); }
  for (let k = 0; k < SIDES; k++) { const a = turn + (k * 2 * Math.PI) / SIDES + Math.PI / 16; if (Math.cos(a - Math.atan2(eye[0], eye[2] - MID)) < 0.3) continue; flowers += poly(steps(0, 2 * Math.PI, 20).slice(1).map((t) => { const s = 7.600 * (1 + 0.36 * Math.cos(4 * t)); return at(80, a + (s * Math.cos(t)) / 78, 88 + s * Math.sin(t)); })); }
  const ring = (r, h, by = 0) => rim(cam, 0, foot - (h + by) * K, MID, r * K);
  const links = [0, 1, 2, 3].map((k) => turn + ((k + 0.5) * Math.PI) / 2), hang = (front) => links.filter((a) => (Math.cos(a) > 0) === front).map((a) => chain(at(91, a, 112), at(35, a, 434), front ? 4.200 : 3.400)).join(''), lug = (front) => links.filter((a) => (Math.cos(a) > 0) === front).map((a) => { const [x, y] = at(92, a, 110); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.500" fill="#dfe4ee" stroke="${AG.line}" stroke-width="1.800"/>`; }).join('');
  const inside = lid > 1 ? `<path d="${poly(hoop(cam, 0, foot - 115 * K, MID, 80 * K))}" fill="#131017"/><path d="${poly(hoop(cam, 0, foot - 111 * K, MID, 70 * K))}" fill="${glow > 0.05 ? 'url(#kd-u)' : '#1d1719'}"/>` : '';
  // co je dál od výšky očí, to se kreslí dřív: mísa zdola, věž zdola, a nad očima naopak
  const stack = [
    [60, round(BOWL) + `<path d="${ribs}" fill="none" stroke="#5d6271" stroke-width="1.500"/><path d="${flowers}" fill="${hot}" stroke="${rimmed}" stroke-width="1.400"/><path d="${ring(90, 110)}" fill="none" stroke="#5d6271" stroke-width="1.200"/>${inside}`],
    [125 + lid, round(LID, lid)],
    [158 + lid, prism(TOWER.r, TOWER.from + lid, TOWER.r, TOWER.to + lid, 0.5)],
    [201 + lid, crest(false) + prism(ROOF[0][0], ROOF[0][1] + lid, ROOF[1][0], ROOF[1][1] + lid) + crest(true)],
    [232 + lid, prism(LAMPA.r, LAMPA.from + lid, LAMPA.r, LAMPA.to + lid, 0.42)],
    [280 + lid, prism(SPIRE[0][0], SPIRE[0][1] + lid, SPIRE[1][0], SPIRE[1][1] + lid)],
    [317 + lid, round(KNOB, lid)],
  ].sort((a, b) => Math.abs(b[0] - high) - Math.abs(a[0] - high));
  const cup = cam.see(0, foot - 112 * K, MID), top = cam.see(0, crown(up), MID), eyelet = (x, y, r, w) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="none" stroke="${AG.line}" stroke-width="${w * 2}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="none" stroke="#c3c9d5" stroke-width="${w}"/>`;
  return [`<g fill="none" stroke-linecap="round">${hang(false)}</g>${lug(false)}${stack.map((s) => s[1]).join('')}<g fill="none" stroke-linecap="round">${chain(at(0, 0, 324 + lid), at(0, 0, 434), 3.600)}${hang(true)}</g>${lug(true)}${round(PLATE)}${eyelet(top[0], top[1], 7.500, 4)}`, top, cup];
}

// ---------- schodiště ----------
// Kámen pod kadidelnicí je rozdělený na dvanáct dílů. Když se otevře, klesají všechny spolu a každý další se zastaví o stupeň níž.
export const HOLE = 104;
const STEPS = 12, NEWEL = 14, DROP = 18, FIRST = (5 * Math.PI) / 12, WHITE = '#ece5d6', RED = '#8d2f2c', INK = '#2b2019';
export const DEEP = STEPS * DROP;
export function stairs(eye, sunk, c) { // c je střed kresby na podlaze
  const see = (x, y, z) => { const t = (FLOOR - eye[1]) / (y - eye[1]); return [eye[0] + (x - eye[0]) * t + c, eye[2] + (z - eye[2]) * t - MID + c]; };
  const at = (r, a, d) => see(-r * Math.sin(a), FLOOR + d, MID + r * Math.cos(a)), arc = (r, a, b, d, n) => steps(a, b, n).map((t) => at(r, t, d));
  const w = (2 * Math.PI) / STEPS, deep = (i) => Math.min((i + 1) * DROP, sunk), gold = (d) => Math.min(1, d / DEEP);
  const seen = (a) => -Math.sin(a) * -1 * (eye[0] + HOLE * Math.sin(a)) - Math.cos(a) * (eye[2] - MID - HOLE * Math.cos(a)) > 0; // stěna šachty otočená k oku
  let wall = '';
  if (sunk > 0.5) for (let k = 0; k < STEPS && k * DROP < sunk; k++) { // stěna po vrstvách kamene, dole zlatá světlem zdola
    const run = steps(FIRST + k * w, FIRST + STEPS * w, (STEPS - k) * 4).filter(seen), d0 = k * DROP, d1 = Math.min(d0 + DROP, sunk);
    if (run.length > 1) wall += `<path d="${poly([...run.map((a) => at(HOLE, a, d0)), ...run.reverse().map((a) => at(HOLE, a, d1))])}" fill="${mix('#443a30', '#f2a83e', gold(d0 + 6) ** 1.15)}"/>`;
  }
  const parts = [];
  for (let i = 0; i < STEPS; i++) {
    const a = FIRST + i * w, b = a + w, m = a + w / 2, d = deep(i), low = i + 1 < STEPS ? deep(i + 1) : d, t = gold(d) ** 1.25;
    let out = `<path d="${poly([...arc(NEWEL, a, b, d, 2), ...arc(HOLE, a, b, d, 6).reverse()])}" fill="${mix(i % 2 ? WHITE : RED, i % 2 ? '#ffdc86' : '#ea8d2c', t)}"/><path d="${line(arc(HOLE - 13, a, b, d, 6))}${line(arc(NEWEL + 12, a, b, d, 3))}" fill="none" stroke="${mix('#cfa03f', '#fff0b8', t)}" stroke-width="2.400"/>`;
    if (low - d > 0.4 && Math.cos(b) * (eye[0] + 60 * Math.sin(b)) * -1 - Math.sin(b) * (eye[2] - MID - 60 * Math.cos(b)) > 0) out += `<path d="${poly([at(NEWEL, b, d), at(HOLE, b, d), at(HOLE, b, low), at(NEWEL, b, low)])}" fill="${mix('#5a4a3a', '#ffc860', gold(low) ** 0.9)}"/>`;
    if (!i && Math.cos(a) * (eye[0] + 60 * Math.sin(a)) + Math.sin(a) * (eye[2] - MID - 60 * Math.cos(a)) > 0) for (let k = 1; k < STEPS && k * DROP < sunk; k++) { // pod prvním stupněm je zeď až dolů k poslednímu
      const d0 = k * DROP, d1 = Math.min(d0 + DROP, sunk), cut = NEWEL + (HOLE - NEWEL) * (k % 2 ? 0.36 : 0.64);
      out += `<path d="${poly([at(NEWEL, a, d0), at(HOLE, a, d0), at(HOLE, a, d1), at(NEWEL, a, d1)])}${line([at(cut, a, d0), at(cut, a, d1)])}" fill="${mix('#6b5a48', '#ffc45a', gold(d0 + 8) ** 1.1)}"/>`;
    }
    parts.push([Math.hypot(eye[0] + 60 * Math.sin(m), eye[2] - MID - 60 * Math.cos(m)), out]);
  }
  const pole = sunk > 0.5 ? `<path d="${poly(hull([...arc(NEWEL, 0, 2 * Math.PI, 0, 18), ...arc(NEWEL, 0, 2 * Math.PI, sunk, 18)]))}" fill="url(#kd-s)"/>` : '';
  parts.push([Math.hypot(eye[0], eye[2] - MID), `${pole}<path d="${poly(arc(NEWEL, 0, 2 * Math.PI, 0, 18))}" fill="#cfa03f"/><path d="${poly(arc(NEWEL * 0.5, 0, 2 * Math.PI, 0, 12))}" fill="${RED}"/>`]);
  const [gx, gy] = see(0, FLOOR + sunk, MID), haze = sunk > 0.5 ? `<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="${HOLE * 1.25}" fill="url(#kd-g)" stroke="none" opacity="${gold(sunk).toFixed(2)}"/>` : '';
  return `<g stroke="${INK}" stroke-width="1.400" stroke-linejoin="round">${wall}${parts.sort((p, q) => q[0] - p[0]).map((p) => p[1]).join('')}${haze}</g>`;
}
export const STAIR_DEFS = `<linearGradient id="kd-s"><stop offset="0" stop-color="#6a5a47"/><stop offset=".4" stop-color="#f1e8d6"/><stop offset="1" stop-color="#7d6b54"/></linearGradient><radialGradient id="kd-g"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".5"/><stop offset=".5" stop-color="#ffc65e" stop-opacity=".2"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient>`;
