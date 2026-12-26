// Schizma – pergamenový pruh s nápisem. Rozvine se od středu do stran mezi dvěma svitky, a když svou větu řekne, zase se svine.
import { sfx } from './sound.js?v=72';

// lines = [nápis, řádek pod ním]; po `ms` se pruh svine sám, nebo ho dřív svine vrácená funkce; gone se zavolá, jakmile se začne svinovat
export function ribbon(host, lines, { calm = false, ms = 7000, gone = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'r-pruh-napis';
  el.setAttribute('role', 'status');
  el.innerHTML = `<div><b>${lines[0]}</b>${lines[1] ? `<i lang="la">${lines[1]}</i>` : ''}</div><u></u><u></u>`;
  host.appendChild(el);
  const [list, left, right] = el.children, half = el.offsetWidth / 2 - 10;
  const play = (back) => {
    const o = { duration: back ? 520 : 820, easing: 'cubic-bezier(.5, .05, .2, 1)', fill: 'both', direction: back ? 'reverse' : 'normal' };
    if (calm) return Promise.resolve();
    left.animate([{ transform: `translateX(${half}px)` }, { transform: 'none' }], o);
    right.animate([{ transform: `translateX(${-half}px)` }, { transform: 'none' }], o);
    el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.16 }, { opacity: 1 }], o);
    return list.animate([{ clipPath: 'inset(-24px 50% -24px 50%)' }, { clipPath: 'inset(-24px 0 -24px 0)' }], o).finished.catch(() => {});
  };
  let done = false;
  const roll = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    gone();
    if (!calm && el.isConnected) sfx.scroll(false);
    play(true).then(() => el.remove());
  };
  sfx.scroll(true, calm);
  play(false);
  const timer = setTimeout(roll, ms);
  return roll;
}
