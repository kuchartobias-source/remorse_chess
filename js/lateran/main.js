// Nový vzhled: postaví baziliku na pozadí stránky a připraví šachovnici, která v ní stojí.
import { Stage } from './stage.js?v=74';
import { make3D } from './board3d.js?v=74';
import { photos, THINGS } from './things.js?v=74';

const tall = () => innerWidth / innerHeight < 0.9, SNAP = 'sz-obraz', $ = (id) => document.getElementById(id);

export async function start({ BoardView, FX }) {
  const cv = $('stage'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; let shot = null;
  try { shot = JSON.parse(sessionStorage.getItem(SNAP)); sessionStorage.removeItem(SNAP); } catch (e) { /* bez úložiště nevadí */ }
  if (shot && shot.w === innerWidth && shot.h === innerHeight) { cv.style.backgroundImage = `url(${shot.d})`; cv.style.backgroundSize = '100% 100%'; } else shot = null; // poslední obraz z partie drží, než je bazilika postavená
  const stage = new Stage(cv, { reduced }); await stage.load(); stage.furnish(tall());
  const L = { stage, View: make3D(BoardView, FX, stage), lobby: null, playing: false,
    // Partie: kamera sedí u stolu; z úvodu k němu přiletí
    enter(campaign) { L.playing = true; L.campaign = campaign; L.shoot(true); stage.show('kostka', false); document.documentElement.classList.add('lat-hra'); const from = !!L.lobby; if (from) { document.documentElement.classList.add('lat-prilet'); setTimeout(() => document.documentElement.classList.remove('lat-prilet'), 1500); requestAnimationFrame(() => { layout(); const a = stage.spin; if (a && !reduced) { stage.spin = 0; stage.turnBoard(a, 900); } stage.fly(null, reduced ? 0 : 900); }); } },
    open(to) { stage.sizeOnly_(); stage.sizeOnly(); L.lobby.open({ from: shot, to }); document.documentElement.classList.add('lat-stoji'); setTimeout(L.shoot, 900); },
    keep() { try { stage.render(); sessionStorage.setItem(SNAP, JSON.stringify({ w: innerWidth, h: innerHeight, d: cv.toDataURL('image/jpeg', 0.8) })); } catch (e) { /* bez obrazu se jen na chvíli setmí */ } },
  };
  // Sklon pohledu: na šířku skoro jako od stolu, na výšku víc shora, aby deska vyplnila celou šířku telefonu
  function lean() { const c = stage.cam; for (let p = 1.2; p > 1.01; p -= 0.03) { c.pitch = p; stage.fit(); if (stage.tight === 'w') return; } c.pitch = 1.01; }
  // Při hře se kamera dívá na desku tak, aby přesně vyplnila místo, které jí stránka nechala
  function layout() {
    const N = tall(), turned = N !== !!stage.plan.N; if (turned) stage.furnish(N);
    if (L.playing) { const r = $('board').getBoundingClientRect(), c = cv.getBoundingClientRect(); if (r.width) { const i = { l: r.left - c.left, t: r.top - c.top, r: c.right - r.right, b: c.bottom - r.bottom }, now = [...Object.values(i), c.width, c.height].map(Math.round).join(); if (now === L.last && !turned) return; L.last = now; stage.inset = i; stage.sizeOnly_(); lean(); } }
    stage.resize(); if (L.playing) beside(); if (!L.playing && L.lobby) { if (turned) L.lobby.reshape(); else L.lobby.refit(); }
  }
  // Ovládání partie: předměty vyfocené v bazilice; do stylů se dostanou jako obrázky (--vec-jmeno)
  const shots = {}, shoot = (n) => { if (shots[n]) return; shots[n] = 1; photos(stage, [n])[n].toBlob((b) => { if (b) document.documentElement.style.setProperty('--vec-' + n, `url(${URL.createObjectURL(b)})`); }); };
  L.shoot = (all) => { const rest = THINGS.filter((n) => !shots[n]); if (all) rest.forEach(shoot); else if (rest.length) (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(() => { if (!stage.tweens.size) shoot(rest[0]); setTimeout(L.shoot, 40); }); };
  // Dveře v partii na jednom zařízení stojí na stole po obou stranách desky
  function beside() { const s = document.documentElement.style, r = $('board').getBoundingClientRect(), f = stage.free; stage.free = null; stage.VP = null; const a = stage.screen([-4.95, 0, 0.6]).x, b = stage.screen([4.95, 0, 0.6]).x; stage.free = f; stage.VP = null; const w = Math.max(40, Math.min(112, Math.min(a, r.right + 8 - b) - 26)); s.setProperty('--dvere', w + 'px'); s.setProperty('--dvere-l', (a - w) / 2 + 'px'); s.setProperty('--dvere-p', (b + r.right + 8 - w) / 2 + 'px'); const e = r.right + 6, k = Math.max(46, Math.min(w, 96)); s.setProperty('--brasna', k + 'px'); s.setProperty('--brasna-l', Math.min((b + e - k) / 2, e - k) + 'px'); }
  let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); }; addEventListener('resize', later); new ResizeObserver(later).observe($('board')); addEventListener('scroll', later, { passive: true });
  stage.resize(); window.__stage = stage; window.__lat = L; return L;
}
