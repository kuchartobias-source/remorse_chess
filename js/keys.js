// Schizma – klíče od Vatikánu: zlatý a stříbrný klíč zkřížené pod tiárou. Dostane je, kdo zhasne svíčky v pořadí lemu.
// K čemu budou, se v aplikaci nikde nepíše.

const GOLD = { base: '#e3b953', lit: '#f8e5a6', dim: '#b07b25', line: '#38200a' };
const SILVER = { base: '#cfd3da', lit: '#f5f7fa', dim: '#8b919d', line: '#26262c' };
const RED = '#a3201a', DEEP = '#5a0f0e', LINEN = '#f1e8d2', FOLD = '#cdbd97';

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

// Koruna tiáry: obroučka s drahokamy a nad ní lístky. y = spodní hrana uprostřed, w = půl šířky, s = prohnutí
function crown(y, w, s, n) {
  const at = (t, dy = 0) => [t * w, y - s * t * t + dy], P = (p) => p.map((v) => +v.toFixed(1)).join(' ');
  const rim = (dy) => `${P(at(-1, dy))}Q0 ${(y + s + dy).toFixed(1)} ${P(at(1, dy))}`, H = 10;
  let leaves = '', gems = '';
  for (let i = 0; i < n; i++) {
    const t = -0.86 + (1.72 * i) / (n - 1), [x, b] = at(t, -H), k = 1 - 0.32 * Math.abs(t), big = i % 2 === 0;
    leaves += `<path transform="translate(${x.toFixed(1)} ${b.toFixed(1)}) scale(${(k * (big ? 1 : 0.7)).toFixed(2)} ${big ? 1 : 0.7})" d="M-3 1.500V-3Q-7 -3 -6.500 -7Q-2.800 -7.500 0 -13Q2.800 -7.500 6.500 -7Q7 -3 3 -3V1.500Z"/>`;
  }
  for (let i = 0; i < n; i++) {
    const t = -0.8 + (1.6 * i) / (n - 1), [x, b] = at(t, -H / 2), k = 1 - 0.4 * Math.abs(t);
    gems += `<ellipse cx="${x.toFixed(1)}" cy="${b.toFixed(1)}" rx="${(2.900 * k).toFixed(1)}" ry="2.500" fill="${[RED, '#28508c', '#2c6b4a'][i % 3]}"/>`;
  }
  return `<g fill="${GOLD.base}" stroke="${GOLD.line}" stroke-width="1.300" stroke-linejoin="round">${leaves}<path d="M${rim(0)}L${P(at(1, -H))}Q0 ${(y + s - H).toFixed(1)} ${P(at(-1, -H))}Z"/></g>`
    + `<path d="M${rim(-H + 1.8)}" fill="none" stroke="${GOLD.lit}" stroke-width="1.200"/><g stroke="${GOLD.line}" stroke-width=".7">${gems}</g>`;
}

const TIARA = `<path d="M-32 -2C-40 -30 -36 -62 -20 -84Q-10 -95 0 -96Q10 -95 20 -84C36 -62 40 -30 32 -2Q0 9 -32 -2Z" fill="${LINEN}" stroke="${GOLD.line}" stroke-width="1.700"/>
  <path d="M-22 -8C-28 -34 -24 -62 -12 -82M22 -8C28 -34 24 -62 12 -82M0 0V-92" fill="none" stroke="${FOLD}" stroke-width="1.500"/>
  ${crown(-61, 29.5, 4, 5)}${crown(-31, 36.5, 5, 5)}${crown(1, 34, 6, 7)}
  <g stroke="${GOLD.line}" stroke-width="1.300" stroke-linejoin="round"><circle cx="0" cy="-99" r="5.200" fill="${GOLD.base}"/><path d="M-2 -104V-110H-7V-114H-2V-120H2V-114H7V-110H2V-104Z" fill="${GOLD.lit}"/></g>`;

// Stuha tiáry (levá; pravá je zrcadlo): vlnou zpod koruny za dřík klíče, na konci křížek a třásně
const RIBBON = 'M-26 -12C-44 -34 -56 -30 -51 -8C-48 8 -42 14 -45 40';
const LAPPET = `<g fill="none"><path d="${RIBBON}" stroke="${GOLD.line}" stroke-width="14"/><path d="${RIBBON}" stroke="${LINEN}" stroke-width="11"/><path d="${RIBBON}" stroke="${LINEN}" stroke-width="8"/></g>
  <path d="M-51.500 39H-38.500L-38 48H-52Z" fill="${GOLD.base}" stroke="${GOLD.line}" stroke-width="1.300"/><path d="M-48.500 41V47M-45 41V47M-41.500 41V47" stroke="${GOLD.dim}" stroke-width="1"/>
  <path d="M-45.900 22H-42.700V26.500H-39.500V29.500H-42.700V35.500H-45.900V29.500H-49.100V26.500H-45.900Z" fill="${RED}"/>`;

const cord = (d) => `<path d="${d}" stroke="${DEEP}" stroke-width="6"/><path d="${d}" stroke="${RED}" stroke-width="3.800"/>`;

// Celý znak: střed zkřížení v (100, 160)
export const W = 200, H = 264;
export const keysSVG = () => `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
  <g transform="translate(100 130)">${LAPPET}<g transform="scale(-1 1)">${LAPPET}</g></g>
  <g transform="translate(100 160)"><g transform="scale(-1 1) rotate(-48) translate(0 64)">${key(SILVER)}</g><g transform="rotate(-48) translate(0 64)">${key(GOLD)}</g></g>
  <g fill="none">${cord('M58.500 217C58.500 238 84 245 100 238C116 245 141.500 238 141.500 217')}</g>
  <g fill="none" stroke-linecap="round">${cord('M97 160C90 190 92 216 100 238C108 216 110 190 103 160')}${cord('M90 155L110 165M110 155L90 165')}</g>
  <g stroke="${DEEP}" stroke-width="1.300" stroke-linejoin="round" fill="${RED}"><path d="M95 243H105L108 262H92Z"/><circle cx="100" cy="240" r="5"/></g><path d="M96.500 247L95.500 261M100 247V261M103.500 247L104.500 261" stroke="${DEEP}" stroke-width="1"/>
  <g transform="translate(100 127) scale(.87)">${TIARA}</g></svg>`;

// Nalezené klíče: na počítači v pravém dolním rohu okna, na telefonu vpravo v mezeře nad patičkou, kde nic nezakryjí (layout.css)
export function keep() {
  const had = document.getElementById('keys');
  if (had) return had;
  const e = document.createElement('div'), foot = document.querySelector('footer.foot');
  e.id = 'keys';
  e.className = 'keys';
  e.innerHTML = keysSVG();
  foot.classList.add('kept');
  foot.appendChild(e);
  return e;
}

// Velké klíče ze tmy doletí na své místo v rohu
export async function settle(big, calm) {
  const small = keep(), from = big.getBoundingClientRect();
  small.classList.add('away');
  small.scrollIntoView({ block: 'nearest' }); // na malém telefonu je roh až pod ohybem stránky
  const to = small.getBoundingClientRect(), gap = big.cloneNode(false); // prázdné místo, aby se text pod klíči nehnul
  gap.style.cssText = `height:${from.height}px;visibility:hidden`;
  big.replaceWith(gap);
  document.body.appendChild(big);
  big.className = 'keys-fly';
  big.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px`;
  const end = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
  try {
    if (calm || !to.width) await big.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished;
    else await big.animate([{ transform: 'none' }, { transform: end }], { duration: 1200, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' }).finished;
  } catch (e) { /* bez animace se klíče v rohu prostě objeví */ }
  small.classList.remove('away');
  big.remove();
}
