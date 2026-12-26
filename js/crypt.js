// Schizma – levá místnost za dveřmi (stříbrný klíč): krypta osmi papežů velkého rozkolu. Vlevo leží ti z Říma,
// vpravo ti z Avignonu a z Pisy, vzadu mezi bílým a černým papežem stojí Smrt a pod ní prázdný stolec.
// Měsíc sem svítí jediným okénkem ve klenbě, a to na velkou stříbrnou kadidelnici. Žhavý uhlík ji rozdýmá,
// udeří hrom (Zj 8,5), u hrobů se rozhoří svíce a oheň otevře v podlaze schodiště; kadidelnice pak doutná natrvalo.
import { sfx } from './sound.js?v=70';
import { W, FAR, NEAR, L, FLOOR, MID, X, Y, IN, OUT, svg, rect, plane, stand, saint, flame, vault, glow, fly } from './space.js?v=70';

// ---------- rozměry ----------
// Stěny jsou vysoké S, nad nimi valená klenba o poloměru R. Podél stěn jsou od zadního rohu čtyři hroby po B.
const S = 520, R = 500, H = S + R, SPRING = FLOOR - S, B = 262;
const PLA = '#dccfb4', RUD = '#a4553f', RED = '#8d2f2c', INK = '#2b2019', GLD = '#cfa03f', BLU = '#27375f', BONE = '#efe5cc', MAR = '#ece5d6', BLK = '#2f2b36';

const kvet = (x, y, k = 1) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + 5 * k * Math.sin((a * Math.PI) / 180)).toFixed(1)}" cy="${(y - 5 * k * Math.cos((a * Math.PI) / 180)).toFixed(1)}" r="${3.4 * k}" fill="${RED}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${2.2 * k}" fill="${GLD}"/>`;
const DEFS = `<svg class="r-defs" width="0" height="0" aria-hidden="true"><defs>
  <pattern id="kr-z" width="150" height="112" patternUnits="userSpaceOnUse">${rect(0, 0, 150, 112, PLA)}<path d="M0 1.500H150M0 57.500H150M1.500 0V57M76.500 57V112" stroke="${RUD}" stroke-width="2.200"/><path d="M0 5.500H150M0 61.500H150M5.500 4V55M80.500 60V111" stroke="${RUD}" stroke-width="1" opacity=".6"/><path d="M78 40Q74 32 78 26M42 97Q38 89 42 83M117 97Q113 89 117 83" fill="none" stroke="#5c6b46" stroke-width="1.600"/>${kvet(78, 21)}${kvet(42, 78)}${kvet(117, 78)}</pattern>
  <pattern id="kr-t" width="28" height="24" patternUnits="userSpaceOnUse">${rect(0, 0, 28, 24, PLA)}<path d="M0 24L14 6L28 24H21L14 15L7 24Z" fill="${RED}"/><path d="M0 0H28L14 8Z" fill="${BLU}"/></pattern>
  <pattern id="kr-s" width="46" height="46" patternUnits="userSpaceOnUse">${rect(0, 0, 46, 46, BLU)}<g fill="#e3c372"><path d="M12 6L13.500 10.500L18 12L13.500 13.500L12 18L10.500 13.500L6 12L10.500 10.500Z"/><circle cx="35" cy="34" r="2"/><circle cx="35" cy="10" r="1.200"/><circle cx="11" cy="35" r="1.200"/></g></pattern>
  <pattern id="kr-u" width="60" height="58" patternUnits="userSpaceOnUse"><path d="M0 0H60V58H0Z" fill="#17100d"/><path d="M4 53H26M34 53H56M4 25H26M34 25H56" stroke="#8b7c61" stroke-width="5" stroke-linecap="round"/></pattern>
  <linearGradient id="kr-col" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#7f7059"/><stop offset=".34" stop-color="#efe5cf"/><stop offset="1" stop-color="#75664f"/></linearGradient>
  <linearGradient id="kr-ag" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5c616e"/><stop offset=".2" stop-color="#a9afbb"/><stop offset=".38" stop-color="#f7f9fc"/><stop offset=".62" stop-color="#b9bfca"/><stop offset="1" stop-color="#4c505c"/></linearGradient>
  <linearGradient id="kr-sv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0b0713" stop-opacity=".4"/><stop offset=".16" stop-color="#0b0713" stop-opacity="0"/><stop offset=".86" stop-color="#0b0713" stop-opacity="0"/><stop offset="1" stop-color="#0b0713" stop-opacity=".5"/></linearGradient>
  <linearGradient id="kr-pr" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e6ecff" stop-opacity=".5"/><stop offset=".55" stop-color="#cdd8ff" stop-opacity=".3"/><stop offset="1" stop-color="#b9c8ff" stop-opacity="0"/></linearGradient>
  <symbol id="kr-l" viewBox="0 0 40 46"><path d="M20 2C8 2 2 10 2 20C2 27 6 30 8 33V40C8 44 11 45 14 45H26C29 45 32 44 32 40V33C34 30 38 27 38 20C38 10 32 2 20 2Z" fill="${BONE}" stroke="${INK}" stroke-width="2"/><path d="M6.500 21C6.500 15 17 15.500 17 22C17 28.500 7.500 29 6.500 21ZM23 22C23 15.500 33.500 15 33.500 21C32.500 29 23 28.500 23 22ZM17.500 32L20 26.500L22.500 32Z" fill="${INK}"/><path d="M11 37H29M14.500 35V42M18.200 35V43M21.800 35V43M25.500 35V42" stroke="${INK}" stroke-width="1.300"/></symbol>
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

function sideWall(left) {
  const at = (d, w = 0) => (left ? L - d - w : d), who = left ? ROME : OTHER;
  let out = rect(0, 0, L, S, 'url(#kr-z)');
  for (let k = 0; k * B < L; k++) if (who[3 - k]) out += tomb(at(k * B, B), who[3 - k], !left);
  out += rect(0, 0, L, 52, '#43202a') + rect(0, 0, L, 5, GLD) + rect(0, 47, L, 5, GLD) + `<g transform="translate(0 14)">${rect(0, 0, L, 24, 'url(#kr-t)')}</g>`;
  for (let k = 0; k * B < L; k++) out += pier(at(k * B));
  return svg(L, S, out + rect(0, 0, L, S, 'url(#kr-sv)'));
}
// svíce u hrobů: plameny a jejich záře na stěně
const candles = (left) => {
  let fl = '', gl = [];
  for (let k = 0; k < 4; k++) for (const [i, c] of CANDLES.entries()) {
    const x = (left ? L - (k + 1) * B : k * B) + c, d = `--d:${(1 + (3 - k) * 0.28 + i * 0.12 + (left ? 0 : 0.14)).toFixed(2)}s`;
    fl += flame('', `left:${x - 12}px;top:${LID - 66}px;width:24px;height:36px;${d}`); gl.push(`radial-gradient(circle 105px at ${x}px ${LID - 46}px, rgba(255, 196, 104, .5), rgba(255, 170, 80, .16) 46%, transparent)`);
  }
  return `<i class="r-svit" style="background:${gl.join(',')}"></i>${fl}`;
};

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
function floor() {
  let out = rect(0, 0, W, L, '#4c4238'), seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < L; y += 88) for (let x = -rnd() * 90; x < W;) { const w = 96 + rnd() * 96, k = Math.floor(rnd() * 5); out += rect(x + 2, y + 2, w - 4, 84, ['#b3a68e', '#a89a82', '#bdb09a', '#a0937c', '#b0a187'][k]) + (k === 2 ? `<path d="M${x + w * 0.3} ${y + 4}L${x + w * 0.42} ${y + 34}L${x + w * 0.36} ${y + 58}" fill="none" stroke="#6d5f4d" stroke-width="1.500"/>` : ''); x += w; }
  // kruhové bludiště pod kadidelnicí, uprostřed šachta s točitým schodištěm (dokud neproběhne oheň, leží na ní kámen)
  const c = W / 2, m = MID - FAR, ring = (r, a, b) => `M${on(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${on(r, b)}`;
  out += `<circle cx="${c}" cy="${m}" r="212" fill="${MAR}" stroke="${INK}" stroke-width="4"/>`;
  let d = '';
  [[196, 188, 532], [172, 8, 262], [172, 278, 352], [148, 98, 440], [124, 8, 172], [124, 188, 352], [100, 278, 622], [76, 98, 262], [76, 278, 442], [58, 188, 532]].forEach(([r, a, b]) => { d += ring(r, a, b); });
  d += [[0, 172, 196], [0, 124, 148], [90, 148, 172], [90, 76, 100], [180, 172, 196], [180, 100, 124], [270, 148, 172], [270, 100, 124], [0, 58, 76]].map(([a, r0, r1]) => `M${on(r0, a)}L${on(r1, a)}`).join('');
  const n = 15, stairs = Array.from({ length: n }, (_, i) => { const a = 200 + (i * 360) / n, b = a + 360 / n + 0.6; return `<path d="M${on(7, a)}L${on(47, a)}A47 47 0 0 1 ${on(47, b)}L${on(7, b)}Z" fill="${mix('#22150f', '#ffcf70', (i / (n - 1)) ** 1.5)}" stroke="#2a1710" stroke-width="1.800"/>`; }).join('');
  return svg(W, L, out + `<path d="${d}" fill="none" stroke="#5b2a24" stroke-width="8" stroke-linecap="round"/><circle cx="${c}" cy="${m}" r="50" fill="#2a1710"/>${stairs}<circle cx="${c}" cy="${m}" r="8" fill="#fff1bf"/><circle cx="${c}" cy="${m}" r="48" fill="none" stroke="#8b7c61" stroke-width="5"/>`);
}
// bod bludiště na podlaze: poloměr a úhel (0 je od hráče, po směru hodin)
const on = (r, t) => `${(W / 2 + r * Math.sin((t * Math.PI) / 180)).toFixed(1)} ${(MID - FAR - r * Math.cos((t * Math.PI) / 180)).toFixed(1)}`;
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// Cesta bludištěm od vchodu do středu: [poloměr chodby, odkud, kam]. Proběhne jí oheň.
const WAY = [[184, 176, 4], [160, 4, 85], [136, 85, 184], [112, 184, 266], [88, 266, 95], [66, 95, 180]];
const way = () => {
  const d = `M${on(222, 176)}` + WAY.map(([r, a, b]) => `L${on(r, a)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${on(r, b)}`).join('') + `L${on(50, 180)}`;
  return `<div class="r-cesta">${svg(W, L, `<path d="${d}" pathLength="1000" class="zar"/><path d="${d}" pathLength="1000" class="ohen"/><path d="${d}" pathLength="1000" class="jadro"/><path d="${d}" pathLength="1000" class="jiskra"/>`)}</div>`;
};
// Kámen, který šachtu přikrývá: po ohni se odsune stranou
const cover = () => `<div class="r-kamen" style="left:${W / 2 - 60}px;top:${MID - FAR - 60}px">${svg(120, 128, `<ellipse cx="60" cy="66" rx="55" ry="55" fill="#140c0a"/><circle cx="60" cy="60" r="53" fill="${MAR}" stroke="${INK}" stroke-width="3"/><circle cx="60" cy="60" r="43" fill="${RED}" stroke="${INK}" stroke-width="2"/><path d="M54 28H66V49H85V60H66V93H54V60H35V49H54Z" fill="${GLD}" stroke="#5e3a12" stroke-width="1.500"/>`)}</div>`;

const N = 7, WIN = 2; // pruhů na půlku klenby; ve kterém pruhu vpravo je okénko
const at = (i) => { const a = (Math.PI / 2) * (i / N); return [-R * Math.cos(a), SPRING - R * Math.sin(a)]; };
function sky(len, h, left, i) {
  let out = `<g transform="translate(${i % 2 ? 0 : 75} 0)"><path d="M-75 0H${len}V${h}H-75Z" fill="url(#kr-z)"/></g>`;
  for (let k = 0; k * B < len; k++) { const x = left ? len - k * B : k * B; out += rect(x - 22, 0, 44, h, INK) + rect(x - 20, 0, 40, h, '#cdbd9d') + `<path d="M${x - 20} ${h * 0.5}H${x + 20}M${x - 20} 0H${x + 20}" stroke="${INK}" stroke-width="1.500"/>${rect(x - 7, 0, 14, h, RED)}`; }
  if (!left && i === WIN) { const u = MID - FAR, r = 46; out += `<circle cx="${u}" cy="${h / 2}" r="${r + 8}" fill="#8b7c61" stroke="${INK}" stroke-width="3"/><circle cx="${u}" cy="${h / 2}" r="${r - 6}" fill="#e9eeff"/><path d="M${u} ${h / 2 - r + 6}V${h / 2 + r - 6}M${u - r + 6} ${h / 2}H${u + r - 6}" stroke="${INK}" stroke-width="4"/>`; }
  return svg(len, h, out + `<path d="M0 0H${len}V${h}H0Z" fill="#070512" opacity="${(0.04 + 0.05 * i).toFixed(2)}"/>`);
}

// ---------- kadidelnice ----------
// visí na dvou řetězech od klenby, aby mezi nimi bylo vidět na zadní stěnu; víko (r-viko) se dá zvednout a prolamovaná okénka (r-okna) žhnou
const TH = FLOOR - 28 - (SPRING - R); // délka závěsu i s kadidelnicí
const AX = 262, AY = R - Math.sqrt(R * R - AX * AX); // kde jsou na klenbě oka řetězů
function censer() {
  const c = 120, y = TH - 300, link = (d) => `<path d="${d}" stroke="#17141b" stroke-width="8" stroke-dasharray="11 5"/><path d="${d}" stroke="#c9ced8" stroke-width="4.500" stroke-dasharray="9 7" stroke-dashoffset="-1"/>`;
  const lancet = (x, v, w, h) => `M${x - w} ${v}V${v - h}Q${x - w} ${v - h - w * 1.3} ${x} ${v - h - w * 2.1}Q${x + w} ${v - h - w * 1.3} ${x + w} ${v - h}V${v}Z`, four = (x, v, r) => `M${x} ${v - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}a${r} ${r} 0 0 1 0 ${2 * r}a${r} ${r} 0 0 1 ${-2 * r} 0a${r} ${r} 0 0 1 0 ${-2 * r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  const hook = (x) => `<circle cx="${x}" cy="${AY + 4}" r="11" fill="none" stroke="#17141b" stroke-width="10"/><circle cx="${x}" cy="${AY + 4}" r="11" fill="none" stroke="#8d929e" stroke-width="5"/>`;
  const st = `fill="url(#kr-ag)" stroke="#1a161d" stroke-width="2.800" stroke-linejoin="round"`;
  const lid = `<path d="M24 ${y + 174}V${y + 160}H216V${y + 174}Z" ${st}/><path d="M34 ${y + 160}V${y + 118}H206V${y + 160}Z" ${st}/><path d="M26 ${y + 118}L74 ${y + 70}H166L214 ${y + 118}Z" ${st}/><path d="M40 ${y + 106}H200M54 ${y + 92}H186M66 ${y + 80}H174" stroke="#6a6f7c" stroke-width="2"/><path d="M78 ${y + 70}V${y + 36}H162V${y + 70}Z" ${st}/><path d="M70 ${y + 36}L120 ${y - 40}L170 ${y + 36}Z" ${st}/><path d="M88 ${y + 22}H152M99 ${y + 5}H141M109 ${y - 12}H131" stroke="#6a6f7c" stroke-width="2"/><path d="M30 ${y + 118}V${y + 92}L40 ${y + 76}L50 ${y + 92}V${y + 104}M210 ${y + 118}V${y + 92}L200 ${y + 76}L190 ${y + 92}V${y + 104}" ${st}/>`
    + `<circle cx="${c}" cy="${y - 48}" r="9" ${st}/><g class="r-okna"><path d="${[54, 87, 120, 153, 186].map((x) => lancet(x, y + 155, 8, 13)).join('')}${[98, 120, 142].map((x) => lancet(x, y + 66, 6, 11)).join('')}"/></g>`;
  return svg(240, TH, `${hook(c - AX)}${hook(c + AX)}<g fill="none" stroke-linecap="round">${link(`M${c - 14} ${y - 222}L${c - AX} ${AY + 14}`)}${link(`M${c + 14} ${y - 222}L${c + AX} ${AY + 14}`)}${link(`M${c - 30} ${y - 196}L26 ${y + 176}`)}${link(`M${c + 30} ${y - 196}L214 ${y + 176}`)}</g>
    <g class="r-viko"><g fill="none" stroke-linecap="round">${link(`M${c} ${y - 196}V${y - 58}`)}</g>${lid}</g>
    <path d="M${c - 40} ${y - 204}Q${c} ${y - 228} ${c + 40} ${y - 204}Q${c + 40} ${y - 188} ${c} ${y - 186}Q${c - 40} ${y - 188} ${c - 40} ${y - 204}Z" ${st}/><circle cx="${c}" cy="${y - 222}" r="8" fill="none" stroke="#1a161d" stroke-width="8"/><circle cx="${c}" cy="${y - 222}" r="8" fill="none" stroke="#dfe3ea" stroke-width="4"/>
    <g class="r-uhli2"><ellipse cx="${c}" cy="${y + 180}" rx="88" ry="13"/></g><path d="M22 ${y + 180}Q28 ${y + 262} ${c} ${y + 270}Q212 ${y + 262} 218 ${y + 180}Z" ${st}/><path d="M48 ${y + 190}Q56 ${y + 246} 100 ${y + 262}M84 ${y + 192}Q88 ${y + 244} 110 ${y + 264}M156 ${y + 192}Q152 ${y + 244} 130 ${y + 264}M192 ${y + 190}Q184 ${y + 246} 140 ${y + 262}" fill="none" stroke="#6a6f7c" stroke-width="2.200"/>
    <path d="M16 ${y + 174}H224V${y + 188}H16Z" ${st}/><g class="r-okna"><path d="${[62, 100, 140, 178].map((x, i) => four(x, y + [214, 220, 220, 214][i], 5.500)).join('')}"/></g><path d="M88 ${y + 268}H152L158 ${y + 286}H82Z" ${st}/><path d="M72 ${y + 286}H168V${y + 298}H72Z" ${st}/>`);
}

// obláček dýmu: nejdřív obrys všech kol, pak výplň, aby mezi nimi nebyly čáry
const PUFFS = [[36, 62, 22], [60, 40, 28], [88, 58, 23], [62, 68, 25]];
const PUFF = svg(124, 104, `<g fill="#b3a69a" stroke="#b3a69a" stroke-width="5">${PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><g fill="#f1eae0">${PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M44 40A18 18 0 0 1 76 34A13 13 0 0 1 66 52M26 66A12 12 0 0 0 46 74M76 72A15 15 0 0 0 101 62" fill="none" stroke="#c9bdb1" stroke-width="3.500" stroke-linecap="round"/>`);

// ---------- stavba ----------
const PX = R * Math.cos(((WIN + 0.5) / N) * (Math.PI / 2)), PY = SPRING - R * Math.sin(((WIN + 0.5) / N) * (Math.PI / 2)); // okénko
const HANG = FLOOR - 170; // střed kadidelnice nad podlahou
const LX = PX + ((0 - PX) * (FLOOR - PY)) / (HANG - PY); // kam na podlahu dopadne měsíc

function build() {
  const u = MID - FAR, v = NEAR - MID, fire = HANG, night = (x, y, cls = '') => glow(x, y, 'r-noc ' + cls);
  const out = [
    plane(W, H, [-W / 2, FLOOR - H, FAR], X, Y, farWall() + glow(W / 2, fire - FLOOR + H, 'r-sv daleko') + night(W / 2, 760, 'daleko')),
    plane(L, S, [-W / 2, SPRING, NEAR], IN, Y, sideWall(true) + glow(v, fire - SPRING) + night(v, S) + candles(true)),
    plane(L, S, [W / 2, SPRING, FAR], OUT, Y, sideWall(false) + glow(u, fire - SPRING) + night(u, 60) + candles(false)),
    plane(W, L, [-W / 2, FLOOR, FAR], X, OUT, floor() + cover() + glow(W / 2, u) + `<i class="r-noc zem" style="--cx:${Math.round(LX + W / 2)}px;--cy:${u}px"></i><i class="r-mesic" style="left:${Math.round(LX + W / 2)}px;top:${u}px"></i>${way()}<i class="r-zlato" style="left:${W / 2}px;top:${u}px"></i><i class="r-studna" style="left:${W / 2}px;top:${u}px"></i>`),
    vault(at, N, (len, h, left, i) => sky(len, h, left, i) + glow(left ? v : u, h * (1.6 + i), 'r-sv nebe') + (left || i !== WIN ? night(left ? v : u, h * (i + 1)) : `<i class="r-noc okno" style="--cx:${u}px;--cy:${Math.round(h * (i + 1))}px;--ox:${u}px;--oy:${Math.round(h / 2)}px"></i><i class="r-okoli" style="left:${u}px;top:${Math.round(h / 2)}px"></i>`), '', () => ''),
  ].join('');
  // paprsek měsíce od okénka na podlahu a kadidelnice v něm
  const dx = LX - PX, dy = FLOOR - PY, len = Math.hypot(dx, dy), [nx, ny] = [dy / len, -dx / len], a = 44, b = 150 / nx, pt = (x, y) => `${(x + W / 2).toFixed(1)},${(y - SPRING + R).toFixed(1)}`;
  const ray = `<svg class="r-luna" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs><linearGradient id="kr-luna" gradientUnits="userSpaceOnUse" x1="${PX + W / 2}" y1="${PY - SPRING + R}" x2="${LX + W / 2}" y2="${H}"><stop offset="0" stop-color="#eaf0ff" stop-opacity=".62"/><stop offset=".5" stop-color="#ccd8ff" stop-opacity=".34"/><stop offset="1" stop-color="#b4c4ff" stop-opacity=".04"/></linearGradient></defs>`
    + [1, 0.8, 0.58].map((k) => `<polygon points="${pt(PX - nx * a * k, PY - ny * a * k)} ${pt(PX + nx * a * k, PY + ny * a * k)} ${pt(LX + b * k, FLOOR)} ${pt(LX - b * k, FLOOR)}" fill="url(#kr-luna)" opacity=".4"/>`).join('') + '</svg>';
  const smoke = '<div class="r-dymy">' + [1, 2, 3, 4, 5, 6].map((i) => `<div class="r-dym d${i}">${PUFF}</div>`).join('') + '</div>';
  return [out, plane(640, 640, [-320, FLOOR - 330, MID - 2], X, Y, '<i class="r-zdola"></i>') + stand(240, TH, 0, MID, `<div class="r-kyv"><i class="r-kruh"></i>${censer()}${smoke}</div>`, 'r-kad', 28) + plane(W, H, [-W / 2, SPRING - R, MID + 2], X, Y, ray, 'r-kuzel')];
}

// Víko se zvedne, uhlík zapadne dovnitř, okénka se rozžhaví a ze střechy se vyvalí dým. Pak udeří hrom,
// bludištěm proběhne oheň až do středu a kámen se tam odsune. Schodiště pod ním už zůstane otevřené.
async function play({ dlg, stage, target, calm, art, from, light, near, pause }) {
  const cup = target.querySelector('.r-uhli2').getBoundingClientRect(), x = cup.left + cup.width / 2 - from.left - from.width / 2, y = cup.top - from.top - from.height * 0.62;
  sfx.chain(0);
  if (calm) { sfx.kindle(); light(); await pause(500); return; }
  dlg.classList.add('otevrena', 'deje', 'zije');
  await pause(720);
  await fly(dlg, art, from, [[0, 0, 1, 0], [x * 0.6, Math.min(y, 0) - innerHeight * 0.16, 1.15, 0.55], [x, y, 0.5, 1]], 950, 'cubic-bezier(.4, 0, .5, 1)');
  sfx.kindle();
  dlg.classList.add('zhne');
  await pause(650);
  dlg.classList.remove('otevrena');
  sfx.lid(0.34);
  await pause(500);
  dlg.classList.add('pred'); // vrstvy pro blesk se připraví v tichu před ním, aby se pak obraz nezadrhl
  await pause(1000);
  // „a nastalo hromobití, hřmění, blesky a zemětřesení“
  sfx.thunder(0);
  dlg.classList.add('blesk');
  stage.animate([[0, 0], [7, -4], [-8, 5], [6, 3], [-5, -4], [4, 2], [-2, 1], [0, 0]].map(([p, q]) => ({ translate: `${p}px ${q}px` })), { duration: 820, delay: 90 });
  await pause(420);
  light();
  await pause(1900);
  near(true);
  await pause(1500);
  sfx.fuse(3.6);
  dlg.classList.add('bezi');
  await pause(3650);
  sfx.stone();
  dlg.classList.remove('deje');
  await pause(6000);
  near(false);
  dlg.classList.remove('blesk', 'zhne', 'bezi', 'pred');
}
// klepnutí na kadidelnici: rozhoupe se a řetězy cinknou
const touch = ({ dlg, calm }) => {
  sfx.chain(0);
  if (!calm) dlg.querySelector('.r-kad').animate([0, 2.6, -2.2, 1.7, -1.2, 0.8, -0.4, 0].map((a) => ({ rotate: `z ${a}deg` })), { duration: 5200, easing: 'ease-in-out' });
};

export const scene = { cls: 'krypta', use: 'dym', item: 'uhlik', target: '.r-kad', near: { sel: '.r-studna', z: 330, y: 170, tilt: 25 }, defs: DEFS, build, play, touch };
