// Schizma – dveře místo pravého okna v partii na jednom zařízení.
// Bez klíčů se jen pohne klika a dveře drnčí o závoru; nikde nic nestojí. S klíči se odemknou a zůstanou pootevřené
// navždy, zlatý klíč trčí v zámku. Klepnutí na pootevřené dveře vede do místnosti za nimi (js/room.js).
import { goldSVG, BOW_IN_LOCK, lockTassel } from './items.js?v=69';
import { sheet } from './puzzle.js?v=69';
import { sfx, unlock, tap } from './sound.js?v=69';

// Kreslí se v jednotkách 104 × 236: kamenný portál je stejný jako u levého okna, otvor má levý okraj 13 a pravý 91
const ARCH = 'M13 236V86Q13 25 52 15Q91 25 91 86V236Z';
const stones = () => {
  let d = '';
  for (let i = 1; i < 6; i++) d += `M1 ${86 + i * 25}H13M91 ${86 + i * 25}H103`; // ostění
  for (const [a, b, c, e] of [[1.5, 72, 13.5, 76], [6, 47, 17, 55], [17, 25, 26, 36], [33, 9, 38, 21]]) d += `M${a} ${b}L${c} ${e}M${104 - a} ${b}L${104 - c} ${e}`; // klenáky
  return d;
};
const FRAME = `<svg viewBox="0 0 104 236" aria-hidden="true"><path d="M1 236V86Q1 12 52 1Q103 12 103 86V236H91V86Q91 25 52 15Q13 25 13 86V236Z" fill="#40352e" stroke="#7a6857" stroke-width="1.400" fill-rule="evenodd"/>
  <path d="${stones()}" stroke="#231b16" stroke-width="1.300"/><path d="M13 236V86Q13 25 52 15Q91 25 91 86V236" fill="none" stroke="#1a1210" stroke-width="2"/><path d="M3 236V87Q3 14 52 3.200" fill="none" stroke="#9a8671" stroke-width="1" opacity=".6"/>
  <path d="M46.500 14L48 2H56L57.500 14L52 17Z" fill="#554840" stroke="#7a6857" stroke-width="1"/><path d="M52 4.500V12M49.500 7H54.500" stroke="#b39a7b" stroke-width="1.300"/></svg>`;

// Co je vidět škvírou: noc s pruhem světla z okna; když v místnosti hoří oheň, je tam teplo
const BEHIND = `<svg viewBox="0 0 104 236" aria-hidden="true"><defs><linearGradient id="dv-n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0c1c"/><stop offset=".62" stop-color="#1b2348"/><stop offset=".64" stop-color="#262b4e"/><stop offset="1" stop-color="#3a3a58"/></linearGradient>
  <linearGradient id="dv-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1608"/><stop offset=".62" stop-color="#a4541a"/><stop offset=".64" stop-color="#7d3f16"/><stop offset="1" stop-color="#d98a34"/></linearGradient></defs>
  <path class="dv-noc" d="${ARCH}" fill="url(#dv-n)"/><path class="dv-ohen" d="${ARCH}" fill="url(#dv-o)"/><path d="M60 60L91 40V200L70 236H40Z" fill="#c9d4ff" opacity=".13"/><path d="M13 152H91" stroke="#0a0810" stroke-width="1" opacity=".5"/></svg>`;

const strap = (y) => `<path d="M13 ${y - 3.500}H58Q63 ${y - 9} 68 ${y - 6}Q64 ${y - 3} 66 ${y}Q64 ${y + 3} 68 ${y + 6}Q63 ${y + 9} 58 ${y + 3.500}H13Z" fill="#2a2523" stroke="#0f0b0a" stroke-width="1"/><path d="M14 ${y - 2}H57" stroke="#6f655e" stroke-width=".9"/>${[20, 32, 44, 55].map((x) => `<circle cx="${x}" cy="${y}" r="1.700" fill="#7a6f66" stroke="#0f0b0a" stroke-width=".6"/>`).join('')}`;
const LEAF = `<svg viewBox="0 0 104 236" aria-hidden="true"><defs><clipPath id="dv-c"><path d="${ARCH}"/></clipPath><linearGradient id="dv-d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4d2f1a"/><stop offset=".5" stop-color="#7a4d2a"/><stop offset="1" stop-color="#5b3820"/></linearGradient></defs>
  <g clip-path="url(#dv-c)"><path d="M13 0H91V236H13Z" fill="url(#dv-d)"/>
  <path d="M28.600 0V236M44.200 0V236M59.800 0V236M75.400 0V236" stroke="#24140a" stroke-width="1.700"/><path d="M29.900 0V236M45.500 0V236M61.100 0V236M76.700 0V236M14.500 0V236" stroke="#a3713f" stroke-width=".8" opacity=".55"/>
  <path d="M20 60C22 90 18 120 21 160M24 170C22 190 25 210 23 236M36 40C34 70 39 100 36 130M40 140C38 165 41 200 38 236M52 24C50 60 54 90 51 124M55 150C53 180 56 205 53 236M68 40C70 70 66 90 68 112M66 170C68 190 65 215 68 236M83 60C81 80 85 100 83 116M84 190C82 205 85 220 83 236" fill="none" stroke="#3a2111" stroke-width=".9" opacity=".75"/>
  <ellipse cx="51" cy="172" rx="2" ry="3.600" fill="#3a2111" opacity=".7"/><ellipse cx="21" cy="131" rx="1.700" ry="3" fill="#3a2111" opacity=".6"/>
  ${strap(84)}${strap(206)}</g>
  <path d="${ARCH}" fill="none" stroke="#1a0f08" stroke-width="2"/>
  <g stroke="#38200a" stroke-width="1.100" stroke-linejoin="round"><path d="M73 124Q80.500 118 88 124V170Q80.500 176 73 170Z" fill="#c9983c"/><path d="M75 125.500Q80.500 121.500 86 125.500" fill="none" stroke="#f3d98d"/></g>
  <path d="M80.500 150.500A3.300 3.300 0 0 1 82.300 156.500L83.500 163.500H77.500L78.700 156.500A3.300 3.300 0 0 1 80.500 150.500Z" fill="#170b05"/>
  <g class="dv-klika"><path d="M80.500 131.500L62 133.500Q56 134 54.500 138.500Q53.500 142.500 57 143Q60 143 59.500 139.800Q61.500 139.500 63 139.300L80.500 139Z" fill="#e3b953" stroke="#38200a" stroke-width="1.200" stroke-linejoin="round"/><path d="M79 133.600L62.500 135.400" stroke="#fbeeba" stroke-width="1.300" stroke-linecap="round"/><circle cx="80.500" cy="135.200" r="5.200" fill="#e3b953" stroke="#38200a" stroke-width="1.200"/><circle cx="79.300" cy="133.800" r="1.700" fill="#fbeeba"/></g>
  <g class="dv-klic" transform="translate(80.500 156)"><path class="dv-drik" d="M0 -2H16V2H0Z" fill="#e3b953" stroke="#38200a" stroke-width="1"/><g class="dv-hlava"><g transform="scale(.36)"><g class="dv-oko">${BOW_IN_LOCK}</g>${lockTassel()}</g></g></g></svg>`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const load = () => { sheet('room'); return import('./room.js?v=69'); }; // místnost se stáhne, jakmile do ní hráč může

export async function setupDoor({ quest, calmMotion }) {
  await sheet('puzzle');
  if (history.state && history.state.mistnost) history.replaceState(null, ''); // stránka se načetla znovu, když byla místnost otevřená
  const door = document.createElement('button');
  door.type = 'button';
  door.id = 'door';
  door.className = 'door';
  door.setAttribute('aria-label', 'Dveře');
  door.innerHTML = `<span class="dv-za">${BEHIND}</span><span class="dv-kridlo">${LEAF}</span><span class="dv-ram">${FRAME}</span>`;
  document.querySelector('footer.foot').before(door);
  let busy = false;
  const look = () => {
    door.classList.toggle('ajar', quest.has('dvere'));
    door.classList.toggle('teplo', quest.has('ohen'));
    if (quest.has('dvere')) load().catch(() => {});
  };
  quest.onChange(() => { if (!busy) look(); });
  look();

  // Zamčeno: klika se zmáčkne a dveře třikrát narazí na závoru (stejné časy má sfx.rattle)
  async function locked() {
    busy = true;
    sfx.rattle();
    door.classList.add('lomcuje');
    await wait(780);
    door.classList.remove('lomcuje');
    busy = false;
  }

  // Zlatý klíč vyletí z rohu do zámku, dvakrát se otočí a dveře se pootevřou. Uloží se to hned, ne až po animaci.
  async function open() {
    busy = true;
    const calm = calmMotion(), from = document.querySelector('.bag [data-t="klice"]');
    const a = from && from.getBoundingClientRect();
    quest.set('dvere');
    if (!calm && a && a.width) {
      const lock = door.querySelector('.dv-klic').getBoundingClientRect(), key = document.createElement('div');
      key.className = 'bag-fly';
      key.innerHTML = goldSVG();
      key.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;transform-origin:72.6% 68.4%`; // otáčí se kolem oka
      document.body.appendChild(key);
      sfx.jingle(0);
      const bow = [a.left + a.width * 0.726, a.top + a.width * 0.96 * 0.684], to = [lock.left + lock.width / 2, lock.top + lock.width / 2];
      const move = `translate(${to[0] - bow[0]}px, ${to[1] - bow[1]}px)`, k = Math.min(1, (lock.width * 0.95) / (a.width * 0.34));
      try {
        await key.animate([{ transform: 'none' }, { transform: `${move} rotate(-45deg) scale(${k})`, offset: 0.86 }, { transform: `${move} rotate(-45deg) scale(${k}, ${k * 0.12})` }], { duration: 1150, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'forwards' }).finished;
      } catch (e) { /* bez animace je klíč v zámku rovnou */ }
      key.remove();
    }
    door.classList.add('klicem');
    sfx.bolt();
    await wait(calm ? 300 : 1350);
    sfx.door(true);
    look();
    await wait(calm ? 60 : 1500);
    door.classList.remove('klicem');
    busy = false;
  }

  async function enter() {
    busy = true;
    try { const m = await load(); await m.enter({ quest, calmMotion, door }); } catch (e) { /* místnost se nestáhla: zkusí se to při dalším klepnutí */ }
    busy = false;
    look();
  }

  tap(door, () => {
    if (busy) return;
    unlock();
    if (quest.has('dvere')) enter(); else if (quest.has('klice')) open(); else locked();
  });
}
