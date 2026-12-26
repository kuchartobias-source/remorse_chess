// Schizma – kresby předmětů, které hráč najde: klíče od Vatikánu (svíčky na úvodu), žhavý uhlík (dokončená výuka)
// a srdce Serafína (kdo ho porazí bez pomoci). Hodí se u dveří v partii na jednom zařízení a v místnostech za nimi.

const GOLD = { base: '#e3b953', lit: '#f8e5a6', dim: '#b07b25', line: '#38200a' };
const SILVER = { base: '#cfd3da', lit: '#f5f7fa', dim: '#8b919d', line: '#26262c' };
const RED = '#a3201a', DEEP = '#5a0f0e';

// Klíč stojí svisle: střed oka v (0, 0), dřík nahoru, zub vlevo. Zub má průřez do kříže.
const TOP = -160;
const BOW = 'M0 -28A28 28 0 1 1 0 28A28 28 0 1 1 0 -28Z';
const HOLE = 'M0 -17.500A8.750 8.750 0 0 0 -8.750 -8.750A8.750 8.750 0 0 0 -8.750 8.750A8.750 8.750 0 0 0 8.750 8.750A8.750 8.750 0 0 0 8.750 -8.750A8.750 8.750 0 0 0 0 -17.500Z'; // čtyřlist
const BIT = 'M-3 -156H-18V-149H-25V-156H-41V-140H-34V-133H-41V-117H-25V-124H-18V-117H-3Z';
const CROSS = 'M-24.500 -144.500H-18.500V-139.500H-13.500V-133.500H-18.500V-128.500H-24.500V-133.500H-29.500V-139.500H-24.500Z';
const key = (c) => `<g stroke="${c.line}" stroke-width="1.700" stroke-linejoin="round">
  <path d="${BIT}${CROSS}" fill="${c.base}" fill-rule="evenodd"/>
  <path d="M-4.600 -26V${TOP}H4.600V-26Z" fill="${c.base}"/>
  <path d="M-6.500 ${TOP + 2}Q-6.500 ${TOP - 9} 0 ${TOP - 12}Q6.500 ${TOP - 9} 6.500 ${TOP + 2}Z" fill="${c.base}"/>
  <path d="M-7 -112H7V-106H-7ZM-9.500 -40H9.500V-33H-9.500Z" fill="${c.lit}"/><path d="M-7.500 -47H7.500V-40H-7.500ZM-7 -33H7V-26H-7Z" fill="${c.dim}"/>
  <path d="${BOW}${HOLE}" fill="${c.base}" fill-rule="evenodd"/>
  <circle cx="-30" cy="0" r="4.600" fill="${c.lit}"/><circle cx="30" cy="0" r="4.600" fill="${c.lit}"/><circle cx="0" cy="30" r="4.600" fill="${c.lit}"/></g>
  <g fill="none" stroke-linecap="round"><path d="M2.300 -104V-49M2.300 -114V${TOP + 2}" stroke="${c.lit}" stroke-width="2"/><path d="M-2.600 -104V-49" stroke="${c.dim}" stroke-width="1.700"/>
  <path d="M-19.500 -16.500A25.500 25.500 0 0 1 19.500 -16.500" stroke="${c.lit}" stroke-width="1.800"/><path d="M19.500 16.500A25.500 25.500 0 0 1 -19.500 16.500" stroke="${c.dim}" stroke-width="2"/>
  <path d="M-38.500 -153.500H-27.500M-15.500 -153.500H-6" stroke="${c.lit}" stroke-width="1.600"/></g>`;

const cord = (d) => `<path d="${d}" stroke="${DEEP}" stroke-width="6"/><path d="${d}" stroke="${RED}" stroke-width="3.800"/>`;

const CORDS = `<g fill="none">${cord('M60.800 145.500C60.800 166 85 173.500 100 166.500C115 173.500 139.200 166 139.200 145.500')}</g>`
  + `<g fill="none" stroke-linecap="round">${cord('M97 86C90 117 92 144 100 166.500C108 144 110 117 103 86')}${cord('M90 81L110 91M110 81L90 91')}</g>`;
const tassel = (x, y) => `<g transform="translate(${x} ${y})"><g stroke="${DEEP}" stroke-width="1.300" stroke-linejoin="round" fill="${RED}"><path d="M-5 5H5L8 24H-8Z"/><circle cy="2" r="5"/></g><path d="M-3.500 9L-4.500 23M0 9V23M3.500 9L4.500 23" stroke="${DEEP}" stroke-width="1"/></g>`;

// Celý znak: střed zkřížení v (100, 86). Odemčené dveře si svůj klíč nechají: pravé zlatý, levé stříbrný.
const GOLDEN = `<g transform="translate(100 86) rotate(-45) translate(0 64)">${key(GOLD)}</g>`;
const SILVERN = `<g transform="translate(100 86) scale(-1 1) rotate(-45) translate(0 64)">${key(SILVER)}</g>`;
// Všechny předměty vyplňují stejně velký čtverec: x, y a strana jsou obrys pevné kresby, záře a jiskry smějí přes okraj.
const box = (x, y, side, inner) => `<svg viewBox="${x} ${y} ${side} ${side}" style="overflow:visible" aria-hidden="true">${inner}</svg>`;
export const keysSVG = () => box(4.9, 4.5, 190, SILVERN + GOLDEN + CORDS + tassel(100, 166.5));
const LOOP = `<g fill="none" stroke-linecap="round">${cord('M50 148C53 160 63 158 70 166.500C73 157 66 151 60 147')}</g>${tassel(70, 166.5)}`;
export const silverSVG = () => box(18.7, 8, 183, SILVERN + LOOP);
export const goldLeftSVG = () => box(-1.7, 8, 183, `${GOLDEN}<g transform="translate(200 0) scale(-1 1)">${LOOP}</g>`);
// samotný klíč, jak letí do zámku, na celé ploše znaku 200 × 192
export const flyingKey = (silver) => `<svg viewBox="0 0 200 192" aria-hidden="true">${silver ? SILVERN : GOLDEN}</svg>`;
export const METAL = { gold: GOLD, silver: SILVER };
// třapec na šňůrce u klíče v zámku: z oka [a, b] přes jeho okraj [x, y] a dolů; k je zvětšení podle hloubky
export const lockTassel = ([a, b], [x, y], k) => {
  const f = (v) => v.toFixed(1), rope = `M${f(a)} ${f(b)}Q${f((a + x) / 2 - 0.6 * k)} ${f((b + y) / 2)} ${f(x)} ${f(y)}C${f(x + 0.9 * k)} ${f(y + 4 * k)} ${f(x - 1.1 * k)} ${f(y + 7 * k)} ${f(x)} ${f(y + 11 * k)}`;
  return `<g fill="none" stroke-linecap="round"><path d="${rope}" stroke="${DEEP}" stroke-width="${f(2.5 * k)}"/><path d="${rope}" stroke="${RED}" stroke-width="${f(1.6 * k)}"/><path d="${rope}" stroke="#d9695a" stroke-width="${f(0.5 * k)}" transform="translate(-.3 -.2)"/></g>
  <g transform="translate(${f(x)} ${f(y + 11 * k)}) scale(${k.toFixed(3)})"><path d="M-2 2.500H2L3.600 12Q0 13.400 -3.600 12Z" fill="${RED}" stroke="${DEEP}" stroke-width="1" stroke-linejoin="round"/><path d="M.9 3.200L2.700 11.900L3.500 11.600L1.900 3Z" fill="${DEEP}" opacity=".7"/><path d="M-1.300 3.200L-2.300 11.900M-.2 3.200V12.400" stroke="${DEEP}" stroke-width=".5"/><path d="M-1.700 3.400L-2.900 11.400" stroke="#d9695a" stroke-width=".6"/>
  <circle cy="1.200" r="2.600" fill="${RED}" stroke="${DEEP}" stroke-width=".9"/><circle cx="-.8" cy=".4" r=".8" fill="#e28476"/><path d="M-2 3.100Q0 4 2 3.100" stroke="#e3b953" stroke-width="1" fill="none"/></g>`;
};

// Žhavý uhlík v kleštích: serafín ho vzal z oltáře (Iz 6,6)
let uid = 0; // každá kresba má vlastní přechody: odkaz na přechod ve skrytém prvku by prohlížeč nenašel
export const coalSVG = (k = 'k' + ++uid) => box(18.8, -1, 99, `<defs><radialGradient id="${k}-z"><stop offset="0" stop-color="#ff9a30" stop-opacity=".5"/><stop offset=".55" stop-color="#e8571a" stop-opacity=".18"/><stop offset="1" stop-color="#e8571a" stop-opacity="0"/></radialGradient>
  <radialGradient id="${k}-k" cx=".45" cy=".78" r=".75"><stop offset="0" stop-color="#ffb84a"/><stop offset=".32" stop-color="#e5591b"/><stop offset=".68" stop-color="#7c1d12"/><stop offset="1" stop-color="#2a100d"/></radialGradient></defs>
  <circle cx="50" cy="72" r="48" fill="url(#${k}-z)"/>
  <g stroke="#17110d" stroke-width="1.700" stroke-linejoin="round"><path d="M112 6L117 11L75 62Q72 70 76 80L69 82Q63 72 67 60Z" fill="#8b8078"/></g>
  <path d="M24 74L30 57L44 48L60 50L73 61L75 78L63 93L44 97L30 90Z" fill="url(#${k}-k)" stroke="#1c0b08" stroke-width="2.200" stroke-linejoin="round"/>
  <g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M31 74L43 71L49 60L46 52M43 71L48 83L62 84L68 74L60 64L49 60M48 83L43 92M62 84L64 90" stroke="#ff8a22" stroke-width="4"/><path d="M31 74L43 71L49 60L46 52M43 71L48 83L62 84L68 74L60 64L49 60M48 83L43 92" stroke="#ffe08a" stroke-width="1.700"/></g>
  <g stroke="#17110d" stroke-width="1.700" stroke-linejoin="round"><path d="M104 0L110 4L58 50Q48 55 36 53L33 46Q45 47 52 42Z" fill="#a89c92"/><path d="M84 25L92 33" stroke="#c9983c" stroke-width="5" stroke-linecap="round"/><circle cx="88" cy="29" r="4.600" fill="#e3bb5c"/></g>
  <g fill="#ef8f1c"><path d="M20 50C17 45 21 41 20 36C25 40 26 47 23 51Z"/><path d="M34 38C30 32 36 26 34 19C41 25 42 33 38 39Z"/></g><path d="M36 37C34.500 34 37 31 36.500 28C39.500 31 39.500 35 38 38Z" fill="#fff0a6"/>
  <g fill="#ffc95e"><circle cx="14" cy="62" r="1.900"/><circle cx="48" cy="24" r="1.700"/><circle cx="26" cy="22" r="1.500"/></g>`);

// Srdce Serafína: pořád hoří a kolem něj zůstalo šest křídel (dvě nahoru, dvě do stran, dvě dolů, Iz 6,2)
const rad = (a) => (a * Math.PI) / 180;
// pero od kořene (x, y) pod úhlem a, délky l; w je šířka a b ohnutí špičky
const quill = (x, y, a, l, w, b) => {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a)), q = (u, v) => `${(x + u * l * c - v * s).toFixed(1)} ${(y + u * l * s + v * c).toFixed(1)}`;
  return `M${q(0, 0)}C${q(0.3, -w + b * 0.3)} ${q(0.75, -w * 0.9 + b * 0.7)} ${q(1, b)}C${q(0.8, w * 0.75 + b * 0.75)} ${q(0.35, w + b * 0.3)} ${q(0, 0)}Z`;
};
// křídlo: vějíř letek od nejdelší, přes ně krátké krycí peří
export function wing(x, y, a, l, { n = 6, fan = 13, w = 4.6, bend = 5, cut = 0.1 } = {}) {
  let out = '', over = '';
  for (let i = n - 1; i >= 0; i--) out += quill(x, y, a + fan * i, l * (1 - cut * i), w, bend * (1 - i / n));
  for (let i = n - 2; i >= 0; i--) over += quill(x, y, a + fan * 0.4 + fan * 0.95 * i, l * 0.52 * (1 - cut * i), w * 0.85, bend * 0.4);
  return [out, over];
}
export const HEART = 'M60 98C45 86 34.500 75 34.500 60.500C34.500 50 42 43 50 43C55 43 58.500 45.500 60 49.500C61.500 45.500 65 43 70 43C78 43 85.500 50 85.500 60.500C85.500 75 75 86 60 98Z';
// samo srdce s plamenem; v místnosti hoří v pánvi a křídla má z ohně
const ember = (k) => `<radialGradient id="${k}-s" cx=".42" cy=".36" r=".78"><stop offset="0" stop-color="#ffc95c"/><stop offset=".26" stop-color="#f0632a"/><stop offset=".62" stop-color="#b3161d"/><stop offset="1" stop-color="#4d0710"/></radialGradient>`;
const core = (k) => `<g><path d="M60 51C50 45 49 36 54 29C55 34 57.500 35 58.500 32C59.500 26 57 21 62 12C62.500 21 70.500 26 70.500 36C70.500 43 66 48 60 51Z" fill="#ff8a1f" stroke="#7a1d0a" stroke-width="1.100"/><path d="M60 50C55 45.500 55 40 58 36C59 39.500 61.500 38 62 33C67 39 66 46 60 50Z" fill="#fff0a0"/>
  <path d="${HEART}" fill="url(#${k}-s)" stroke="#2b0409" stroke-width="2.200" stroke-linejoin="round"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M60 50L56.500 59L62.500 67L56 76L60 88M56.500 59L46 63L42 72M62.500 67L73 71M56 76L49 80" stroke="#ff8a2a" stroke-width="3.400"/><path d="M60 50L56.500 59L62.500 67L56 76L60 88M56.500 59L46 63M62.500 67L73 71" stroke="#ffeaa0" stroke-width="1.400"/><path d="M40.500 57C41 51.500 45 48 50 48" stroke="#ffe3b8" stroke-width="2.200" opacity=".85"/></g>
  <path d="M69 52.500Q76.500 54.500 79 63Q70.500 61.500 69 52.500Z" fill="#fff6cf" stroke="#6d0f12" stroke-width="1.300" stroke-linejoin="round"/><path d="M60 97.500C56.800 103 56 105 56 106.800A4 4 0 0 0 64 106.800C64 105 63.200 103 60 97.500Z" fill="#ffd45e" stroke="#6b3a08" stroke-width="1.100"/><path d="M58.200 106.500A1.800 1.800 0 0 0 59.500 108.500" stroke="#fff6cf" stroke-width="1" fill="none" stroke-linecap="round"/></g>`;
export const coreSVG = (k = 'k' + ++uid) => `<svg viewBox="28 8 64 104" aria-hidden="true"><defs>${ember(k)}</defs>${core(k)}</svg>`;
export const heartSVG = (k = 'k' + ++uid) => {
  const half = [wing(47, 78, 108, 42, { n: 5, fan: 11, w: 4.2, bend: -4 }), wing(44, 62, 189, 45, { n: 6, fan: -12, w: 4.6, bend: 6 }), wing(50, 50, 247, 46, { n: 5, fan: -12, w: 4.4, bend: 5 })];
  const side = half.map(([a, b]) => `<path d="${a}" fill="url(#${k}-w)"/><path d="${b}" fill="url(#${k}-v)"/>`).join('');
  return box(0, 2.4, 120, `<defs><radialGradient id="${k}-z"><stop offset="0" stop-color="#ffd879" stop-opacity=".62"/><stop offset=".5" stop-color="#ff8f2e" stop-opacity=".2"/><stop offset="1" stop-color="#ff7a1c" stop-opacity="0"/></radialGradient>
  <radialGradient id="${k}-w" gradientUnits="userSpaceOnUse" cx="60" cy="62" r="60"><stop offset=".25" stop-color="#ffe9a6"/><stop offset=".55" stop-color="#f3b040"/><stop offset=".82" stop-color="#dd5c1f"/><stop offset="1" stop-color="#a32a17"/></radialGradient>
  <radialGradient id="${k}-v" gradientUnits="userSpaceOnUse" cx="60" cy="62" r="42"><stop offset=".3" stop-color="#fffbe6"/><stop offset=".7" stop-color="#ffd978"/><stop offset="1" stop-color="#f09a34"/></radialGradient>
  ${ember(k)}</defs>
  <circle cx="60" cy="62" r="58" fill="url(#${k}-z)"/>
  <g stroke="#4a1408" stroke-width=".9" stroke-linejoin="round">${side}<g transform="translate(120 0) scale(-1 1)">${side}</g></g>
  ${core(k)}
  <g fill="#ffd879"><circle cx="30" cy="26" r="1.600"/><circle cx="91" cy="22" r="1.400"/><circle cx="60" cy="5" r="1.500"/><circle cx="22" cy="92" r="1.300"/><circle cx="99" cy="90" r="1.500"/></g>`);
};
