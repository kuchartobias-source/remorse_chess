// Schizma – kresby předmětů, které hráč najde: klíče od Vatikánu (svíčky na úvodu), žhavý uhlík (poražený Serafín)
// a poutnická lucerna (dokončená výuka). Hodí se u dveří v partii na jednom zařízení a v místnosti za nimi.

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

// Celý znak: střed zkřížení v (100, 86). Po odemčení zůstane zlatý klíč ve dveřích a hráči jen stříbrný.
const GOLDEN = `<g transform="translate(100 86) rotate(-45) translate(0 64)">${key(GOLD)}</g>`;
const SILVERN = `<g transform="translate(100 86) scale(-1 1) rotate(-45) translate(0 64)">${key(SILVER)}</g>`;
const keysBox = (inner) => `<svg viewBox="0 0 200 192" aria-hidden="true">${inner}</svg>`;
export const keysSVG = () => keysBox(SILVERN + GOLDEN + CORDS + tassel(100, 166.5));
export const silverSVG = () => keysBox(`${SILVERN}<g fill="none" stroke-linecap="round">${cord('M50 148C53 160 63 158 70 166.500C73 157 66 151 60 147')}</g>${tassel(70, 166.5)}`);
export const goldSVG = () => keysBox(GOLDEN);
// oko zlatého klíče, jak trčí ze zámku (střed v počátku, poloměr 28)
export const BOW_IN_LOCK = `<g stroke="${GOLD.line}" stroke-width="2.600" stroke-linejoin="round"><path d="${BOW}${HOLE}" fill="${GOLD.base}" fill-rule="evenodd"/><circle cx="-30" r="5" fill="${GOLD.lit}"/><circle cx="30" r="5" fill="${GOLD.lit}"/><circle cy="30" r="5" fill="${GOLD.lit}"/></g><path d="M-19.500 -16.500A25.500 25.500 0 0 1 19.500 -16.500" fill="none" stroke="${GOLD.lit}" stroke-width="2.600" stroke-linecap="round"/>`;
export const lockTassel = () => `<g fill="none">${cord('M0 22C-9 40 6 52 0 70')}</g><g transform="translate(0 68) scale(1.350)">${tassel(0, 0)}</g>`;

// Žhavý uhlík v kleštích: serafín ho vzal z oltáře (Iz 6,6)
let uid = 0; // každá kresba má vlastní přechody: odkaz na přechod ve skrytém prvku by prohlížeč nenašel
export const coalSVG = (k = 'k' + ++uid) => `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="${k}-z"><stop offset="0" stop-color="#ff9a30" stop-opacity=".5"/><stop offset=".55" stop-color="#e8571a" stop-opacity=".18"/><stop offset="1" stop-color="#e8571a" stop-opacity="0"/></radialGradient>
  <radialGradient id="${k}-k" cx=".45" cy=".78" r=".75"><stop offset="0" stop-color="#ffb84a"/><stop offset=".32" stop-color="#e5591b"/><stop offset=".68" stop-color="#7c1d12"/><stop offset="1" stop-color="#2a100d"/></radialGradient></defs>
  <circle cx="50" cy="72" r="48" fill="url(#${k}-z)"/>
  <g stroke="#17110d" stroke-width="1.700" stroke-linejoin="round"><path d="M112 6L117 11L75 62Q72 70 76 80L69 82Q63 72 67 60Z" fill="#8b8078"/></g>
  <path d="M24 74L30 57L44 48L60 50L73 61L75 78L63 93L44 97L30 90Z" fill="url(#${k}-k)" stroke="#1c0b08" stroke-width="2.200" stroke-linejoin="round"/>
  <g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M31 74L43 71L49 60L46 52M43 71L48 83L62 84L68 74L60 64L49 60M48 83L43 92M62 84L64 90" stroke="#ff8a22" stroke-width="4"/><path d="M31 74L43 71L49 60L46 52M43 71L48 83L62 84L68 74L60 64L49 60M48 83L43 92" stroke="#ffe08a" stroke-width="1.700"/></g>
  <g stroke="#17110d" stroke-width="1.700" stroke-linejoin="round"><path d="M104 0L110 4L58 50Q48 55 36 53L33 46Q45 47 52 42Z" fill="#a89c92"/><path d="M84 25L92 33" stroke="#c9983c" stroke-width="5" stroke-linecap="round"/><circle cx="88" cy="29" r="4.600" fill="#e3bb5c"/></g>
  <g fill="#ef8f1c"><path d="M20 50C17 45 21 41 20 36C25 40 26 47 23 51Z"/><path d="M34 38C30 32 36 26 34 19C41 25 42 33 38 39Z"/></g><path d="M36 37C34.500 34 37 31 36.500 28C39.500 31 39.500 35 38 38Z" fill="#fff0a6"/>
  <g fill="#ffc95e"><circle cx="14" cy="62" r="1.900"/><circle cx="48" cy="24" r="1.700"/><circle cx="26" cy="22" r="1.500"/></g></svg>`;

// Poutnická lucerna: slovo svítí na cestu (Ž 119,105)
export const lampSVG = (k = 'k' + ++uid) => `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="${k}-z"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset=".5" stop-color="#ffb347" stop-opacity=".2"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <linearGradient id="${k}-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf6b"/><stop offset=".5" stop-color="#ffe9b0"/><stop offset="1" stop-color="#d98a2a"/></linearGradient></defs>
  <circle cx="60" cy="74" r="46" fill="url(#${k}-z)"/>
  <path d="M60 24A10.500 10.500 0 1 1 60.010 24ZM60 19A5.500 5.500 0 1 0 59.990 19Z" fill="#6d5f54" fill-rule="evenodd" stroke="#17110d" stroke-width="1.500"/>
  <path d="M38 52H82V104H38Z" fill="url(#${k}-s)" stroke="#17110d" stroke-width="1.500"/>
  <path d="M54.500 104V84Q60 81.500 65.500 84V104Z" fill="#f3e6c6" stroke="#8a6a3a" stroke-width="1"/><path d="M60 60C54.500 68 53.500 72 53.500 75A6.500 6.500 0 0 0 66.500 75C66.500 71 64.500 67 60 60Z" fill="#ef7f1a"/><path d="M60 68C57.500 72 57.200 74 57.200 75.500A2.800 2.800 0 0 0 62.800 75.500C62.800 73.500 62 71.500 60 68Z" fill="#fff6d0"/>
  <g stroke="#17110d" stroke-width="1.600" stroke-linejoin="round"><path d="M36 50H42V106H36ZM78 50H84V106H78Z" fill="#4a3f37"/><path d="M60 22L70 34H50ZM50 34H70L90 52H30Z" fill="#5b4e44"/><path d="M34 105H86L90 114H30Z" fill="#4a3f37"/></g>
  <path d="M46 43H50L46.500 47H41.500ZM58 43H62V47H58ZM70 43H74L78.500 47H73.500Z" fill="#ffc75a"/><path d="M42 53L78 103M78 53L42 103" stroke="#4a3f37" stroke-width="2.200"/><path d="M31 52.500H89M33 105H87" stroke="#c9983c" stroke-width="2.400"/><path d="M52 35L36 50" stroke="#8d7d6f" stroke-width="1.700" stroke-linecap="round"/></svg>`;
