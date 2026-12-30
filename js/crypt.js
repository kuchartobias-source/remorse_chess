// Schizma – levá místnost za dveřmi (stříbrný klíč): krypta osmi papežů velkého rozkolu. Vlevo leží ti z Říma,
// vpravo ti z Avignonu a z Pisy, vzadu mezi bílým a černým papežem stojí Smrt a pod ní prázdný stolec.
// Je tu tma, jen jediným okénkem ve klenbě svítí měsíc na velkou stříbrnou kadidelnici. Žhavý uhlík ji rozdýmá, udeří hrom
// (Zj 8,5), u hrobů se rozhoří svíce a na podlaze je vidět kámen, kolem kterého stojí v kruhu dvanáct lebek (js/skulls.js).
// Když hledí tak, jak míří trny na koruně v pravé místnosti, kadidelnice vyjede výš a z kamene je točité schodiště.
import { sfx } from './sound.js?v=76';
import { ring, skulls, RING } from './skulls.js?v=76';
import { censer, crown, stairs, HOLE, DEEP, DEFS as SILVER, STAIR_DEFS } from './censer.js?v=76';
import { AXLE, chains, pulley, defs as pulleyDefs } from './pulleys.js?v=76';
import { canvas, moved, painter } from './solid.js?v=76';
import { halo, ray, shine } from './light.js?v=76';
import { W, FAR, NEAR, L, FLOOR, MID, X, Y, IN, OUT, svg, rect, plane, saint, flame, snuffed, vault, glow, fly } from './space.js?v=76';

// ---------- rozměry ----------
// Stěny jsou vysoké S, nad nimi valená klenba o poloměru R. Podél stěn jsou od zadního rohu čtyři hroby po B.
const S = 520, R = 500, H = S + R, SPRING = FLOOR - S, B = 262, LONG = L; // LONG: jak dlouhé stěny a podlaha se kreslí; 3D místnost (js/lateran/behind.js) je má až za práh
const PLA = '#dccfb4', RUD = '#a4553f', RED = '#8d2f2c', INK = '#2b2019', GLD = '#cfa03f', BLU = '#27375f', BONE = '#efe5cc', MAR = '#ece5d6', BLK = '#2f2b36';

const kvet = (x, y, k = 1) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + 5 * k * Math.sin((a * Math.PI) / 180)).toFixed(1)}" cy="${(y - 5 * k * Math.cos((a * Math.PI) / 180)).toFixed(1)}" r="${3.4 * k}" fill="${RED}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${2.2 * k}" fill="${GLD}"/>`;
const DEFS = `<svg class="r-defs" width="0" height="0" aria-hidden="true"><defs>
  <pattern id="kr-z" width="150" height="112" patternUnits="userSpaceOnUse">${rect(0, 0, 150, 112, PLA)}<path d="M0 1.500H150M0 57.500H150M1.500 0V57M76.500 57V112" stroke="${RUD}" stroke-width="2.200"/><path d="M0 5.500H150M0 61.500H150M5.500 4V55M80.500 60V111" stroke="${RUD}" stroke-width="1" opacity=".6"/><path d="M78 40Q74 32 78 26M42 97Q38 89 42 83M117 97Q113 89 117 83" fill="none" stroke="#5c6b46" stroke-width="1.600"/>${kvet(78, 21)}${kvet(42, 78)}${kvet(117, 78)}</pattern>
  <pattern id="kr-t" width="28" height="24" patternUnits="userSpaceOnUse">${rect(0, 0, 28, 24, PLA)}<path d="M0 24L14 6L28 24H21L14 15L7 24Z" fill="${RED}"/><path d="M0 0H28L14 8Z" fill="${BLU}"/></pattern>
  <pattern id="kr-s" width="46" height="46" patternUnits="userSpaceOnUse">${rect(0, 0, 46, 46, BLU)}<g fill="#e3c372"><path d="M12 6L13.500 10.500L18 12L13.500 13.500L12 18L10.500 13.500L6 12L10.500 10.500Z"/><circle cx="35" cy="34" r="2"/><circle cx="35" cy="10" r="1.200"/><circle cx="11" cy="35" r="1.200"/></g></pattern>
  <pattern id="kr-u" width="60" height="58" patternUnits="userSpaceOnUse"><path d="M0 0H60V58H0Z" fill="#17100d"/><path d="M4 53H26M34 53H56M4 25H26M34 25H56" stroke="#8b7c61" stroke-width="5" stroke-linecap="round"/></pattern>
  <linearGradient id="kr-col" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#7f7059"/><stop offset=".34" stop-color="#efe5cf"/><stop offset="1" stop-color="#75664f"/></linearGradient>
  <linearGradient id="kr-sv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0b0713" stop-opacity=".4"/><stop offset=".16" stop-color="#0b0713" stop-opacity="0"/><stop offset=".86" stop-color="#0b0713" stop-opacity="0"/><stop offset="1" stop-color="#0b0713" stop-opacity=".5"/></linearGradient>
  <symbol id="kr-l" viewBox="0 0 40 46"><path d="M20 2C8 2 2 10 2 20C2 27 6 30 8 33V40C8 44 11 45 14 45H26C29 45 32 44 32 40V33C34 30 38 27 38 20C38 10 32 2 20 2Z" fill="${BONE}" stroke="${INK}" stroke-width="2"/><path d="M6.500 21C6.500 15 17 15.500 17 22C17 28.500 7.500 29 6.500 21ZM23 22C23 15.500 33.500 15 33.500 21C32.500 29 23 28.500 23 22ZM17.500 32L20 26.500L22.500 32Z" fill="${INK}"/><path d="M11 37H29M14.500 35V42M18.200 35V43M21.800 35V43M25.500 35V42" stroke="${INK}" stroke-width="1.300"/></symbol>
  <radialGradient id="kr-mz"><stop offset=".6" stop-color="#aabeff" stop-opacity=".55"/><stop offset="1" stop-color="#96acfa" stop-opacity="0"/></radialGradient>
  </defs></svg>`;

// ---------- hroby ----------
// nejblíž u vchodu první, vzadu poslední
const ROME = [['VRBANVS VI', '1378 – 1389'], ['BONIFATIVS IX', '1389 – 1404'], ['INNOCENTIVS VII', '1404 – 1406'], ['GREGORIVS XII', '1406 – 1415']];
const OTHER = [['CLEMENS VII', '1378 – 1394'], ['BENEDICTVS XIII', '1394 – 1423'], ['ALEXANDER V', '1409 – 1410'], ['IOANNES XXIII', '1410 – 1415']];
const LID = 322, CANDLES = [38, B - 38];

function tomb(x, [name, years], black) {
  const cx = x + B / 2, r = 88, sy = 188, a = `V${sy}A${r} ${r} 0 0 1 ${cx + r} ${sy}V${LID}`, ring = (w, rr) => `M${cx - rr} ${LID}V${sy}A${rr} ${rr} 0 0 1 ${cx + rr} ${sy}V${LID}`;
  const st = black ? BLK : MAR, lit = black ? '#56506a' : '#fffaf0', edge = black ? '#a58b53' : '#8d7c5f', ink = black ? '#e2c270' : '#5a2d1c', n = 13, arc = (Math.PI * (r + 11)) / n;
  let out = `<path d="M${cx - r} ${LID}${a}Z" fill="url(#kr-s)"/><circle cx="${cx}" cy="${LID - 78}" r="44" fill="#f0d58e" stroke="#8a5f1c" stroke-width="2.500"/>${saint('K', cx, LID + 4, 128, black)}`;
  // oblouk z klenáků ve dvou barvách
  out += `<path d="${ring(22, r + 11)}" fill="none" stroke="${INK}" stroke-width="26"/><path d="${ring(22, r + 11)}" fill="none" stroke="${black ? '#cfc6b4' : MAR}" stroke-width="22"/><path d="M${cx - r - 11} ${sy}A${r + 11} ${r + 11} 0 0 1 ${cx + r + 11} ${sy}" fill="none" stroke="${black ? BLK : RED}" stroke-width="22" stroke-dasharray="${arc.toFixed(2)} ${arc.toFixed(2)}"/>`;
  for (let y = sy + 22; y < LID; y += 44) out += rect(cx - r - 22, y, 22, 22, black ? BLK : RED) + rect(cx + r, y, 22, 22, black ? BLK : RED);
  // v cípech nad obloukem kvítky
  for (const k of [-1, 1]) out += `<circle cx="${cx + k * 92}" cy="86" r="17" fill="${PLA}" stroke="${INK}" stroke-width="2"/>${kvet(cx + k * 92, 86, 1.7)}`;
  // náhrobek: deska s římsou, na čele jméno a léta
  out += `<path d="M${x + 24} ${LID + 40}H${x + B - 24}V498H${x + 24}Z" fill="${st}" stroke="${INK}" stroke-width="2.500"/>`
    + `<path d="M${x + 30} ${LID + 4}H${x + B - 30}L${x + B - 16} ${LID + 26}V${LID + 40}H${x + 16}V${LID + 26}Z" fill="${st}" stroke="${INK}" stroke-width="2.500"/><path d="M${x + 17} ${LID + 27}H${x + B - 17}" stroke="${lit}" stroke-width="2.500"/>`
    + `<path d="M${x + 14} 498H${x + B - 14}V512H${x + 14}Z" fill="${st}" stroke="${INK}" stroke-width="2.500"/>`
    + `<path d="M${x + 36} ${LID + 52}H${x + B - 36}V488H${x + 36}Z" fill="none" stroke="${edge}" stroke-width="2.500"/><path d="M${x + 41} ${LID + 57}H${x + B - 41}V483H${x + 41}Z" fill="none" stroke="${edge}" stroke-width="1"/>`
    + `<text x="${cx}" y="${LID + 98}" text-anchor="middle" textLength="${Math.min(168, name.length * 17)}" lengthAdjust="spacingAndGlyphs" class="r-jmeno" fill="${ink}">${name}</text><path d="M${cx - 44} ${LID + 113}H${cx - 8}M${cx + 8} ${LID + 113}H${cx + 44}" stroke="${edge}" stroke-width="1.500"/><path d="M${cx} ${LID + 107}L${cx + 5} ${LID + 113}L${cx} ${LID + 119}L${cx - 5} ${LID + 113}Z" fill="${edge}"/><text x="${cx}" y="${LID + 143}" text-anchor="middle" class="r-leta" fill="${ink}">${years}</text>`;
  // svíce na desce
  for (const c of CANDLES) out += `<path d="M${x + c - 6} ${LID - 26}Q${x + c} ${LID - 29} ${x + c + 6} ${LID - 26}V${LID + 6}H${x + c - 6}Z" fill="#efe2c2" stroke="#6b5334" stroke-width="1.500"/><path d="M${x + c} ${LID - 27}V${LID - 33}" stroke="#2a1608" stroke-width="2"/><path d="M${x + c - 11} ${LID + 4}H${x + c + 11}V${LID + 9}H${x + c - 11}Z" fill="${GLD}" stroke="${INK}" stroke-width="1.300"/>`;
  return out;
}
const pier = (x) => rect(x - 17, 58, 34, S - 58, 'url(#kr-col)') + `<path d="M${x - 17} 96V${S - 40}M${x + 17} 96V${S - 40}" stroke="${INK}" stroke-width="1.500"/><path d="M${x - 27} 52H${x + 27}V64Q${x + 24} 92 ${x + 17} 100H${x - 17}Q${x - 24} 92 ${x - 27} 64Z" fill="#cdbd9d" stroke="${INK}" stroke-width="2"/><path d="M${x - 19} 70Q${x - 9} 96 ${x} 74Q${x + 9} 96 ${x + 19} 70" fill="none" stroke="${RED}" stroke-width="3.500"/>`
  + `<path d="M${x - 25} ${S}V${S - 20}H${x - 20}V${S - 38}H${x + 20}V${S - 20}H${x + 25}V${S}Z" fill="#cdbd9d" stroke="${INK}" stroke-width="2"/>`;

function sideWall(left, L = LONG) {
  const at = (d, w = 0) => (left ? L - d - w : d), who = left ? ROME : OTHER;
  let out = rect(0, 0, L, S, 'url(#kr-z)');
  for (let k = 0; k * B < L; k++) if (who[3 - k]) out += tomb(at(k * B, B), who[3 - k], !left);
  out += rect(0, 0, L, 52, '#43202a') + rect(0, 0, L, 5, GLD) + rect(0, 47, L, 5, GLD) + `<g transform="translate(0 14)">${rect(0, 0, L, 24, 'url(#kr-t)')}</g>`;
  for (let k = 0; k * B < L; k++) out += pier(at(k * B));
  return svg(L, S, out + rect(0, 0, L, S, 'url(#kr-sv)'));
}
// svíce u hrobů: plameny a jejich záře na stěně
const row = (left) => [0, 1, 2, 3].flatMap((k) => CANDLES.map((c, i) => ({ id: `${left ? 'kl' : 'kp'}${k}${i}`, x: (left ? L - (k + 1) * B : k * B) + c, d: `--d:${(1 + (3 - k) * 0.28 + i * 0.12 + (left ? 0 : 0.14)).toFixed(2)}s` })));
const halos = (left) => row(left).filter((s) => !snuffed.has(s.id)).map(({ x }) => `radial-gradient(circle 105px at ${x}px ${LID - 46}px, rgba(255, 196, 104, .5), rgba(255, 170, 80, .16) 46%, transparent)`).join(',') || 'none';
const candles = (left) => `<i class="r-svit" style="background:${halos(left)}"></i>${row(left).map(({ id, x, d }) => flame('', `left:${x - 12}px;top:${LID - 66}px;width:24px;height:36px;${d}`, id)).join('')}`;

// ---------- zadní stěna ----------
// Kostlivec z čar: nejdřív obrys, pak kost. h je výška, ruce [loket, dlaň] a nohy [koleno, chodidlo] v setinách výšky.
function bones(x, y, h, { l = [[-17, -62], [-26, -50]], r = [[17, -62], [26, -50]], p = [[-7, -22], [-8, 0]], q = [[7, -22], [8, 0]], tilt = 0 } = {}) {
  const k = h / 100, P = ([a, b]) => `${(x + a * k).toFixed(1)} ${(y + b * k).toFixed(1)}`, go = (...n) => 'M' + n.map(P).join('L');
  const foot = ([a, b], s) => [a + s * 6, b];
  const limbs = go([-9, -73], ...l) + go([9, -73], ...r) + go([-4.5, -42], ...p, foot(p[1], -1)) + go([4.5, -42], ...q, foot(q[1], 1)) + go([0, -79], [0, -43]) + go([-9, -73], [9, -73]);
  const ribs = [-69, -64.500, -60, -56].map((v, i) => `M${P([-8.500 + i * 0.9, v])}Q${P([0, v + 5])} ${P([8.500 - i * 0.9, v])}`).join('');
  const hip = `M${P([-8.500, -47])}Q${P([-5, -38])} ${P([0, -41])}Q${P([5, -38])} ${P([8.500, -47])}Q${P([0, -43.500])} ${P([-8.500, -47])}Z`;
  const [sx, sy] = [x, y - 89 * k], s = 21 * k;
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${limbs}${ribs}" stroke="${INK}" stroke-width="${(6.2 * k).toFixed(1)}"/><path d="${hip}" fill="${BONE}" stroke="${INK}" stroke-width="${(5.4 * k).toFixed(1)}"/><path d="${limbs}" stroke="${BONE}" stroke-width="${(3.1 * k).toFixed(1)}"/><path d="${ribs}" stroke="${BONE}" stroke-width="${(2 * k).toFixed(1)}"/><path d="${hip}" fill="${BONE}"/></g>`
    + `<g transform="rotate(${tilt} ${sx.toFixed(1)} ${sy.toFixed(1)})"><use href="#kr-l" x="${(sx - s / 2).toFixed(1)}" y="${(sy - s * 0.56).toFixed(1)}" width="${s.toFixed(1)}" height="${(s * 1.15).toFixed(1)}"/></g>`;
}

// výseč klenby: Smrt rozhoduje partii bílého a černého papeže
function lunette() {
  const c = W / 2, base = 486;
  let out = `<path d="M0 500A500 500 0 0 1 1000 500Z" fill="url(#kr-s)"/>`;
  out += `<g stroke="#e3c372" stroke-width="5" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return `<path d="M${(122 + 50 * Math.cos(a)).toFixed(1)} ${(372 + 50 * Math.sin(a)).toFixed(1)}L${(122 + 66 * Math.cos(a)).toFixed(1)} ${(372 + 66 * Math.sin(a)).toFixed(1)}"/>`; }).join('')}</g><circle cx="122" cy="372" r="42" fill="#f0cf74" stroke="${INK}" stroke-width="3"/><path d="M106 366H114M130 366H138M108 386Q122 396 136 386" stroke="#8a5f1c" stroke-width="3.500" fill="none" stroke-linecap="round"/>`;
  out += `<path d="M896 326A50 50 0 1 0 896 422A40 40 0 1 1 896 326Z" fill="#dfe3ee" stroke="${INK}" stroke-width="3"/>`;
  // Smrt v rudém plášti, s korunou, ruce drží oběma papežům na ramenou
  out += `<path d="M${c - 52} 178Q${c - 118} 250 ${c - 112} ${base}H${c + 112}Q${c + 118} 250 ${c + 52} 178Q${c} 212 ${c - 52} 178Z" fill="${RED}" stroke="${INK}" stroke-width="4"/><path d="M${c - 40} 230Q${c - 74} 330 ${c - 70} ${base}M${c + 40} 230Q${c + 74} 330 ${c + 70} ${base}" fill="none" stroke="#5e1c1f" stroke-width="5"/>`;
  out += bones(c, 520, 420, { l: [[-25, -66], [-41, -58]], r: [[25, -66], [41, -58]] });
  out += `<path d="M${c - 36} 116L${c - 42} 74L${c - 20} 92L${c} 62L${c + 20} 92L${c + 42} 74L${c + 36} 116Z" fill="${GLD}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><circle cx="${c}" cy="100" r="5.500" fill="${RED}"/><circle cx="${c - 20}" cy="103" r="4" fill="${BLU}"/><circle cx="${c + 20}" cy="103" r="4" fill="${BLU}"/>`;
  out += saint('K', c - 226, base, 292) + saint('K', c + 226, base, 292, true);
  // stůl se šachovnicí
  const top = 398, bot = 440, X0 = (t, i) => c + (i - 4) * (22 + 7 * t);
  out += `<path d="M${c - 124} ${bot}H${c + 124}V${base}H${c - 124}Z" fill="#6d4a2c" stroke="${INK}" stroke-width="3"/><path d="M${c - 96} ${bot + 14}H${c + 96}" stroke="#8f6640" stroke-width="4"/><path d="M${X0(0, 0) - 8} ${top - 4}H${X0(0, 8) + 8}L${X0(1, 8) + 10} ${bot + 4}H${X0(1, 0) - 10}Z" fill="#7d5733" stroke="${INK}" stroke-width="3"/>`;
  for (let y = 0; y < 4; y++) for (let i = 0; i < 8; i++) { const [a, b] = [y / 4, (y + 1) / 4], ya = top + (bot - top) * a, yb = top + (bot - top) * b; out += `<path d="M${X0(a, i).toFixed(1)} ${ya}L${X0(a, i + 1).toFixed(1)} ${ya}L${X0(b, i + 1).toFixed(1)} ${yb}L${X0(b, i).toFixed(1)} ${yb}Z" fill="${(i + y) % 2 ? '#4a2f1d' : '#ead9b4'}"/>`; }
  out += saint('N', c - 66, 424, 46) + saint('P', c - 26, 434, 38) + saint('P', c + 18, 420, 36, true) + saint('B', c + 62, 432, 46, true);
  return out + `<path d="M13 500A487 487 0 0 1 987 500" fill="none" stroke="${INK}" stroke-width="30"/><path d="M13 500A487 487 0 0 1 987 500" fill="none" stroke="${PLA}" stroke-width="25"/><path d="M13 500A487 487 0 0 1 987 500" fill="none" stroke="${RED}" stroke-width="13" stroke-dasharray="30 21"/>`;
}

// prázdný stolec s mozaikou
const throne = () => {
  const c = W / 2;
  return `<path d="M${c - 126} 1008V984H${c + 126}V1008ZM${c - 106} 984V962H${c + 106}V984Z" fill="${MAR}" stroke="${INK}" stroke-width="2.500"/><path d="M${c - 74} 962V690Q${c - 74} 626 ${c} 592Q${c + 74} 626 ${c + 74} 690V962Z" fill="${MAR}" stroke="${INK}" stroke-width="3"/><path d="M${c - 60} 846V692Q${c - 60} 638 ${c} 609Q${c + 60} 638 ${c + 60} 692V846Z" fill="url(#kr-s)" stroke="${GLD}" stroke-width="5"/><circle cx="${c}" cy="700" r="42" fill="${RED}" stroke="${GLD}" stroke-width="5"/><path d="M${c - 5} 672H${c + 5}V690H${c + 23}V700H${c + 5}V730H${c - 5}V700H${c - 23}V690H${c - 5}Z" fill="${GLD}"/><path d="M${c - 6} 592V572H${c - 18}V562H${c - 6}V550H${c + 6}V562H${c + 18}V572H${c + 6}V592Z" fill="${GLD}" stroke="${INK}" stroke-width="2"/>`
    + `<path d="M${c - 98} 962V824Q${c - 98} 806 ${c - 84} 806Q${c - 70} 806 ${c - 70} 824V962ZM${c + 98} 962V824Q${c + 98} 806 ${c + 84} 806Q${c + 70} 806 ${c + 70} 824V962Z" fill="${MAR}" stroke="${INK}" stroke-width="2.500"/><g transform="translate(${c - 92} 836)">${rect(0, 0, 16, 112, 'url(#kr-t)')}</g><g transform="translate(${c + 76} 836)">${rect(0, 0, 16, 112, 'url(#kr-t)')}</g><path d="M${c - 70} 846H${c + 70}V868H${c - 70}Z" fill="${RED}" stroke="${INK}" stroke-width="2.500"/><path d="M${c - 70} 868H${c + 70}V962H${c - 70}Z" fill="${MAR}" stroke="${INK}" stroke-width="2.500"/><g transform="translate(${c - 58} 880)">${rect(0, 0, 116, 70, 'url(#kr-t)')}</g>`;
};

function farWall() {
  let out = `<path d="M0 ${H}V500A500 500 0 0 1 1000 500V${H}Z" fill="url(#kr-z)"/>` + lunette();
  out += rect(0, 500, W, 62, '#43202a') + rect(0, 500, W, 5, GLD) + rect(0, 557, W, 5, GLD) + `<text x="38" y="542" textLength="382" class="r-napis">FIET VNVM OVILE</text><text x="580" y="542" textLength="382" class="r-napis">ET VNVS PASTOR</text>`;
  // tanec smrti: ke stolci jdou z obou stran, vždy figurka a její kostlivec
  const y = 776;
  out += rect(18, 580, 372, 204, '#c9a868') + rect(610, 580, 372, 204, '#c9a868') + `<path d="M18 740Q110 726 200 742T390 738V784H18ZM610 738Q700 726 790 742T982 740V784H610Z" fill="#7b8a55"/>`;
  const step = { p: [[-10, -23], [-16, -3]], q: [[8, -26], [4, -8]] }, step2 = { p: [[-8, -26], [-3, -9]], q: [[10, -22], [15, -2]] };
  out += bones(62, y, 166, { ...step, l: [[-16, -80], [-21, -94]], r: [[18, -64], [30, -56]], tilt: -9 }) + saint('B', 152, y, 138) + bones(244, y, 166, { ...step2, l: [[-18, -62], [-32, -57]], r: [[17, -66], [30, -60]], tilt: 8 }) + saint('N', 335, y, 134, true);
  out += saint('P', 665, y, 118) + bones(756, y, 166, { ...step, l: [[-17, -66], [-30, -60]], r: [[18, -62], [32, -57]], tilt: -8 }) + saint('Q', 848, y, 138, true) + bones(938, y, 166, { ...step2, l: [[-18, -64], [-30, -56]], r: [[16, -80], [21, -94]], tilt: 9 });
  out += [18, 610].map((x) => `<path d="M${x} 580H${x + 372}V784H${x}Z" fill="none" stroke="${INK}" stroke-width="9"/><path d="M${x} 580H${x + 372}V784H${x}Z" fill="none" stroke="${RED}" stroke-width="5"/>`).join('');
  // kostnice
  for (const x of [18, 610]) {
    out += rect(x, 800, 372, 206, '#17100d');
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const sx = x + 4 + i * 41 - (r % 2 ? 0 : 0), t = ((i * 7 + r * 5) % 5) - 2; out += `<g transform="rotate(${t * 3} ${sx + 18} ${826 + r * 51})"><use href="#kr-l" x="${sx}" y="${804 + r * 51}" width="37" height="43"/></g>`; }
    out += [847, 898, 949, 1000].map((v) => `<path d="M${x + 6} ${v}H${x + 366}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M${x + 6} ${v}H${x + 366}" stroke="#d9cba6" stroke-width="4" stroke-dasharray="52 6" stroke-linecap="round"/>`).join('') + `<path d="M${x} 800H${x + 372}V1006H${x}Z" fill="none" stroke="${INK}" stroke-width="10"/><path d="M${x} 800H${x + 372}V1006H${x}Z" fill="none" stroke="#b7a684" stroke-width="6"/>`;
  }
  out += throne() + rect(0, 1008, W, 12, '#b7a684');
  return svg(W, H, out + `<path d="M0 ${H}V500A500 500 0 0 1 1000 500V${H}" fill="none" stroke="${INK}" stroke-width="5"/>`);
}

// ---------- podlaha a klenba ----------
function floor(L = LONG) {
  let out = rect(0, 0, W, L, '#4c4238'), seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < L; y += 88) for (let x = -rnd() * 90; x < W;) { const w = 96 + rnd() * 96, k = Math.floor(rnd() * 5); out += rect(x + 2, y + 2, w - 4, 84, ['#b3a68e', '#a89a82', '#bdb09a', '#a0937c', '#b0a187'][k]) + (k === 2 ? `<path d="M${x + w * 0.3} ${y + 4}L${x + w * 0.42} ${y + 34}L${x + w * 0.36} ${y + 58}" fill="none" stroke="#6d5f4d" stroke-width="1.500"/>` : ''); x += w; }
  // pod kadidelnicí mramorový kruh: uprostřed kámen z dvanácti dílů (js/censer.js), kolem nápis a pletenec, na kterém stojí lebky
  const c = W / 2, m = MID - FAR, hoop = (r, stroke, w, more = '') => `<circle cx="${c}" cy="${m}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}"${more}/>`;
  out += `<circle cx="${c}" cy="${m}" r="236" fill="${MAR}" stroke="${INK}" stroke-width="4"/>` + hoop(226, RED, 12, ' stroke-dasharray="29.580 29.580"') + hoop(219, INK, 2) + hoop(163, INK, 2) + hoop(123, INK, 2) + hoop(113, '#a08f70', 17) + hoop(HOLE + 1, INK, 4);
  const braid = (s) => { let d = ''; for (let i = 0; i <= 180; i++) { const a = (i * Math.PI) / 90, r = RING + s * 15 * Math.sin(12 * a); d += `${i ? 'L' : 'M'}${(c + r * Math.sin(a)).toFixed(1)} ${(m - r * Math.cos(a)).toFixed(1)}`; } return `<path d="${d}Z" fill="none" stroke="${INK}" stroke-width="11"/><path d="${d}Z" fill="none" stroke="${s > 0 ? '#8a6238' : '#6d4a28'}" stroke-width="7.500"/>`; };
  const around = [...'PLECTENTES CORONAM DE SPINIS POSVERVNT SVPER CAPVT EIVS ✠ '].map((ch, i, all) => (ch === ' ' ? '' : `<text transform="translate(${c} ${m}) rotate(${((i * 360) / all.length - 90).toFixed(2)}) translate(0 -134)" text-anchor="middle" class="r-kolem">${ch}</text>`)).join('');
  return svg(W, L, out + braid(1) + braid(-1) + around);
}

const N = 7, WIN = 2; // pruhů na půlku klenby; ve kterém pruhu vpravo je okénko
const at = (i) => { const a = (Math.PI / 2) * (i / N); return [-R * Math.cos(a), SPRING - R * Math.sin(a)]; };
function sky(len, h, left, i) {
  let out = `<g transform="translate(${i % 2 ? 0 : 75} 0)"><path d="M-75 0H${len}V${h}H-75Z" fill="url(#kr-z)"/></g>`;
  for (let k = 0; k * B < len; k++) { const x = left ? len - k * B : k * B; out += rect(x - 22, 0, 44, h, INK) + rect(x - 20, 0, 40, h, '#cdbd9d') + `<path d="M${x - 20} ${h * 0.5}H${x + 20}M${x - 20} 0H${x + 20}" stroke="${INK}" stroke-width="1.500"/>${rect(x - 7, 0, 14, h, RED)}`; }
  if (!left && i === WIN) out += `<circle cx="${MID - FAR}" cy="${h / 2}" r="54" fill="#8b7c61" stroke="${INK}" stroke-width="3"/>`;
  return svg(len, h, out + `<path d="M0 0H${len}V${h}H0Z" fill="#070512" opacity="${(0.04 + 0.05 * i).toFixed(2)}"/>`);
}

// ---------- kadidelnice ----------
// Visí na dvou řetězech, které běží přes kladky u klenby k závažím (js/pulleys.js); mezi nimi je vidět na zadní stěnu.
// low a high je výška nad podlahou, než a když se otevře schodiště. Plátna mají jen takovou velikost, jakou kresby potřebují: [x, y, šířka, výška]
const HUNG = { low: 165, high: 345 }, TOWER = [-130, -330, 260, 620], TAHY = [-310, -520, 620, 420], BLOCK = (side) => [side > 0 ? 225 : -330, -525, 105, 375], shift = ([x, y]) => [-x, -y];
const REST = [0, 0, 760];

// obláček dýmu: nejdřív obrys všech kol, pak výplň, aby mezi nimi nebyly čáry
const PUFFS = [[36, 62, 22], [60, 40, 28], [88, 58, 23], [62, 68, 25]];
const PUFF = svg(124, 104, `<g fill="#b3a69a" stroke="#b3a69a" stroke-width="5">${PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><g fill="#f1eae0">${PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M44 40A18 18 0 0 1 76 34A13 13 0 0 1 66 52M26 66A12 12 0 0 0 46 74M76 72A15 15 0 0 0 101 62" fill="none" stroke="#c9bdb1" stroke-width="3.500" stroke-linecap="round"/>`);

// ---------- měkká světla (js/light.js) ----------
const EMBER = halo([[0, 255, 190, 90, 0.5], [0.45, 255, 160, 60, 0.16], [1, 255, 160, 60, 0]]); // záře kolem kadidelnice
const BELOW = halo([[0, 255, 222, 140, 0.1], [0.12, 255, 222, 140, 0.1], [0.3, 255, 210, 120, 0.24], [0.58, 255, 186, 88, 0.12], [1, 255, 186, 88, 0]]); // světlo ze schodiště
const GOLD = halo([[0, 255, 206, 110, 0], [0.36, 255, 206, 110, 0], [0.38, 255, 206, 110, 0.3], [0.66, 255, 180, 78, 0.12], [1, 255, 180, 78, 0]], 160); // a na podlaze kolem něj
const YES = halo([[0, 255, 238, 180, 0], [0.4, 255, 238, 180, 0], [0.6, 255, 238, 180, 0.95], [0.74, 255, 184, 74, 0.6], [1, 255, 184, 74, 0]], 96); // vlna, když lebky hledí správně

// ---------- stavba ----------
const PX = R * Math.cos(((WIN + 0.5) / N) * (Math.PI / 2)), PY = SPRING - R * Math.sin(((WIN + 0.5) / N) * (Math.PI / 2)); // okénko
const HANG = FLOOR - HUNG.low - 118; // střed kadidelnice
const LX = PX + ((0 - PX) * (FLOOR - PY)) / (HANG - PY); // kam na podlahu dopadne měsíc
// paprsek měsíce od okénka na kadidelnici a dolů, kde se ztrácí
const MOON = ray(W, H, [PX + W / 2, PY - SPRING + R], [LX + W / 2, H], 40, 112, [[0, 234, 240, 255, 0.66], [0.5, 204, 216, 255, 0.36], [0.74, 180, 196, 255, 0.12], [0.92, 180, 196, 255, 0]]);

function build() {
  const u = MID - FAR, v = NEAR - MID, fire = HANG, moon = [];
  const out = [
    plane(W, H, [-W / 2, FLOOR - H, FAR], X, Y, farWall() + glow(W / 2, fire - FLOOR + H, 'r-sv daleko'), 'r-t', '', 0.75),
    plane(L, S, [-W / 2, SPRING, NEAR], IN, Y, sideWall(true) + glow(v, fire - SPRING) + candles(true), 'r-t', '', 1),
    plane(L, S, [W / 2, SPRING, FAR], OUT, Y, sideWall(false) + glow(u, fire - SPRING) + candles(false), 'r-t', '', 1),
    plane(W, L, [-W / 2, FLOOR, FAR], X, OUT, `${floor()}${glow(W / 2, u)}<img class="r-zlato" src="${GOLD}" style="left:${W / 2}px;top:${u}px" alt=""><img class="r-ano" src="${YES}" style="left:${W / 2}px;top:${u}px" alt=""><div class="r-sachta" style="left:${W / 2 - PIT}px;top:${u - PIT}px"></div><i class="r-studna" style="left:${W / 2}px;top:${u}px"></i>`, 'r-t'),
    vault(at, N, (len, h, left, i) => sky(len, h, left, i) + glow(left ? v : u, h * (1.6 + i), 'r-sv nebe'), 'r-t', () => ''),
  ].join('');
  // okénko s měsícem: je vidět i ve tmě, a tak je to samostatný díl na svém pruhu klenby
  const [x0, y0] = at(WIN), [x1, y1] = at(WIN + 1), h = Math.hypot(x0 - x1, y0 - y1), ey = [(x1 - x0) / h, (y0 - y1) / h, 0], o = [-x1 - 0.8 * ey[1], y1 + 0.8 * ey[0], FAR];
  moon.push(plane(120, 120, [o[0] + ey[0] * (h / 2 - 60), o[1] + ey[1] * (h / 2 - 60), FAR + u - 60], OUT, ey, svg(120, 120, `<circle cx="60" cy="60" r="60" fill="url(#kr-mz)"/><circle cx="60" cy="60" r="38" fill="#e9eeff"/><path d="M60 22V98M22 60H98" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="60" r="39" fill="none" stroke="${INK}" stroke-width="3"/>`), 'r-okno'));
  const smoke = '<div class="r-dymy">' + [1, 2, 3, 4, 5, 6].map((i) => `<div class="r-dym d${i}">${PUFF}</div>`).join('') + '</div>';
  const beam = (z, cls) => plane(W, H, [-W / 2, FLOOR - H, z], X, Y, shine(MOON, 'r-luna'), 'r-kuzel ' + cls), board = ([x, y, w, h], inner, cls, fine = 0) => plane(w, h, [x, y, MID], X, Y, inner, cls, '', fine);
  return out + moon.join('') + beam(MID - 4, 'zadni') + plane(640, 640, [-320, FLOOR - 330, MID - 2], X, Y, shine(BELOW, 'r-zdola'), 'r-t')
    + plane(620, 620, [-310, HANG - 305, MID - 1], X, Y, `<div class="r-vys">${shine(EMBER, 'r-kruh')}</div>`, 'r-zar')
    + board(TAHY, '', 'r-tahy', 0.82) + board(BLOCK(-1), '', 'r-kladka r-t') + board(BLOCK(1), '', 'r-kladka r-t')
    + board(TOWER, `<div class="r-kyv"><div class="r-telo"></div><div class="r-vys">${smoke}</div></div>`, 'r-kad')
    + ring('r-t') + beam(MID + 2, '');
}

// ---------- co se hýbe ----------
const PIT = HOLE + 8, ease = (t) => t * t * (3 - 2 * t);
function live({ dlg, calm, solve }) {
  const kad = dlg.querySelector('.r-kad'), body = kad.querySelector('.r-kyv'), pit = dlg.querySelector('.r-sachta');
  const pulls = canvas(dlg.querySelector('.r-tahy > .r-q'), TAHY[2], TAHY[3]), tower = canvas(kad.querySelector('.r-telo'), TOWER[2], TOWER[3], SILVER, true), rise = [kad, dlg.querySelector('.r-zar')];
  const blocks = [...dlg.querySelectorAll('.r-kladka')].map((el, i) => { const side = i ? 1 : -1, box = BLOCK(side); return { side, move: shift(box), g: canvas(el, box[2], box[3], pulleyDefs(side)) }; });
  const hole = canvas(pit, 2 * PIT, 2 * PIT, `${STAIR_DEFS}<clipPath id="kr-o"><circle cx="${PIT}" cy="${PIT}" r="${HOLE}"/></clipPath>`, false);
  hole.setAttribute('clip-path', 'url(#kr-o)');
  // up a lid: výška kadidelnice a jejího víka, glow: žár, turn: pootočení, sunk: jak hluboko klesl kámen
  const at = { up: HUNG.low, lid: 0, glow: 0, turn: 0, sunk: 0 }, moves = new Map();
  let eye = REST, cup = [0, 0], raf = 0, hung = null, spun = null, dug = null, ready = false; // hung, spun, dug: odkud je nakreslená kadidelnice, kladky a schodiště; null: kreslit znovu
  const heads = skulls({ dlg, calm, solved: () => solve(open) });
  const jobs = [
    [() => moved(hung, eye, [0, FLOOR - at.up - 60, MID], 76), () => {
      const [svg, top, c] = censer(hung = eye, { ...at, shift: shift(TOWER) });
      tower.innerHTML = svg; cup = c;
      body.style.transformOrigin = `${top[0].toFixed(1)}px ${top[1].toFixed(1)}px`;
    }],
    // řetězy leží v rovině, na které se kreslí, a tak na pohledu nezáleží; kladky a závaží mají tloušťku
    [() => !spun || moved(spun, eye, [AXLE[0], AXLE[1] + 100, MID], 28), () => {
      const top = crown(at.up), rest = crown(HUNG.low);
      if (!spun) { pulls.innerHTML = `<g fill="none" stroke-linecap="round">${chains(top, rest, shift(TAHY))}</g>`; for (const e of rise) e.style.setProperty('--vys', `${(HUNG.low - at.up).toFixed(1)}px`); }
      spun = eye;
      for (const b of blocks) b.g.innerHTML = pulley(eye, top, rest, b.side, b.move);
    }],
    // schody se kreslí na rovinu podlahy a posouvají se tím víc, čím jsou hlouběji
    [() => !dug || (at.sunk > 0 && (Math.max(Math.abs(eye[0] - dug[0]), Math.abs(eye[2] - dug[2]), 1.4 * Math.abs(eye[1] - dug[1])) * at.sunk * 760) / (FLOOR + at.sunk - eye[1]) / (eye[2] - MID) > 0.8), () => { hole.innerHTML = stairs(dug = eye, at.sunk, PIT); }],
  ];
  const own = painter(jobs), all = painter([...jobs, ...heads.jobs]);
  const touch = (n) => { if (n === 'sunk') dug = null; else hung = null; if (n === 'up') spun = null; };
  // Plynulý přechod k daným hodnotám; way říká průběh od 0 do 1
  const step = (t) => {
    raf = 0;
    for (const [n, m] of moves) { const p = Math.max(0, Math.min(1, (t - m.t0) / m.ms)); at[n] = m.from + (m.to - m.from) * m.way(p); touch(n); if (p === 1) moves.delete(n); }
    own.run(true);
    if (moves.size && dlg.isConnected) raf = requestAnimationFrame(step);
  };
  const to = (values, ms = 0, way = ease) => {
    for (const [n, v] of Object.entries(values)) { moves.delete(n); if (ms && !calm) moves.set(n, { from: at[n], to: v, ms, way, t0: performance.now() }); else if (at[n] !== v) { at[n] = v; touch(n); } }
    if (moves.size) raf ||= requestAnimationFrame(step); else own.run(true);
  };
  return {
    heads, to,
    // kde je na obrazovce střed kadidelnice: změří se značkou v kresbě, s přepočtem přes prostorové natočení si prohlížeče nerozumějí stejně
    cup: () => { tower.insertAdjacentHTML('beforeend', `<circle cx="${cup[0]}" cy="${cup[1]}" r="1" fill="none"/>`); const m = tower.lastChild, r = m.getBoundingClientRect(); m.remove(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
    eye(e) {
      eye = e;
      heads.eye(e);
      if (ready) all.follow(); else { ready = true; all.run(true); }
    },
    sync(lit, done) { heads.sync(done); to({ up: done ? HUNG.high : HUNG.low, lid: 0, glow: +lit, sunk: done ? DEEP : 0 }); },
    wick: (el) => { const wall = el.parentElement.querySelector('.r-svit'); wall.style.background = halos(el.dataset.s[1] === 'l'); }, // se svíčkou zhasne i její záře na zdi
    tap: (e, close) => close && !dlg.classList.contains('hotovo') && heads.tap(e), // na lebky se dá sáhnout až zblízka
  };
}

// Víko se zvedne, uhlík zapadne dovnitř, okénka se rozžhaví a ze střechy se vyvalí dým. Pak udeří hrom, rozhoří se svíce
// a lebky na podlaze se jedna po druhé otočí od kamene k hráči.
async function play({ dlg, stage, calm, art, from, light, near, pause, life }) {
  sfx.chain(0);
  if (calm) { sfx.kindle(); light(); await pause(500); return; }
  const cup = life.cup(), x = cup.x - from.left - from.width * 0.41, y = cup.y - from.top - from.height * 0.63; // střed uhlíku, ne kleští
  life.heads.set(life.heads.look.map(() => 1));
  life.to({ lid: 74 }, 700);
  await pause(720);
  await fly(dlg, art, from, [[0, 0, 1, 0], [x * 0.6, Math.min(y, 0) - innerHeight * 0.16, 1.15, 0.55], [x, y, 0.5, 1]], 950, 'cubic-bezier(.4, 0, .5, 1)');
  sfx.kindle();
  dlg.classList.add('zhne', 'pred'); // vrstvy pro blesk se připraví v tichu před ním, aby se pak obraz nezadrhl
  life.to({ glow: 1 }, 600);
  await pause(650);
  life.to({ lid: 0 }, 700);
  sfx.lid(0.34);
  await pause(1100);
  // „a nastalo hromobití, hřmění, blesky a zemětřesení“
  sfx.thunder(0);
  dlg.classList.add('blesk');
  stage.animate([[0, 0], [7, -4], [-8, 5], [6, 3], [-5, -4], [4, 2], [-2, 1], [0, 0]].map(([p, q]) => ({ translate: `${p}px ${q}px` })), { duration: 820, delay: 90 });
  await pause(1400);
  light();
  dlg.classList.remove('blesk', 'pred');
  await pause(500);
  near(true);
  await pause(1000);
  for (const k of [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6]) { sfx.grind(); life.heads.turn(k, 480); await pause(120); }
  await pause(1000);
  near(false);
  dlg.classList.remove('zhne');
}

// Lebky hledí správně. Hráč to musí poznat hned s posledním klepnutím: všem naráz zaplanou oči, od kamene přeběhne po podlaze
// zlatá vlna a místnost se na okamžik rozzáří. Pak kadidelnice vyjede na řetězech výš a kámen pod ní klesá díl po dílu.
async function open({ dlg, calm, pause, life }) {
  life.heads.glow();
  if (calm) { sfx.stone(); dlg.classList.add('hotovo'); life.to({ up: HUNG.high, sunk: DEEP }); await pause(500); return; }
  dlg.classList.add('spravne');
  [0, 7, 12].forEach((k, i) => sfx.spark(k, i * 0.07));
  await pause(430); // poslední lebka se zatím dotočí
  sfx.stone();
  sfx.winch(2.200);
  life.to({ up: HUNG.high }, 2300);
  await pause(250);
  dlg.classList.add('hotovo');
  life.to({ sunk: DEEP }, 12 * 160, (t) => t);
  for (let k = 0; k < 12; k++) { await pause(160); sfx.slab(k); }
  await pause(700);
  dlg.classList.remove('spravne');
}
// klepnutí na kadidelnici: rozhoupe se, zakroutí a řetězy cinknou
const touch = ({ dlg, calm, life }) => {
  sfx.chain(0);
  if (calm) return;
  dlg.querySelector('.r-kyv').animate([0, 2.600, -2.200, 1.700, -1.200, 0.800, -0.400, 0].map((a) => ({ rotate: `z ${a}deg` })), { duration: 5200, easing: 'ease-in-out' });
  life.to({ turn: 1 }, 5200, (t) => 0.42 * Math.sin(t * 13) * (1 - t) ** 1.5);
};

// Dál cesta zatím nevede: první část končí nápisem, jakým písaři uzavírali knihu.
const end = { lines: ['Pokračování příště…', 'Explicit pars prima.'], merit: 'kamen' };

// malby pro 3D podobu místnosti, která je vidět pootevřenými dveřmi (js/lateran/behind.js)
export const paint = { DEFS, S, H, B, LID, CANDLES, HUNG, N, at, sideWall, farWall, floor, sky };
export const scene = { cls: 'krypta', use: 'dym', done: 'schody', end, item: 'uhlik', target: '.r-kad', near: { sel: '.r-studna, .r-leb', z: (half) => Math.min(480, half * 1.4 - 52), tilt: 42 }, defs: DEFS + '<i class="r-blesk"></i>', build, live, play, touch };
