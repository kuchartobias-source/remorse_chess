// Schizma – iluminovaná iniciála na začátku Kodexu: zlaté D na modročerveném poli s bílou kresbou pérem.
// Kodex začíná slovy „Dva papežové“, proto v oku písmene stojí oba, bílý a černý, a malba mezi nimi je roztržená.
import { pieceSVG } from './pieces.js?v=78';

const f = (v) => +v.toFixed(2), INK = '#3b210c', GOLD = '#dba93f', PALE = '#f8e6ab', BLUE = '#2c4c88', RED = '#a3251c', CHALK = '#f8f0dd';

// písmeno: vnější obrys s ostny na dříku a oko, ve kterém je obraz
const OUT = 'M14 17.500C21 14.500 29 17 38 16.200C46 15.400 52 14 62 14C92 14 111 35 111 62C111 89 92 110 62 110C52 110 46 108.600 38 107.800C29 107 21 109.500 14 106.500C21 103.500 25 99 25 91V33C25 25 21 20.500 14 17.500Z';
const EYE = 'M43 29.200C48 26.700 54 25.600 60 25.600C79 25.600 90 42 90 62C90 82 79 98.400 60 98.400C54 98.400 48 97.300 43 94.800Z';

// svinutý úponek od středu ven
const curl = (x, y, r, a, turns, s) => {
  const n = Math.round(turns * 10), p = Array.from({ length: n + 1 }, (_, i) => { const k = i / n, t = a + s * turns * 2 * Math.PI * (1 - k), q = r * (0.12 + 0.88 * k ** 0.8); return [x + q * Math.cos(t), y + q * Math.sin(t)]; });
  return `M${p[0].map(f).join(' ')}${p.slice(1, -1).map((v, i) => `Q${f(v[0])} ${f(v[1])} ${f((v[0] + p[i + 2][0]) / 2)} ${f((v[1] + p[i + 2][1]) / 2)}`).join('')}`;
};
const dot = (x, y, r = 0.8) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
const at = (x, y, a, s, body) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${body}</g>`;
// břečťanový list se stopkou v (0,0), špičkou vzhůru
const leaf = (fill) => `<path d="M0 0C-1.200 -1.800 -2.600 -2 -4 -1.400C-4.600 -3 -6.400 -4 -8.600 -4.200C-7.200 -5.800 -5.400 -6 -4.400 -7C-4.800 -8 -4.600 -9 -4 -9.800C-2.600 -9.600 -1 -11.200 0 -15C1 -11.200 2.600 -9.600 4 -9.800C4.600 -9 4.800 -8 4.400 -7C5.400 -6 7.200 -5.800 8.600 -4.200C6.400 -4 4.600 -3 4 -1.400C2.600 -2 1.200 -1.800 0 0Z" fill="${fill}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/><path d="M0 -.5V-10M0 -3.500L-4.600 -4.400M0 -3.500L4.600 -4.400" fill="none" stroke="${INK}" stroke-width=".6" opacity=".6"/>`;
const bud = (x, y, r = 1.7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${GOLD}" stroke="${INK}" stroke-width=".7"/>`;

// bílá kresba v rozích pole: úponek s tečkami; totéž zrcadlově dole. Vlevo podél dříku běží úponek se stočenými výhonky.
const lace = `<path d="${curl(102.500, 21.500, 7, -0.4, 1.5, 1)}"/><path d="${curl(92.500, 14.600, 3.200, 2.6, 1.1, -1)}"/><path d="${curl(109.600, 32.500, 3.200, -1.6, 1.1, -1)}"/><path d="M95.600 13.600C98 12.400 100.600 12.200 103.500 13.400M111.500 29.600C112.600 27 112.400 24.800 111 22.400"/>
  <g fill="${CHALK}" stroke="none">${dot(112, 12)}${dot(108.600, 12.200, 0.6)}${dot(112, 15.600, 0.6)}${dot(86.500, 12.400, 0.7)}${dot(111.600, 39.500, 0.7)}</g>
`;
const side = `<path d="M16.500 25C11.500 29 11.500 35 16.500 38.500S21.500 47 16.500 50.500S11.500 58 16.500 62S21.500 70 16.500 73.500S11.500 82 16.500 85.500S21.500 95 16.500 99"/>${[31.800, 44.500, 56.300, 67.800, 79.500, 92].map((y, i) => { const s = i % 2 ? -1 : 1; return `<path d="${curl(16.500 + s * 1.300, y, 2.900, s > 0 ? -2.2 : -0.95, 1.150, s)}"/>`; }).join('')}<g fill="${CHALK}" stroke="none">${[38.500, 50.500, 62, 73.500, 85.500].map((y, i) => dot(i % 2 ? 12.300 : 20.900, y, 0.7)).join('')}${dot(16.500, 21.800, 0.7)}${dot(16.500, 102.200, 0.7)}</g>`;

const star = (x, y, r) => `<path transform="translate(${x} ${y})" d="M0 ${-r}L${f(r * 0.24)} ${f(-r * 0.24)}L${r} 0L${f(r * 0.24)} ${f(r * 0.24)}L0 ${r}L${f(-r * 0.24)} ${f(r * 0.24)}L${-r} 0L${f(-r * 0.24)} ${f(-r * 0.24)}Z"/>`;
const pope = (x, tilt, cls) => `<g transform="rotate(${tilt} ${x} 99)">${pieceSVG('K').replace('<svg class="pc"', `<svg class="pc ${cls}" x="${f(x - 28)}" y="51.200" width="56" height="56"`)}</g>`; // odklánějí se od sebe
// trhlina: nahoře široká, dole se ztrácí; pod malbou je vidět pergamen
const RIFT = [[66.500, 22, 3.400], [68.700, 30, 2.900], [65.300, 37, 2.600], [68.300, 45, 2.200], [65.200, 52.500, 1.900], [67.800, 60, 1.600], [65.700, 68, 1.300], [67.500, 77, 1], [66, 86, 0.700], [66.800, 100, 0.300]];
const TEAR = `M${RIFT.map(([x, y, w]) => `${f(x - w)} ${y}`).join('L')}L${[...RIFT].reverse().map(([x, y, w], i) => `${f(x + w)} ${f(y - (i ? 1.400 : 0))}`).join('L')}Z`;

export const INITIAL = `<svg class="inic" viewBox="0 0 124 124" aria-hidden="true"><defs>
  <linearGradient id="ini-au" x1=".1" y1="0" x2=".75" y2="1"><stop offset="0" stop-color="#fbeab2"/><stop offset=".34" stop-color="#e6b94f"/><stop offset=".62" stop-color="#c68f2c"/><stop offset=".8" stop-color="#e9c05c"/><stop offset="1" stop-color="#a8741f"/></linearGradient>
  <linearGradient id="ini-ram" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${PALE}"/><stop offset=".5" stop-color="${GOLD}"/><stop offset="1" stop-color="#9a6a1c"/></linearGradient>
  <clipPath id="ini-pole"><path d="M8 8H116V116H8Z"/></clipPath><clipPath id="ini-oko"><path d="${EYE}"/></clipPath><clipPath id="ini-d"><path clip-rule="evenodd" d="${OUT}${EYE}"/></clipPath></defs>
  <g class="ini-ven" fill="none" stroke="${INK}" stroke-width="1.300" stroke-linecap="round">
    <path d="M117 6C122 -3 131 -8.500 142 -8C152 -7.500 158 -4.500 167 -6.500C176 -8.500 177.500 -16.500 171.500 -17.500C167 -18.200 165.300 -13.200 169 -12.400"/><path d="M127 -4.200C126.500 -8 127.500 -11 130 -13.500" stroke-width="1"/><path d="M152 -6.600C153.500 -9.500 156 -11.800 158.500 -12.500" stroke-width="1"/>
    <path d="M6 117C-2 122 -7 131 -4.500 141C-2.800 147.500 3.500 147 3.500 142.500C3.500 139 -.5 138.700 -.8 141.500" class="ini-dol"/>
    ${at(130, -13, 22, 0.72, leaf(BLUE))}${at(142.500, -8, 12, 0.72, leaf(GOLD))}${at(158, -12.300, 58, 0.66, leaf(RED))}${bud(169.300, -12.600)}
    <g class="ini-dol">${at(-3, 124, -72, 0.68, leaf(BLUE))}${at(-5.400, 136, 255, 0.68, leaf(GOLD))}${bud(-0.500, 141.700)}</g></g>
  <path d="M4 6.500H121.500V123H4Z" fill="${INK}" opacity=".24"/><path d="M4 4H120V120H4Z" fill="${INK}" stroke="${INK}" stroke-width="1.200" stroke-linejoin="round"/><path d="M6 6H118V118H6Z" fill="none" stroke="url(#ini-ram)" stroke-width="2.800"/>
  <g clip-path="url(#ini-pole)"><path d="M8 8H62V62H8Z M62 62H116V116H62Z" fill="${BLUE}"/><path d="M62 8H116V62H62Z M8 62H62V116H8Z" fill="${RED}"/>
    <g fill="none" stroke="${CHALK}" stroke-width=".85" stroke-linecap="round" opacity=".88"><path d="M10.600 10.600H113.400V113.400H10.600Z" stroke-width=".6"/>${lace}<g transform="matrix(1 0 0 -1 0 124)">${lace}</g>${side}</g><path d="M8 8H116V116H8Z" fill="none" stroke="${INK}" stroke-width="1.600"/></g>
  <g clip-path="url(#ini-oko)"><path d="M40 22H66.500V102H40Z" fill="#35589a"/><path d="M66.500 22H94V102H66.500Z" fill="#8c1d17"/>
    <g fill="#f0c65e">${star(51, 38, 2.600)}${star(59.500, 31.500, 1.800)}${star(58.500, 45.500, 1.700)}${star(47.500, 48.500, 1.500)}${star(74, 31.500, 1.800)}${star(82, 39.500, 2.600)}${star(73.500, 46, 1.700)}${star(86.500, 50, 1.500)}</g>
    ${pope(78.600, 5, 'cerna')}${pope(54.400, -4, '')}
    <path d="${TEAR}" fill="#ecdcb4" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="${EYE}" fill="none" stroke="${INK}" stroke-width="5" opacity=".28"/></g>
  <path fill-rule="evenodd" d="${OUT}${EYE}" fill="url(#ini-au)" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/>
  <g clip-path="url(#ini-d)"><path d="${OUT}" fill="none" stroke="#fff6d2" stroke-width="1.300" opacity=".75" transform="translate(1.100 1.200)"/><path d="${EYE}" fill="none" stroke="#6f4511" stroke-width="1.400" opacity=".5" transform="translate(-.9 -1)"/></g>
  <path d="M97.500 34C107.500 50 107.500 74 97.500 90C101.500 74 101.500 50 97.500 34Z" fill="${RED}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/><g fill="${CHALK}">${dot(102.700, 62, 1.500)}${[8, 15, 21].map((d, i) => dot(102.300 - i * 0.75, 62 - d, 1.200 - i * 0.28) + dot(102.300 - i * 0.75, 62 + d, 1.200 - i * 0.28)).join('')}</g>
  <path d="M34 27C38.500 36 38.500 48 34 57C29.500 48 29.500 36 34 27ZM34 67C38.500 76 38.500 88 34 97C29.500 88 29.500 76 34 67Z" fill="${BLUE}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/><g fill="${CHALK}">${[42, 82].map((y) => dot(34, y, 1.400) + dot(34, y - 5.500, 1) + dot(34, y + 5.500, 1) + dot(34, y - 9.800, 0.6) + dot(34, y + 9.800, 0.6)).join('')}</g>
  <path d="M34 58.600L36.800 62L34 65.400L31.200 62Z" fill="${RED}" stroke="${INK}" stroke-width=".7"/>
  ${[[6, 6], [118, 6], [6, 118], [118, 118]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5.200" fill="url(#ini-ram)" stroke="${INK}" stroke-width="1.100"/><circle cx="${x}" cy="${y}" r="2.500" fill="${i % 3 ? BLUE : RED}" stroke="${INK}" stroke-width=".7"/><circle cx="${x - 0.8}" cy="${y - 0.9}" r=".7" fill="${CHALK}" opacity=".9"/>`).join('')}
</svg>`;
