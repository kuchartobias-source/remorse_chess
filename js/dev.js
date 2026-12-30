// Schizma – vývojářské menu k hádance kolem dveří. Otevře ho slovo „klicnik“ napsané na klávesnici,
// na telefonu sedm rychlých klepnutí na patičku (obojí hlídá js/puzzle.js).
// Mění jen stav hádanky v tomto prohlížeči; partií, výuky ani zásluh se nedotkne.
import { THINGS, sheet } from './puzzle.js?v=76';

const ROWS = [
  ['klice', 'Klíče od Vatikánu', 'za svíčky na úvodu ve správném pořadí'],
  ['uhlik', 'Žhavý uhlík', 'za dokončenou výuku'],
  ['srdce', 'Srdce Serafína', 'za výhru nad Serafínem bez pomoci'],
  ['leve', 'Levé dveře odemčené', 'stříbrný klíč, ve hře Na jednom zařízení'],
  ['dvere', 'Pravé dveře odemčené', 'zlatý klíč, ve hře Na jednom zařízení'],
  ['dym', 'Uhlík v kadidelnici', 'levá místnost svítí a lebky jdou otáčet'],
  ['schody', 'Lebky otočené podle koruny', 'kadidelnice visí výš a schodiště je otevřené'],
  ['ohen', 'Srdce v relikviáři', 'pravá místnost svítí a ve schránce leží trnová koruna'],
];

let dlg = null;
export async function openMenu({ quest }) {
  if (dlg) return;
  await sheet('puzzle');
  if (dlg) return;
  dlg = document.createElement('dialog');
  dlg.className = 'klicnik';
  dlg.setAttribute('aria-label', 'Vývojářské menu');
  dlg.innerHTML = `<h2>Klíčník</h2><p>Mění jen hádanku kolem dveří, a to jen v tomhle prohlížeči. Partie, výuka a zásluhy zůstanou, jak jsou.</p>
    ${ROWS.map(([id, name, how]) => `<div class="kl-r"><label><input type="checkbox" role="switch" data-id="${id}"><span><b>${name}</b><small>${how}</small></span></label>${THINGS[id] ? `<button type="button" class="btn small" data-show="${id}">Přehrát nález</button>` : ''}</div>`).join('')}
    <div class="kl-d"><button type="button" class="btn" data-do="reset">Začít hádanku od začátku</button>${/^#mistni/.test(location.hash) ? '' : '<button type="button" class="btn" data-do="dvere">Ke dveřím</button>'}<button type="button" class="btn primary" data-do="zavrit">Zavřít</button></div>`;
  document.body.appendChild(dlg);
  const look = () => dlg.querySelectorAll('[data-id]').forEach((e) => { e.checked = quest.has(e.dataset.id); });
  const off = quest.onChange(look);
  look();
  dlg.addEventListener('change', (e) => { if (e.target.dataset.id) quest.set(e.target.dataset.id, e.target.checked); });
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (e.target === dlg) { dlg.close(); return; }
    if (!b) return;
    if (b.dataset.show) { // stejný nález, jaký uvidí hráč; z místnosti se nejdřív odejde, ukazuje se až venku
      dlg.close();
      const back = document.querySelector('dialog.room .r-zpet');
      if (back) back.click();
      quest.set(b.dataset.show);
      quest.again(b.dataset.show);
      quest.present(400);
    } else if (b.dataset.do === 'reset') quest.reset();
    else if (b.dataset.do === 'dvere') { dlg.close(); const L = window.__lat; if (L && L.lobby && !L.playing) L.lobby.go('dvere0'); else location.hash = L ? '' : 'mistni'; } else dlg.close();
  });
  dlg.addEventListener('close', () => { off(); dlg.remove(); dlg = null; });
  dlg.showModal();
}
