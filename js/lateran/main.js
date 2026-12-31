// Nový vzhled: postaví baziliku na pozadí stránky a připraví šachovnici, která v ní stojí.
import { Stage } from './stage.js?v=81';
import { make3D } from './board3d.js?v=81';
import { photo, THINGS } from './things.js?v=81';

const tall = () => innerWidth / innerHeight < 0.9, SNAP = 'sz-obraz', $ = (id) => document.getElementById(id);

export async function start({ BoardView, FX }) {
  const cv = $('stage'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, shot = $('obraz-styl')?.dataset.hra === '1'; // shot: hráč přichází z partie, takže kamera odletí od stolu; poslední obraz z partie leží přes stránku už od prvního řádku (index.html) a drží, než je bazilika opravdu nakreslená
  const uncover = () => { const e = $('obraz-styl'); if (!e) return; const two = (f) => requestAnimationFrame(() => requestAnimationFrame(f)); two(() => { const a = document.documentElement.animate([{ opacity: 1 }, { opacity: 0 }], { pseudoElement: '::before', duration: reduced ? 1 : 240, fill: 'forwards' }); a.onfinish = () => { e.remove(); a.cancel(); }; }); };
  const stage = new Stage(cv, { reduced }); await stage.load(); stage.furnish(tall()); stage.ready(); stage.onrestore = () => { if (!L.playing && L.lobby) L.lobby.reshape(); }; // dveře, papežové i místa ke klepnutí znovu na svá místa
  const L = { stage, View: make3D(BoardView, FX, stage), lobby: null, playing: false,
    // Partie: kamera sedí u stolu; z úvodu k němu přiletí
    enter(campaign) { L.playing = true; L.campaign = campaign; L.shoot(true); stage.show('kostka', false); document.documentElement.classList.add('lat-hra'); const from = !!L.lobby; if (from) { document.documentElement.classList.add('lat-prilet'); setTimeout(() => document.documentElement.classList.remove('lat-prilet'), 1500); requestAnimationFrame(() => { layout(); const a = stage.spin; if (a && !reduced) { stage.spin = 0; stage.turnBoard(a, 900); } stage.pass(0, null, reduced ? 0 : 900); }); } else uncover(); },
    // Z partie ven: kamera zůstává u stolu, odletí od něj, až loď ožije (open s from)
    leave() { L.playing = L.campaign = false; L.last = null; document.documentElement.classList.remove('lat-hra', 'lat-prilet'); eye.disconnect(); eye.observe($('board')); if (stage.spin) { stage.spin = Math.atan2(Math.sin(stage.spin), Math.cos(stage.spin)); stage.turnBoard(0, reduced ? 0 : 900); } },
    open(to, from = shot) { stage.sizeOnly_(); stage.sizeOnly(); L.lobby.open({ from, to }); L.size = stage.w + ' ' + stage.h; uncover(); document.documentElement.classList.add('lat-stoji'); setTimeout(L.shoot, 900); },
    keep() { if (L.kept) return; L.kept = true; setTimeout(() => { L.kept = false; }, 2000); try { stage.render(); sessionStorage.setItem(SNAP, JSON.stringify({ w: innerWidth, h: innerHeight, p: L.playing ? '1' : '', d: cv.toDataURL('image/jpeg', 0.8) })); } catch (e) { /* bez obrazu je chvíli vidět prázdné pozadí */ } },
  };
  // Sklon pohledu: na šířku skoro jako od stolu, na výšku víc shora, aby deska vyplnila celou šířku telefonu
  function lean() { const c = stage.cam; for (let p = 1.2; p > 1.01; p -= 0.03) { c.pitch = p; stage.fit(); if (stage.tight === 'w') return; } c.pitch = 1.01; }
  // Při hře se kamera dívá na desku tak, aby přesně vyplnila místo, které jí stránka nechala
  function layout() {
    const N = tall(), turned = N !== !!stage.plan.N; if (turned) stage.furnish(N);
    if (L.playing) { const r = $('board').getBoundingClientRect(), c = cv.getBoundingClientRect(); if (r.width) { const i = { l: r.left - c.left, t: r.top - c.top, r: c.right - r.right, b: c.bottom - r.bottom }, now = [...Object.values(i), c.width, c.height].map(Math.round).join(); if (now === L.last && !turned) return; L.last = now; stage.inset = i; stage.sizeOnly_(); lean(); } }
    stage.resize(); if (L.playing) beside(); if (!L.playing && L.lobby) { const s = stage.w + ' ' + stage.h; if (s === L.size && !turned) return; L.size = s; if (turned) L.lobby.reshape(); else L.lobby.refit(); }
  }
  // Ovládání partie: předměty vyfocené v bazilice; do stylů se dostanou jako obrázky (--vec-jmeno)
  const shots = {}, shoot = (n) => { if (shots[n]) return; shots[n] = 1; return photo(stage, n).then((c) => c.toBlob((b) => { if (b) document.documentElement.style.setProperty('--vec-' + n, `url(${URL.createObjectURL(b)})`); })).catch(() => { delete shots[n]; }); };
  L.shoot = (all) => { const rest = THINGS.filter((n) => !shots[n]); if (all) rest.forEach(shoot); else if (rest.length) (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(async () => { if (!stage.tweens.size && stage.settled) await shoot(rest[0]); setTimeout(L.shoot, 60); }); };
  // Nalezené věci leží v partii na stole vpravo od desky
  function beside() { const s = document.documentElement.style, r = $('board').getBoundingClientRect(), f = stage.free; stage.free = null; stage.VP = null; const b = stage.screen([4.95, 0, 0.6]).x; stage.free = f; stage.VP = null; const e = r.right + 6, k = Math.max(46, Math.min(96, r.right + 8 - b - 26)); s.setProperty('--brasna', k + 'px'); s.setProperty('--brasna-l', Math.min((b + e - k) / 2, e - k) + 'px'); }
  let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); }; addEventListener('resize', later); const eye = new ResizeObserver(later); eye.observe($('board')); addEventListener('scroll', later, { passive: true });
  stage.resize(); window.__stage = stage; window.__lat = L; return L;
}
