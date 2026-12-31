// Schizma – hledání náhodného soupeře na úvodní stránce (karta „Náhodný hráč“ v kroku Online)
import { Matchmaker } from './net.js?v=80';
import { pieceSVG } from './pieces.js?v=80';

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const LONELY = 45000; // po téhle době bez soupeře se ukáže rada
const BOW = 2200; // jak dlouho je vidět „Soupeř nalezen“; mezitím se stihne zopakovat i ztracené potvrzení

export function setupSeek({ $, store, KEY, sfx, unlock }) {
  const card = $('random-card'), btn = $('btn-random'), box = $('seek'), text = $('seek-text'), hint = $('seek-hint'), note = $('seek-note');
  let mm = null, met = false, since = 0, state = '', timer = 0, lock = null;
  card.querySelector('.sk.w').innerHTML = card.querySelector('.sk.b').innerHTML = pieceSVG('P');
  // hledá vždy jen jedno okno prohlížeče, jinak by hráč dostal za soupeře sám sebe
  const tabs = 'BroadcastChannel' in window ? new BroadcastChannel(KEY + 'nahodny') : null;
  if (tabs) tabs.onmessage = () => { if (mm && !met) stop('Hledání pokračuje v jiném okně.'); };

  // při čekání na telefonu nemá zhasnout displej
  const awake = async () => {
    try { if (mm && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => { lock = null; }; } } catch (e) { /* prohlížeč to neumí */ }
    if (!mm) sleep();
  };
  const sleep = () => { if (lock) lock.release().catch(() => {}); lock = null; };
  document.addEventListener('visibilitychange', awake);

  const paint = () => {
    const t = Date.now() - since;
    text.textContent = state === 'online' ? `Hledám soupeře… ${clock(t)}` : state === 'offline' ? 'Server neodpovídá, zkouším to dál…' : 'Připojuji se…';
    hint.hidden = state !== 'online' || t < LONELY;
  };
  const say = (msg) => { note.textContent = msg; note.hidden = !msg; };

  function start() {
    if (mm) return;
    unlock();
    met = false; since = Date.now(); state = 'connecting';
    mm = new Matchmaker({ onMatch: found, onStatus: (s) => { if (s !== 'connecting' || state !== 'offline') state = s; if (!met) paint(); } });
    if (tabs) tabs.postMessage(mm.id);
    card.classList.add('on');
    box.hidden = false; say('');
    btn.textContent = 'Zrušit hledání';
    btn.classList.remove('primary');
    paint();
    timer = setInterval(paint, 1000);
    mm.start();
    awake();
  }

  function stop(msg = '') {
    if (!mm || met) return;
    mm.stop();
    mm = null;
    clearInterval(timer);
    sleep();
    card.classList.remove('on');
    box.hidden = true; say(msg);
    btn.textContent = 'Hrát s náhodným hráčem';
    btn.classList.add('primary');
  }

  function found({ room, color }) {
    met = true;
    clearInterval(timer);
    store.set(KEY + 'seat-' + room, color);
    store.set(KEY + 'rnd-' + room, true);
    card.classList.add('met');
    text.textContent = `Soupeř nalezen! Hraješ za ${color === 'w' ? 'bílé' : 'černé'}.`;
    hint.hidden = true;
    btn.disabled = true;
    document.title = '● Soupeř nalezen – Schizma';
    sfx.notify();
    setTimeout(() => { location.hash = `hra=${room}&barva=${color}&nahodny=1`; }, BOW);
  }

  btn.onclick = () => (mm ? stop() : start());
  // návrat z partie: karta zase čeká na první zatažení za zvon
  const reset = () => { met = false; stop(); card.classList.remove('met'); btn.disabled = false; };
  return { start, stop: () => stop(), reset };
}
